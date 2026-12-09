import { authenticatedApi } from './api';
import axios, { AxiosError } from 'axios';

function normalizeAxiosResponseHeaders(headers: unknown): Record<string, string> {
  if (!headers || typeof headers !== 'object') {
    return {};
  }

  const normalized: Record<string, string> = {};

  if (typeof (headers as { get?: unknown }).get === 'function') {
    const axiosHeaders = headers as {
      get: (name: string) => string | undefined | null;
    };

    for (const name of ['x-download-filename', 'content-disposition']) {
      const value = axiosHeaders.get(name) ?? axiosHeaders.get(name.toUpperCase());
      if (typeof value === 'string' && value.length > 0) {
        normalized[name] = value;
      }
    }

    return normalized;
  }

  return Object.fromEntries(
    Object.entries(headers as Record<string, unknown>).map(([key, value]) => [
      key.toLowerCase(),
      Array.isArray(value) ? value.join(', ') : String(value ?? ''),
    ]),
  );
}

function parseFilenameFromDownloadResponse(
  headers: unknown,
  fallbackFilename: string,
): string {
  const normalizedHeaders = normalizeAxiosResponseHeaders(headers);

  const xFilename = normalizedHeaders['x-download-filename'];
  if (typeof xFilename === 'string' && xFilename.length > 0) {
    try {
      return decodeURIComponent(xFilename);
    } catch {
      return xFilename;
    }
  }

  const contentDisposition = normalizedHeaders['content-disposition'];
  if (typeof contentDisposition === 'string' && contentDisposition.length > 0) {
    const filenameStarMatch = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
    if (filenameStarMatch?.[1]) {
      try {
        return decodeURIComponent(filenameStarMatch[1]);
      } catch {
        return filenameStarMatch[1];
      }
    }

    const quotedMatch = contentDisposition.match(/filename="([^"]+)"/i);
    if (quotedMatch?.[1]) {
      return quotedMatch[1];
    }

    const unquotedMatch = contentDisposition.match(/filename=([^;]+)/i);
    if (unquotedMatch?.[1]) {
      return unquotedMatch[1].trim();
    }
  }

  return fallbackFilename;
}

async function messageFromBlobError(error: unknown, fallback: string): Promise<string> {
  if (!axios.isAxiosError(error)) {
    return fallback;
  }

  const data = error.response?.data;
  if (data instanceof Blob) {
    try {
      const parsed = JSON.parse(await data.text()) as { message?: string };
      return parsed.message || fallback;
    } catch {
      return fallback;
    }
  }

  if (data && typeof data === 'object' && data !== null && 'message' in data) {
    const message = (data as { message?: unknown }).message;
    if (typeof message === 'string' && message.length > 0) {
      return message;
    }
  }

  return fallback;
}

// El visor de PDF del navegador vuelve a pedir la URL blob al descargar o imprimir; si se revoca antes,
// la descarga falla. Se mantiene viva mientras la pestaña de origen siga abierta.
const CONVENIO_PDF_TAB_REVOKE_MS = 30 * 60_000;
const CONVENIO_PDF_POPUP_BLOCKED_MESSAGE =
  'El navegador bloqueó la pestaña nueva. Permite ventanas emergentes para ver el convenio.';

export function openBlankConvenioPreviewTab(title = 'Cargando convenio…'): Window | null {
  const previewWindow = window.open('about:blank', '_blank');
  if (!previewWindow) {
    return null;
  }

  try {
    previewWindow.document.title = title;
    previewWindow.document.body.innerHTML =
      '<p style="font-family:sans-serif;padding:1.5rem;color:#444">Cargando convenio…</p>';
  } catch {
    // Some browsers restrict document access on about:blank.
  }

  return previewWindow;
}

export function openPdfBlobInNewTab(
  blob: Blob,
  filename: string,
  previewWindow?: Window | null,
): boolean {
  const pdfBlob =
    blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
  const namedFile = new File([pdfBlob], filename, { type: 'application/pdf' });
  const url = window.URL.createObjectURL(namedFile);

  if (previewWindow && !previewWindow.closed) {
    previewWindow.location.replace(url);
    window.setTimeout(() => window.URL.revokeObjectURL(url), CONVENIO_PDF_TAB_REVOKE_MS);
    return true;
  }

  const opened = window.open(url, '_blank');
  if (!opened) {
    window.URL.revokeObjectURL(url);
    return false;
  }

  window.setTimeout(() => window.URL.revokeObjectURL(url), CONVENIO_PDF_TAB_REVOKE_MS);
  return true;
}

function resolvePeriodoFromEnviadoAt(enviadoAt: string | null | undefined): string | null {
  if (!enviadoAt) {
    return null;
  }

  const parsed = new Date(enviadoAt);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  const year = parsed.getFullYear();
  const semester = parsed.getMonth() + 1 <= 6 ? '1' : '2';

  return `${year}${semester}`;
}

export type ConvenioDownloadFilenameSource = Pick<
  ConvenioEmailTracking,
  | 'documento'
  | 'nombre_afiliado'
  | 'nombre_convenio'
  | 'sede'
  | 'enviado_at'
  | 'download_filename'
>;

/** Resuelve el nombre nemotécnico de descarga a partir del tracking (fallback local). */
export function resolveConvenioDownloadFilename(
  tracking: ConvenioDownloadFilenameSource,
): string {
  if (typeof tracking.download_filename === 'string' && tracking.download_filename.trim() !== '') {
    return tracking.download_filename.trim();
  }

  const location = (tracking.sede || tracking.nombre_convenio || 'CONVENIO').trim().toUpperCase();
  const affiliateName = (tracking.nombre_afiliado || 'SIN NOMBRE').trim().toUpperCase();
  const documento = tracking.documento.replace(/\D/g, '') || 'sin-documento';
  const periodo = resolvePeriodoFromEnviadoAt(tracking.enviado_at);
  const parts = [location, affiliateName, documento];

  if (periodo) {
    parts.push(periodo);
  }

  return `${parts.join(' - ')}.pdf`;
}

export type ConvenioDeliveryMode = 'production' | 'test';

export interface ConvenioDeliveryConfigResponse {
  success: boolean;
  delivery_mode: ConvenioDeliveryMode;
  /** Modo TEST habilitado: el panel debe pedir si cada convenio creado/enviado es de prueba o real. */
  test_mode_enabled: boolean;
}

/**
 * Configuración de entrega de convenios (modo TEST habilitado o no).
 * GET /api/convenios-manual/delivery-config
 */
export const getConvenioDeliveryConfig = async (): Promise<ConvenioDeliveryConfigResponse> => {
  const response = await authenticatedApi.get<ConvenioDeliveryConfigResponse>(
    '/api/convenios-manual/delivery-config'
  );

  return response.data;
};

export interface ConvenioTrackingAvailableActions {
  resend: boolean;
  download_original: boolean;
  download_final: boolean;
  president_sign?: boolean;
  complete_review?: boolean;
  mark_review_error?: boolean;
  mark_invalid?: boolean;
  preview_pdf?: boolean;
  request_affiliate_resign?: boolean;
}

export interface ConvenioHistoryUiMetadata {
  tabs: Array<{ id: string; label: string }>;
  bulk_actions: Array<{
    id: string;
    label: string;
    endpoint: string;
    method: string;
    payload_key: string;
  }>;
  estado_filtros: Array<{ value: string; label: string }>;
  president_sign_bulk_enabled?: boolean;
  president_sign_require_review?: boolean;
  deprecated_endpoints?: Array<{ endpoint: string; replacement: string }>;
  alternative_flows?: Record<string, string>;
}

/**
 * Tracking de correo manual
 */
export type ConvenioSigningEstado =
  | 'pendiente_firma'
  | 'firmado_afiliado'
  | 'firmando_presidente'
  | 'pendiente_revision'
  | 'error_firma_presidente'
  | 'completado'
  | 'rechazado';

export interface ConvenioEmailTracking {
  id: number;
  documento: string;
  nombre_afiliado: string;
  email_afiliado: string;
  nombre_convenio: string;
  nombre_archivo: string;
  ruta_archivo_pdf: string;
  estado: 'pendiente' | 'enviado' | 'fallido' | 'verificacion';
  is_test?: boolean;
  available_actions?: ConvenioTrackingAvailableActions;
  convenio_data?: Record<string, unknown> | null;
  generated_by_user_id?: number | null;
  enviado_at: string | null;
  error_message: string | null;
  intentos: number;
  created_at: string;
  updated_at: string;
  parent_tracking_id?: number | null;
  signing_token_hash?: string | null;
  token_expires_at?: string | null;
  signing_estado?: ConvenioSigningEstado | null;
  pdf_original_path?: string | null;
  pdf_firmado_afiliado_path?: string | null;
  pdf_final_path?: string | null;
  firmado_afiliado_at?: string | null;
  firmado_presidente_at?: string | null;
  completed_at?: string | null;
  completed_by_user_id?: number | null;
  rechazado_at?: string | null;
  motivo_rechazo?: string | null;
  sede?: string | null;
  president_sign_last_error?: string | null;
  pdf_original_sha256?: string | null;
  pdf_firmado_afiliado_sha256?: string | null;
  text_integrity_status?: 'matched' | 'unavailable' | null;
  signed_ip?: string | null;
  integrity_badge_label?: string | null;
  signing_satisfaction_score?: number | null;
  download_filename?: string | null;
  signing_satisfaction_rated_at?: string | null;
}

export function visibleConvenioSendError(
  tracking: Pick<ConvenioEmailTracking, 'estado' | 'error_message'>,
): string | null {
  if (tracking.estado !== 'fallido') {
    return null;
  }

  return tracking.error_message;
}

export type ConvenioSigningAuditEvent = {
  id: string;
  type: string;
  timestamp: string;
  label?: string;
  detail?: string | null;
  metadata?: Record<string, unknown>;
};

export interface ConvenioSigningIntegrity {
  text_integrity_status: 'matched' | 'unavailable' | null;
  text_integrity_label: string | null;
  pdf_original_sha256: string | null;
  pdf_firmado_afiliado_sha256: string | null;
  firmado_afiliado_at: string | null;
  signed_ip: string | null;
  signed_user_agent: string | null;
  terms_accepted_at: string | null;
  signing_audit_log: {
    sessionId: string;
    startedAt: string;
    events: ConvenioSigningAuditEvent[];
    summary: {
      documentName: string | null;
      totalPages: number;
      signaturePage: number | null;
      signatureMethod: 'draw' | 'upload' | null;
      signatureMethodLabel?: string | null;
      submittedAt: string | null;
      downloadedAt: string | null;
    };
  } | null;
}

export interface ConvenioPeriodFilterOptions {
  periodos: string[];
  current: string;
}

/**
 * Response del historial de correos
 */
export interface EmailHistoryResponse {
  success: true;
  delivery_mode?: ConvenioDeliveryMode;
  digital_signing_enabled: boolean;
  auto_sign_enabled?: boolean;
  president_sign_bulk_enabled?: boolean;
  president_sign_require_review?: boolean;
  ui?: ConvenioHistoryUiMetadata;
  filter_options?: ConvenioPeriodFilterOptions;
  data: {
    current_page: number;
    data: ConvenioEmailTracking[];
    first_page_url: string;
    from: number;
    last_page: number;
    last_page_url: string;
    links: Array<{
      url: string | null;
      label: string;
      active: boolean;
    }>;
    next_page_url: string | null;
    path: string;
    per_page: number;
    prev_page_url: string | null;
    to: number;
    total: number;
  };
}

/** Filtro unificado: correo (pendiente/enviado/fallido) o etapa de firma digital. */
export type EmailHistoryEstadoFiltro =
  | 'todos'
  | 'pendiente'
  | 'enviado'
  | 'fallido'
  | 'verificacion'
  | 'test'
  | 'firma_pendiente_firma'
  | 'firma_firmado_afiliado'
  | 'firma_pendiente_revision'
  | 'firma_completado'
  | 'firma_error_presidente'
  | 'firma_rechazado';

export type EmailHistoryCalificacionFiltro = '1' | '2' | '3' | '4' | '5' | 'sin_calificar';

export const CONVENIO_PERIODO_TODOS = 'todos';

export function currentConvenioPeriodo(now: Date = new Date()): string {
  const semester = now.getMonth() + 1 <= 6 ? '1' : '2';

  return `${now.getFullYear()}${semester}`;
}

export function isValidConvenioPeriodo(periodo: string): boolean {
  return /^\d{4}[12]$/.test(periodo);
}

export function convenioPeriodoLabel(periodo: string): string {
  if (periodo === CONVENIO_PERIODO_TODOS) {
    return 'Todos los semestres';
  }

  if (!isValidConvenioPeriodo(periodo)) {
    return periodo;
  }

  const year = periodo.slice(0, 4);

  return periodo.slice(4) === '1' ? `1.er semestre ${year}` : `2.º semestre ${year}`;
}

export function shiftConvenioPeriodo(periodo: string, delta: number): string | null {
  if (!isValidConvenioPeriodo(periodo)) {
    return null;
  }

  const year = Number(periodo.slice(0, 4));
  const semester = Number(periodo.slice(4));
  const index = year * 2 + (semester - 1) + delta;
  const newYear = Math.floor(index / 2);
  const newSemester = (index % 2) + 1;

  return `${newYear}${newSemester}`;
}

export function fallbackConvenioPeriodos(now: Date = new Date()): string[] {
  const current = currentConvenioPeriodo(now);
  const periods = [current];
  let cursor = current;

  for (let i = 0; i < 3; i += 1) {
    const previous = shiftConvenioPeriodo(cursor, -1);
    if (!previous) {
      break;
    }
    periods.push(previous);
    cursor = previous;
  }

  return periods;
}

/**
 * Parámetros para filtrar el historial
 */
export interface EmailHistoryParams {
  /** Búsqueda en documento o nombre de convenio (coincidencia parcial). */
  q?: string;
  estado_filtro?: EmailHistoryEstadoFiltro;
  /** Coincidencia parcial en sede o nombre de convenio. */
  sede?: string;
  fecha_desde?: string; // YYYY-MM-DD
  fecha_hasta?: string; // YYYY-MM-DD
  /** Semestre YYYY1 / YYYY2. Omitir o "todos" para no filtrar por periodo. */
  periodo?: string;
  calificacion?: EmailHistoryCalificacionFiltro;
  per_page?: number;
  page?: number;
}

/**
 * Request para reenviar correos
 */
export interface ResendEmailsRequest {
  tracking_ids: number[];
  emails?: Record<string, string>; // Objeto asociativo: { "tracking_id": "email" }
}

/**
 * Response del reenvío
 */
export interface ResendEmailsResponse {
  success: true;
  delivery_mode?: ConvenioDeliveryMode;
  message?: string;
  data: {
    total: number;
    success_count: number;
    failed_count: number;
    /** Reenvíos de registros TEST (llegan al usuario que solicita, nunca al afiliado). */
    test_count?: number;
    /** Reenvíos de registros reales (llegan al afiliado). */
    real_count?: number;
    results: {
      success: Array<{
        tracking_id: number;
        documento: string;
        is_test?: boolean;
      }>;
      failed: Array<{
        tracking_id: number;
        error: string;
      }>;
    };
  };
}

export interface RetryFailedEmailsRequest {
  tracking_ids?: number[];
  fechas?: string[];
  fecha_desde?: string;
  fecha_hasta?: string;
  sede?: string;
  q?: string;
}

export interface FailedEmailDay {
  fecha: string;
  total: number;
}

export interface FailedEmailDaysResponse {
  success: true;
  data: {
    days: FailedEmailDay[];
    total: number;
  };
}

export interface RetryFailedEmailsResponse {
  success: true;
  delivery_mode?: ConvenioDeliveryMode;
  message?: string;
  data: {
    total: number;
    success_count: number;
    failed_count: number;
    fechas?: string[] | null;
    fecha_desde: string | null;
    fecha_hasta: string | null;
    results: {
      success: Array<{
        tracking_id: number;
        documento: string;
      }>;
      failed: Array<{
        tracking_id: number;
        error: string;
      }>;
    };
  };
}

/**
 * Parámetros para estadísticas
 */
export interface StatisticsParams {
  fecha_desde?: string; // YYYY-MM-DD
  fecha_hasta?: string; // YYYY-MM-DD
  periodo?: string;
}

/**
 * Response de estadísticas
 */
export interface StatisticsResponse {
  success: true;
  delivery_mode?: ConvenioDeliveryMode;
  filter_options?: ConvenioPeriodFilterOptions;
  data: {
    digital_signing_enabled: boolean;
    auto_sign_enabled: boolean;
    president_sign_bulk_enabled?: boolean;
    president_sign_require_review?: boolean;
    total: number;
    by_status: {
      pendiente: number;
      enviado: number;
      fallido: number;
    };
    sent_today: number;
    pending: number;
    sent: number;
    failed: number;
    signing?: {
      pendiente_firma: number;
      firmado_afiliado: number;
      firmando_presidente: number;
      pendiente_revision?: number;
      error_firma_presidente: number;
      completado: number;
      rechazado: number;
    } | null;
    signing_derived?: {
      pendientes_firma: number;
      firmados_afiliado_o_finalizados: number;
      por_firmar_presidente: number;
      firmando_presidente: number;
      pendiente_revision?: number;
      error_firma_presidente: number;
    } | null;
    satisfaction?: {
      ratings_count: number;
      eligible_count: number;
      response_rate: number | null;
      average: number | null;
      distribution: Record<1 | 2 | 3 | 4 | 5, number>;
    } | null;
    process_times?: ConvenioProcessTimes | null;
    management?: ConvenioManagementMetrics;
    by_sede?: Array<{
      sede: string;
      total: number;
      pendiente_firma?: number;
      firmado_afiliado?: number;
      completado?: number;
      rechazado?: number;
      satisfaction_count?: number;
      satisfaction_average?: number | null;
    }>;
  };
}

export interface ConvenioProcessTimeMetric {
  average_hours: number | null;
  count: number;
}

export interface ConvenioProcessTimes {
  envio_a_firma_afiliado: ConvenioProcessTimeMetric;
  firma_afiliado_a_firma_presidente: ConvenioProcessTimeMetric;
  firma_presidente_a_completado: ConvenioProcessTimeMetric;
  envio_a_completado: ConvenioProcessTimeMetric;
}

export interface ConvenioManagementUserMetrics {
  user: { id: number; name: string; email: string };
  generated: number;
  president_sign_requested: number;
  completed: number;
  completed_individual: number;
  completed_bulk: number;
  review_rejected: number;
  average_review_hours: number | null;
  last_activity_at: string | null;
}

export interface ConvenioManagementMetrics {
  users: ConvenioManagementUserMetrics[];
  president_sign_batches: number;
  average_batch_size: number | null;
  activity_tracking_since: string | null;
}

export interface ConvenioDataField {
  key: string;
  label: string;
  value: unknown;
}

export interface TrackingDetailResponse {
  success: true;
  delivery_mode?: ConvenioDeliveryMode;
  digital_signing_enabled: boolean;
  data: {
    tracking: ConvenioEmailTracking;
    integrity: ConvenioSigningIntegrity | null;
    convenio_data: Record<string, unknown> | null;
    convenio_data_fields: ConvenioDataField[];
    generated_by: ConvenioActivityUser | null;
    president_sign_requested_by?: ConvenioActivityUser | null;
    completed_by?: ConvenioActivityUser | null;
    activities?: ConvenioTrackingActivity[];
  };
}

export interface ConvenioActivityUser {
  id: number;
  name: string;
  email: string;
}

export type ConvenioTrackingActivityAction =
  | 'president_sign_requested'
  | 'president_signed'
  | 'president_sign_failed'
  | 'auto_completed'
  | 'completed'
  | 'complete_failed'
  | 'review_rejected'
  | 'completed_by_command';

export interface ConvenioTrackingActivity {
  id: number;
  action: ConvenioTrackingActivityAction | string;
  label: string;
  source: 'web' | 'web_bulk' | 'queue' | 'console' | string;
  source_label: string;
  from_estado: string | null;
  to_estado: string | null;
  user: ConvenioActivityUser | null;
  president_sign_batch_id: number | null;
  ip_address: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
}

/**
 * Obtiene el historial de envíos de correos manuales
 */
export const getEmailHistory = async (
  params?: EmailHistoryParams
): Promise<EmailHistoryResponse> => {
  try {
    const queryParams = new URLSearchParams();
    
    if (params?.q?.trim()) {
      queryParams.append('q', params.q.trim());
    }
    if (params?.estado_filtro && params.estado_filtro !== 'todos') {
      queryParams.append('estado_filtro', params.estado_filtro);
    }
    if (params?.sede) {
      queryParams.append('sede', params.sede);
    }
    if (params?.fecha_desde) {
      queryParams.append('fecha_desde', params.fecha_desde);
    }
    if (params?.fecha_hasta) {
      queryParams.append('fecha_hasta', params.fecha_hasta);
    }
    if (params?.periodo && params.periodo !== CONVENIO_PERIODO_TODOS) {
      queryParams.append('periodo', params.periodo);
    }
    if (params?.calificacion) {
      queryParams.append('calificacion', params.calificacion);
    }
    if (params?.per_page) {
      queryParams.append('per_page', params.per_page.toString());
    }
    if (params?.page) {
      queryParams.append('page', params.page.toString());
    }

    const response = await authenticatedApi.get<EmailHistoryResponse>(
      `/api/convenios-manual/email-history?${queryParams.toString()}`,
      {
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
      },
    );

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ success: false; message: string }>;
      throw {
        success: false,
        message: axiosError.response?.data?.message || 'Error al obtener el historial',
      };
    }
    
    throw {
      success: false,
      message: 'Error desconocido al obtener el historial',
    };
  }
};

/**
 * Obtiene el detalle de un registro del historial, incluyendo los datos usados para generar el convenio.
 */
export const getTrackingDetail = async (trackingId: number): Promise<TrackingDetailResponse> => {
  try {
    const response = await authenticatedApi.get<TrackingDetailResponse>(
      `/api/convenios-manual/tracking/${trackingId}`,
      {
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
      },
    );

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ success: false; message: string }>;
      throw {
        success: false,
        message: axiosError.response?.data?.message || 'Error al obtener el detalle del convenio',
      };
    }

    throw {
      success: false,
      message: 'Error desconocido al obtener el detalle del convenio',
    };
  }
};

/**
 * Reenvía correos a uno o varios destinatarios
 */
export const resendEmails = async (
  requestData: ResendEmailsRequest
): Promise<ResendEmailsResponse> => {
  try {
    const response = await authenticatedApi.post<ResendEmailsResponse>(
      '/api/convenios-manual/resend-emails',
      requestData
    );

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ 
        success: false; 
        message: string; 
        errors?: Record<string, string[]> 
      }>;
      
      if (axiosError.response?.status === 422) {
        throw {
          success: false,
          message: axiosError.response.data?.message || 'Error de validación',
          errors: axiosError.response.data?.errors || {},
          isValidationError: true,
        };
      }
      
      throw {
        success: false,
        message: axiosError.response?.data?.message || 'Error al reenviar correos',
        errors: {},
      };
    }
    
    throw {
      success: false,
      message: 'Error desconocido al reenviar correos',
      errors: {},
    };
  }
};

export const getFailedEmailDays = async (): Promise<FailedEmailDaysResponse> => {
  try {
    const response = await authenticatedApi.get<FailedEmailDaysResponse>(
      '/api/convenios-manual/failed-email-days',
      {
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
      },
    );

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ success: false; message: string }>;
      throw {
        success: false,
        message: axiosError.response?.data?.message || 'Error al obtener los días con envíos fallidos',
      };
    }

    throw {
      success: false,
      message: 'Error desconocido al obtener los días con envíos fallidos',
    };
  }
};

export const retryFailedEmails = async (
  requestData: RetryFailedEmailsRequest = {},
): Promise<RetryFailedEmailsResponse> => {
  try {
    const response = await authenticatedApi.post<RetryFailedEmailsResponse>(
      '/api/convenios-manual/retry-failed-emails',
      requestData,
    );

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{
        success: false;
        message: string;
        errors?: Record<string, string[]>;
      }>;

      if (axiosError.response?.status === 422) {
        throw {
          success: false,
          message: axiosError.response.data?.message || 'Error de validación',
          errors: axiosError.response.data?.errors || {},
          isValidationError: true,
        };
      }

      throw {
        success: false,
        message: axiosError.response?.data?.message || 'Error al reintentar convenios fallidos',
        errors: {},
      };
    }

    throw {
      success: false,
      message: 'Error desconocido al reintentar convenios fallidos',
      errors: {},
    };
  }
};

/**
 * Obtiene estadísticas de envíos
 */
export const getStatistics = async (
  params?: StatisticsParams
): Promise<StatisticsResponse> => {
  try {
    const queryParams = new URLSearchParams();
    
    if (params?.fecha_desde) {
      queryParams.append('fecha_desde', params.fecha_desde);
    }
    if (params?.fecha_hasta) {
      queryParams.append('fecha_hasta', params.fecha_hasta);
    }
    if (params?.periodo && params.periodo !== CONVENIO_PERIODO_TODOS) {
      queryParams.append('periodo', params.periodo);
    }

    const response = await authenticatedApi.get<StatisticsResponse>(
      `/api/convenios-manual/statistics?${queryParams.toString()}`
    );

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ success: false; message: string }>;
      throw {
        success: false,
        message: axiosError.response?.data?.message || 'Error al obtener estadísticas',
      };
    }
    
    throw {
      success: false,
      message: 'Error desconocido al obtener estadísticas',
    };
  }
};

/**
 * Request para generar y enviar convenio manual
 */
export interface GenerateAndSendConvenioRequest {
  // Campos requeridos
  numero_documento: string;
  apellidos: string;
  nombres: string;
  
  // Campos opcionales - Datos del Afiliado y Convenio
  proceso?: string;
  ciudad?: string;
  sede?: string;
  fecha_inicio?: string; // YYYY-MM-DD
  fecha_finalizacion?: string; // YYYY-MM-DD
  fecha_nacimiento?: string; // YYYY-MM-DD
  lugar_nacimiento?: string;
  direccion?: string;
  celular?: string;
  
  // Campos opcionales - Compensación
  compensacion_basica_redactada?: string;
  
  // Campos opcionales - Valores de Compensación
  basico?: number;
  auxilios?: number;
  auxilio_especial?: number;
  manutencion?: number;
  provisiones?: number;
  horas?: number;
  valor_hora_diurna?: number;
  valor_hora_nocturna?: number;
  valor_hora_diurna_festiva?: number;
  valor_hora_nocturna_festiva?: number;
  auxilio_de_transporte?: number;
  auxilio_de_manutencion?: number;
  auxilio_de_encierro?: number;
  auxilio_de_rodamiento?: number;
  valor_auxilio_diurno?: number;
  valor_auxilio_recargo_nocturno?: number;
  valor_auxilio_recargo_festivo?: number;
  valor_auxilio_recargo_festivo_nocturno?: number;
  
  // Campos opcionales - Techo (TEMPORALMENTE COMENTADO)
  // tiene_techo?: boolean;
  
  // Campos opcionales - Opciones de Procesamiento
  send_email?: boolean;
  email?: string;
  // Nuevo flag de control para modo síncrono/asíncrono (por ahora usamos siempre asíncrono desde el frontend)
  download?: boolean;
  // Con modo TEST habilitado: true = convenio de prueba (correo al usuario), false = real (correo al afiliado).
  // Si se omite, el backend asume el modo global (TEST cuando está habilitado).
  is_test?: boolean;
}

/**
 * Response de generación y envío de convenio
 */
// Response genérica de generación de convenio (puede ser síncrona o asíncrona)
export interface GenerateAndSendConvenioResponse {
  success: boolean;
  message: string;
  delivery_mode?: ConvenioDeliveryMode;
  next_step?: string;
  data?: Record<string, unknown>;
  warnings?: string[];
}

/**
 * Genera y envía un convenio manual
 */
export const generateAndSendConvenio = async (
  requestData: GenerateAndSendConvenioRequest
): Promise<GenerateAndSendConvenioResponse> => {
  try {
    const response = await authenticatedApi.post<GenerateAndSendConvenioResponse>(
      '/api/convenios-manual/generate-and-send',
      requestData
    );

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ 
        success: false; 
        message: string; 
        errors?: Record<string, string[]> 
      }>;
      
      if (axiosError.response?.status === 422) {
        throw {
          success: false,
          message: axiosError.response.data?.message || 'Error de validación',
          errors: axiosError.response.data?.errors || {},
          isValidationError: true,
        };
      }
      
      throw {
        success: false,
        message: axiosError.response?.data?.message || 'Error al generar el convenio',
        errors: {},
      };
    }
    
    throw {
      success: false,
      message: 'Error desconocido al generar el convenio',
      errors: {},
    };
  }
};

export interface DownloadGeneratedConvenioResult {
  status: number;
  blob?: Blob;
  processing?: boolean; // true si el API indica que está en proceso
  message?: string; // Mensaje del API en caso de error
}

/**
 * Descarga un convenio generado de forma asíncrona (si ya existe archivo)
 * GET /api/convenios-manual/download-generated?numero_documento=...
 * 
 * Respuestas esperadas:
 * - 200: Archivo listo, devuelve el blob
 * - 404 con { status: 'processing' }: Aún en proceso, continuar polling
 * - 404 con otro mensaje: Error (directorio no existe, etc.)
 * - 500: Error del servidor
 */
export const downloadGeneratedConvenio = async (
  numero_documento: string,
  preview_token?: string,
): Promise<DownloadGeneratedConvenioResult> => {
  try {
    // Primero intentar como blob (si está listo)
    const response = await authenticatedApi.get(
      '/api/convenios-manual/download-generated',
      {
        params: preview_token ? { numero_documento, preview_token } : { numero_documento },
        responseType: 'blob',
        // Aceptar cualquier status para poder manejar 404 sin lanzar excepción automática
        validateStatus: () => true,
      }
    );

    if (response.status === 200) {
      return { status: 200, blob: response.data as Blob };
    }

    // Si es 404, intentar leer el JSON para ver si está en proceso
    if (response.status === 404) {
      try {
        // Convertir el blob a texto y parsear como JSON
        const text = await (response.data as Blob).text();
        const jsonData = JSON.parse(text);
        
        if (jsonData.status === 'processing') {
          return { 
            status: 404, 
            processing: true,
            message: jsonData.message || 'El convenio está en proceso'
          };
        }
        
        return { 
          status: 404, 
          processing: false,
          message: jsonData.message || 'El convenio no está disponible'
        };
      } catch (parseError) {
        // Si no se puede parsear, asumir que es un error
        return { 
          status: 404, 
          processing: false,
          message: 'El convenio no está disponible'
        };
      }
    }

    // Otros errores (500, etc.)
    try {
      const text = await (response.data as Blob).text();
      const jsonData = JSON.parse(text);
      return { 
        status: response.status, 
        processing: false,
        message: jsonData.message || `Error del servidor (${response.status})`
      };
    } catch {
      return { 
        status: response.status, 
        processing: false,
        message: `Error del servidor (${response.status})`
      };
    }
  } catch (error) {
    if (axios.isAxiosError(error)) {
      return { 
        status: error.response?.status || 500, 
        processing: false,
        message: error.message || 'Error al consultar el estado del convenio'
      };
    }
    
    return { 
      status: 500, 
      processing: false,
      message: 'Error desconocido al consultar el estado del convenio'
    };
  }
};

/**
 * Response de importación masiva
 */
export interface ImportBulkConveniosResponse {
  success: true;
  message: string;
  delivery_mode?: ConvenioDeliveryMode;
  next_step?: string;
  ui?: ConvenioHistoryUiMetadata;
  data: {
    procesados: number;
    exitosos: number;
    errores: number;
    filas_vacias: number;
    send_email: boolean;
    errors?: string[];
    omitidos?: number;
  };
}

export interface ImportPdfZipResponse {
  success: true;
  message: string;
  delivery_mode?: ConvenioDeliveryMode;
  next_step?: string;
  ui?: ConvenioHistoryUiMetadata;
  data: {
    batch_id: string;
    validos: number;
    rechazados: number;
    send_email: boolean;
    rejected: Array<{ entry: string; reason: string }>;
    omitidos?: number;
  };
}

export type ConvenioDuplicateActionType =
  | 'invalidate_and_proceed'
  | 'skip'
  | 'proceed_anyway';

/**
 * Validación de duplicados al importar ZIP/Excel.
 * Desactivado temporalmente: importación directa e invalidación manual desde historial.
 * Reactivar en true cuando retomen el flujo de confirmación en importación.
 */
export const CONVENIO_DUPLICATE_IMPORT_CHECK_ENABLED = false;

export interface ConvenioDuplicateAction {
  documento: string;
  sede: string;
  action: ConvenioDuplicateActionType;
  invalidation_reason?: string;
}

export interface ConvenioDuplicateExisting {
  tracking_id: number;
  nombre_afiliado: string;
  signing_estado: ConvenioSigningEstado | null;
  estado: string;
  created_at: string | null;
  affiliate_has_signed: boolean;
  can_invalidate: boolean;
}

export interface ConvenioDuplicateConflict {
  key: string;
  documento: string;
  sede: string;
  incoming_label?: string | null;
  incoming_nombre?: string | null;
  can_invalidate: boolean;
  has_signed: boolean;
  recommended_action: ConvenioDuplicateActionType;
  existing: ConvenioDuplicateExisting[];
}

export interface ConvenioImportConfirmation {
  confirm_duplicates?: boolean;
  duplicate_actions?: ConvenioDuplicateAction[];
  invalidation_reason?: string;
}

export interface ConvenioDuplicateImportError {
  success: false;
  code: 'duplicate_convenios';
  message: string;
  duplicates: ConvenioDuplicateConflict[];
}

export const isConvenioDuplicateImportError = (
  error: unknown,
): error is ConvenioDuplicateImportError =>
  typeof error === 'object'
  && error !== null
  && 'code' in error
  && (error as { code?: string }).code === 'duplicate_convenios';

/**
 * Descarga la plantilla Excel para importación masiva
 * GET /api/convenios-manual/export-template
 */
export const exportTemplate = async (): Promise<Blob> => {
  try {
    const response = await authenticatedApi.get(
      '/api/convenios-manual/export-template',
      {
        responseType: 'blob',
      }
    );

    return response.data as Blob;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ 
        success: false; 
        message: string; 
      }>;
      
      throw {
        success: false,
        message: axiosError.response?.data?.message || 'Error al descargar la plantilla',
      };
    }
    
    throw {
      success: false,
      message: 'Error desconocido al descargar la plantilla',
    };
  }
};

export type ExportConvenioHistoryParams = Pick<
  EmailHistoryParams,
  'q' | 'estado_filtro' | 'sede' | 'fecha_desde' | 'fecha_hasta' | 'calificacion' | 'periodo'
> & {
  is_test?: boolean;
};

/**
 * Exporta el historial de convenios a Excel con los mismos filtros del panel.
 * POST /api/convenios-manual/export/excel
 */
export const exportHistoryExcel = async (
  params?: ExportConvenioHistoryParams,
): Promise<{ blob: Blob; filename: string }> => {
  try {
    const payload: ExportConvenioHistoryParams = {};

    if (params?.q?.trim()) {
      payload.q = params.q.trim();
    }
    if (params?.estado_filtro && params.estado_filtro !== 'todos') {
      payload.estado_filtro = params.estado_filtro;
    }
    if (params?.sede?.trim()) {
      payload.sede = params.sede.trim();
    }
    if (params?.fecha_desde) {
      payload.fecha_desde = params.fecha_desde;
    }
    if (params?.fecha_hasta) {
      payload.fecha_hasta = params.fecha_hasta;
    }
    if (params?.periodo && params.periodo !== CONVENIO_PERIODO_TODOS) {
      payload.periodo = params.periodo;
    }
    if (params?.calificacion) {
      payload.calificacion = params.calificacion;
    }
    if (typeof params?.is_test === 'boolean') {
      payload.is_test = params.is_test;
    }

    const response = await authenticatedApi.post(
      '/api/convenios-manual/export/excel',
      payload,
      {
        responseType: 'blob',
        headers: {
          Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
      },
    );

    return {
      blob: response.data as Blob,
      filename: parseFilenameFromDownloadResponse(
        response.headers,
        'Reporte_Convenios_ProSalud.xlsx',
      ),
    };
  } catch (error) {
    throw {
      success: false,
      message: await messageFromBlobError(error, 'Error al generar el reporte de convenios'),
    };
  }
};

/**
 * Importa y genera convenios masivamente desde un archivo Excel
 * POST /api/convenios-manual/import-bulk
 */
export const importBulkConvenios = async (
  file: File,
  send_email?: boolean,
  confirmation?: ConvenioImportConfirmation,
  is_test?: boolean,
): Promise<ImportBulkConveniosResponse> => {
  try {
    // Validar tipo de archivo
    const allowedExtensions = ['.xlsx', '.xls'];
    const fileExtension = `.${file.name.split('.').pop()?.toLowerCase() ?? ''}`;
    if (!allowedExtensions.includes(fileExtension)) {
      throw {
        success: false,
        message: 'El archivo debe ser un Excel (.xlsx o .xls)',
        isValidationError: true,
      };
    }

    // Validar tamaño (10MB máximo)
    const maxSizeBytes = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSizeBytes) {
      throw {
        success: false,
        message: 'El archivo no puede ser mayor a 10MB',
        isValidationError: true,
      };
    }

    // Crear FormData
    const formData = new FormData();
    formData.append('file', file);
    if (send_email !== undefined) {
      formData.append('send_email', send_email.toString());
    }
    if (is_test !== undefined) {
      formData.append('is_test', is_test.toString());
    }
    appendImportConfirmation(formData, confirmation);

    const response = await authenticatedApi.post<ImportBulkConveniosResponse>(
      '/api/convenios-manual/import-bulk',
      formData,
      {
        headers: {
          'Accept': 'application/json',
        },
      }
    );

    return response.data;
  } catch (error) {
    throwConvenioImportError(error, 'Error al importar convenios');
  }
};

/**
 * Importa PDFs pregenerados desde un archivo ZIP
 * POST /api/convenios-manual/import-pdf-zip
 */
export const importPdfZip = async (
  file: File,
  send_email?: boolean,
  confirmation?: ConvenioImportConfirmation,
  is_test?: boolean,
): Promise<ImportPdfZipResponse> => {
  try {
    const fileExtension = `.${file.name.split('.').pop()?.toLowerCase() ?? ''}`;
    if (fileExtension !== '.zip') {
      throw {
        success: false,
        message: 'El archivo debe ser un ZIP (.zip)',
        isValidationError: true,
      };
    }

    const maxSizeBytes = 50 * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      throw {
        success: false,
        message: 'El archivo no puede ser mayor a 50MB',
        isValidationError: true,
      };
    }

    const formData = new FormData();
    formData.append('file', file);
    if (send_email !== undefined) {
      formData.append('send_email', send_email.toString());
    }
    if (is_test !== undefined) {
      formData.append('is_test', is_test.toString());
    }
    appendImportConfirmation(formData, confirmation);

    const response = await authenticatedApi.post<ImportPdfZipResponse>(
      '/api/convenios-manual/import-pdf-zip',
      formData,
      {
        headers: {
          Accept: 'application/json',
        },
      }
    );

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 413) {
      throw {
        success: false,
        message:
          (error.response.data as { message?: string } | undefined)?.message ||
          'El archivo ZIP supera el límite de carga del servidor. Intente con un ZIP más pequeño o pida al administrador aumentar los límites de PHP (post_max_size / upload_max_filesize).',
        errors: {},
        isValidationError: true,
      };
    }

    throwConvenioImportError(error, 'Error al importar el ZIP de PDFs');
  }
};

const appendImportConfirmation = (
  formData: FormData,
  confirmation?: ConvenioImportConfirmation,
): void => {
  if (!confirmation) {
    return;
  }

  if (confirmation.confirm_duplicates) {
    formData.append('confirm_duplicates', 'true');
  }

  if (confirmation.duplicate_actions && confirmation.duplicate_actions.length > 0) {
    formData.append('duplicate_actions', JSON.stringify(confirmation.duplicate_actions));
  }

  if (confirmation.invalidation_reason && confirmation.invalidation_reason.trim() !== '') {
    formData.append('invalidation_reason', confirmation.invalidation_reason.trim());
  }
};

function throwConvenioImportError(error: unknown, fallbackMessage: string): never {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{
      success: false;
      code?: string;
      message: string;
      errors?: Record<string, string[]>;
      missing_columns?: string[];
      data?: {
        duplicates?: ConvenioDuplicateConflict[];
        rejected?: Array<{ entry: string; reason: string }>;
      };
    }>;

    if (axiosError.response?.status === 409 && axiosError.response.data?.code === 'duplicate_convenios') {
      throw {
        success: false,
        code: 'duplicate_convenios',
        message: axiosError.response.data.message || 'Hay convenios duplicados.',
        duplicates: axiosError.response.data.data?.duplicates ?? [],
      } satisfies ConvenioDuplicateImportError;
    }

    if (axiosError.response?.status === 422) {
      throw {
        success: false,
        message: axiosError.response.data?.message || 'Error de validación',
        errors: axiosError.response.data?.errors || {},
        missing_columns: axiosError.response.data?.missing_columns,
        rejected: axiosError.response.data?.data?.rejected,
        isValidationError: true,
      };
    }

    throw {
      success: false,
      message: axiosError.response?.data?.message || fallbackMessage,
      errors: {},
    };
  }

  if (typeof error === 'object' && error !== null && 'success' in error) {
    throw error;
  }

  throw {
    success: false,
    message: fallbackMessage,
    errors: {},
  };
}

/** Abre el PDF original generado o copiado para el envío (antes de firma del afiliado). */
export const downloadConvenioOriginalPdf = async (
  tracking: ConvenioDownloadFilenameSource & { id: number },
  previewWindow?: Window | null,
): Promise<void> => {
  try {
    const response = await authenticatedApi.get<Blob>(
      `/api/convenios-manual/tracking/${tracking.id}/download-original`,
      { responseType: 'blob' },
    );

    const suggestedFilename = resolveConvenioDownloadFilename(tracking);
    const filename = parseFilenameFromDownloadResponse(response.headers, suggestedFilename);
    const blob = new Blob([response.data], { type: 'application/pdf' });
    if (!openPdfBlobInNewTab(blob, filename, previewWindow)) {
      throw {
        success: false,
        message: CONVENIO_PDF_POPUP_BLOCKED_MESSAGE,
      };
    }
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'success' in error && 'message' in error) {
      throw error;
    }

    throw {
      success: false,
      message: await messageFromBlobError(error, 'No se pudo abrir el PDF original'),
    };
  }
};

/** Encola la firma presidencial de un convenio individual. */
export const signAsPresident = async (trackingId: number): Promise<void> => {
  try {
    await authenticatedApi.post(
      `/api/convenios-manual/tracking/${trackingId}/president-sign`,
    );
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ message?: string; success?: boolean }>;
      throw {
        success: false,
        message:
          axiosError.response?.data?.message ||
          'No se pudo enviar el convenio a firma presidencial',
      };
    }
    throw {
      success: false,
      message: 'Error desconocido al enviar a firma presidencial',
    };
  }
};

/** Encola la firma presidencial de varios convenios (bulk). */
export interface BulkPresidentSignResponse {
  success: boolean;
  accepted: number;
  rejected: Array<{ tracking_id: number; reason: string }>;
  batch_id?: number | null;
}

export interface PresidentSignBatchProgress {
  id: number;
  scope: string;
  date_from: string | null;
  date_to: string | null;
  include_errors: boolean;
  total: number;
  signing: number;
  ready_for_review: number;
  errors: number;
  completed: number;
  status: 'processing' | 'finished';
  require_review: boolean;
  processed: number;
  created_at: string | null;
  updated_at: string | null;
  requested_by?: ConvenioActivityUser | null;
  completed_by_users?: Array<{
    user: ConvenioActivityUser | null;
    total: number;
    first_completed_at: string | null;
    last_completed_at: string | null;
  }>;
}

const PRESIDENT_SIGN_BATCH_DISMISSED_KEY = 'prosalud.president-sign-batch.dismissed';

export function isPresidentSignBatchDismissed(batchId: number): boolean {
  try {
    const raw = sessionStorage.getItem(PRESIDENT_SIGN_BATCH_DISMISSED_KEY);
    const ids = JSON.parse(raw ?? '[]') as number[];

    return ids.includes(batchId);
  } catch {
    return false;
  }
}

export function dismissPresidentSignBatch(batchId: number): void {
  try {
    const raw = sessionStorage.getItem(PRESIDENT_SIGN_BATCH_DISMISSED_KEY);
    const ids = new Set(JSON.parse(raw ?? '[]') as number[]);
    ids.add(batchId);
    sessionStorage.setItem(PRESIDENT_SIGN_BATCH_DISMISSED_KEY, JSON.stringify([...ids]));
  } catch {
    sessionStorage.setItem(PRESIDENT_SIGN_BATCH_DISMISSED_KEY, JSON.stringify([batchId]));
  }
}

export interface PresidentSignCampaignPreviewResponse {
  success: boolean;
  count: number;
  message?: string;
}

export interface PresidentSignCampaignStartResponse {
  success: boolean;
  batch_id: number;
  accepted: number;
  message?: string;
}

export interface BulkReviewActionResponse {
  success: boolean;
  accepted: number;
  rejected: Array<{ tracking_id: number; reason: string }>;
}

export type ConvenioReviewTrackingItem = Pick<
  ConvenioEmailTracking,
  'id' | 'documento' | 'nombre_afiliado' | 'nombre_convenio' | 'signing_estado'
> & {
  firmado_presidente_at?: string | null;
};

export interface ConvenioReviewTrackingsParams {
  page?: number;
  per_page?: number;
  q?: string;
}

export interface ConvenioReviewTrackingsPage {
  current_page: number;
  data: ConvenioReviewTrackingItem[];
  from: number | null;
  last_page: number;
  per_page: number;
  to: number | null;
  total: number;
}

export interface ConvenioReviewTrackingsPaginatedResponse {
  success: boolean;
  data: ConvenioReviewTrackingsPage;
}

export interface ConvenioReviewTrackingIdsResponse {
  success: boolean;
  data: number[];
  total: number;
}

export const signAsPresidentBulk = async (
  trackingIds: number[],
): Promise<BulkPresidentSignResponse> => {
  try {
    const response = await authenticatedApi.post<BulkPresidentSignResponse>(
      '/api/convenios-manual/tracking/president-sign-bulk',
      { tracking_ids: trackingIds },
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ message?: string }>;
      throw {
        success: false,
        message:
          axiosError.response?.data?.message ||
          'No se pudo enviar los convenios a firma presidencial',
      };
    }
    throw {
      success: false,
      message: 'Error desconocido al enviar a firma presidencial masiva',
    };
  }
};

export const previewPresidentSignCampaign = async (params: {
  scope: 'all' | 'date_range';
  date_from?: string;
  date_to?: string;
  include_errors?: boolean;
}): Promise<PresidentSignCampaignPreviewResponse> => {
  try {
    const response = await authenticatedApi.get<PresidentSignCampaignPreviewResponse>(
      '/api/convenios-manual/tracking/president-sign-bulk/preview',
      { params },
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ message?: string; count?: number }>;
      throw {
        success: false,
        message:
          axiosError.response?.data?.message ||
          'No se pudo obtener el conteo de convenios elegibles',
        count: axiosError.response?.data?.count,
        status: axiosError.response?.status,
      };
    }
    throw {
      success: false,
      message: 'No se pudo obtener el conteo de convenios elegibles',
    };
  }
};

export const startPresidentSignCampaign = async (payload: {
  scope: 'all' | 'date_range';
  date_from?: string;
  date_to?: string;
  include_errors?: boolean;
}): Promise<PresidentSignCampaignStartResponse> => {
  try {
    const response = await authenticatedApi.post<PresidentSignCampaignStartResponse>(
      '/api/convenios-manual/tracking/president-sign-campaign',
      payload,
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ message?: string; batch_id?: number }>;
      throw {
        success: false,
        message:
          axiosError.response?.data?.message ||
          'No se pudo iniciar la firma masiva del presidente',
        batch_id: axiosError.response?.data?.batch_id,
        status: axiosError.response?.status,
      };
    }
    throw {
      success: false,
      message: 'Error desconocido al iniciar la firma masiva',
    };
  }
};

export const fetchActivePresidentSignBatch = async (): Promise<{
  success: boolean;
  batch: PresidentSignBatchProgress | null;
}> => {
  const response = await authenticatedApi.get<{
    success: boolean;
    batch: PresidentSignBatchProgress | null;
  }>('/api/convenios-manual/president-sign-batches/active');
  return response.data;
};

export const fetchPresidentSignBatch = async (
  batchId: number,
): Promise<{ success: boolean; batch: PresidentSignBatchProgress }> => {
  const response = await authenticatedApi.get<{ success: boolean; batch: PresidentSignBatchProgress }>(
    `/api/convenios-manual/president-sign-batches/${batchId}`,
  );
  return response.data;
};

export const fetchPresidentSignBatchTrackings = async (
  batchId: number,
  params?: ConvenioReviewTrackingsParams,
): Promise<ConvenioReviewTrackingsPaginatedResponse> => {
  const queryParams = new URLSearchParams();

  if (params?.page) {
    queryParams.append('page', params.page.toString());
  }
  if (params?.per_page) {
    queryParams.append('per_page', params.per_page.toString());
  }
  if (params?.q?.trim()) {
    queryParams.append('q', params.q.trim());
  }

  const query = queryParams.toString();
  const response = await authenticatedApi.get<ConvenioReviewTrackingsPaginatedResponse>(
    `/api/convenios-manual/president-sign-batches/${batchId}/trackings${query ? `?${query}` : ''}`,
  );

  return response.data;
};

export const fetchPresidentSignBatchTrackingIds = async (
  batchId: number,
  params?: Pick<ConvenioReviewTrackingsParams, 'q'>,
): Promise<ConvenioReviewTrackingIdsResponse> => {
  const queryParams = new URLSearchParams({ ids_only: '1' });

  if (params?.q?.trim()) {
    queryParams.append('q', params.q.trim());
  }

  const response = await authenticatedApi.get<ConvenioReviewTrackingIdsResponse>(
    `/api/convenios-manual/president-sign-batches/${batchId}/trackings?${queryParams.toString()}`,
  );

  return response.data;
};

export const completeConvenio = async (trackingId: number): Promise<void> => {
  await authenticatedApi.post(`/api/convenios-manual/tracking/${trackingId}/complete`);
};

export const completeConvenioBulk = async (
  trackingIds: number[],
): Promise<BulkReviewActionResponse> => {
  const response = await authenticatedApi.post<BulkReviewActionResponse>(
    '/api/convenios-manual/tracking/complete-bulk',
    { tracking_ids: trackingIds },
  );
  return response.data;
};

export const markConvenioReviewError = async (
  trackingId: number,
  reason?: string,
): Promise<void> => {
  await authenticatedApi.post(`/api/convenios-manual/tracking/${trackingId}/review-error`, {
    reason,
  });
};

export const markConvenioReviewErrorBulk = async (
  trackingIds: number[],
  reason?: string,
): Promise<BulkReviewActionResponse> => {
  const response = await authenticatedApi.post<BulkReviewActionResponse>(
    '/api/convenios-manual/tracking/review-error-bulk',
    { tracking_ids: trackingIds, reason },
  );
  return response.data;
};

export const requestAffiliateResign = async (trackingId: number): Promise<void> => {
  try {
    await authenticatedApi.post(`/api/convenios-manual/tracking/${trackingId}/request-affiliate-resign`);
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ message?: string }>;
      throw {
        success: false,
        message:
          axiosError.response?.data?.message || 'No se pudo solicitar la nueva firma del afiliado.',
      };
    }

    throw {
      success: false,
      message: 'No se pudo solicitar la nueva firma del afiliado.',
    };
  }
};

export const invalidateConvenio = async (
  trackingId: number,
  reason: string,
): Promise<void> => {
  try {
    await authenticatedApi.post(`/api/convenios-manual/tracking/${trackingId}/invalidate`, {
      reason,
    });
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ message?: string }>;
      throw {
        success: false,
        message: axiosError.response?.data?.message || 'No se pudo invalidar el convenio.',
      };
    }

    throw {
      success: false,
      message: 'No se pudo invalidar el convenio.',
    };
  }
};

export const fetchConvenioPreviewPdfBlob = async (
  trackingId: number,
): Promise<Blob> => {
  const response = await authenticatedApi.get<Blob>(
    `/api/convenios-manual/tracking/${trackingId}/preview-pdf`,
    { responseType: 'blob', timeout: 120000 },
  );
  return response.data;
};

/** Abre el PDF firmado por el afiliado (o PDF final histórico si el estado es completado). */
export const downloadConvenioFinalPdf = async (
  tracking: ConvenioDownloadFilenameSource & { id: number },
  previewWindow?: Window | null,
): Promise<void> => {
  try {
    const response = await authenticatedApi.get<Blob>(
      `/api/convenios-manual/tracking/${tracking.id}/download-final`,
      { responseType: 'blob' },
    );

    const suggestedFilename = resolveConvenioDownloadFilename(tracking);
    const filename = parseFilenameFromDownloadResponse(response.headers, suggestedFilename);
    const blob = new Blob([response.data], { type: 'application/pdf' });
    if (!openPdfBlobInNewTab(blob, filename, previewWindow)) {
      throw {
        success: false,
        message: CONVENIO_PDF_POPUP_BLOCKED_MESSAGE,
      };
    }
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'success' in error && 'message' in error) {
      throw error;
    }

    throw {
      success: false,
      message: await messageFromBlobError(error, 'No se pudo abrir el convenio firmado'),
    };
  }
};

