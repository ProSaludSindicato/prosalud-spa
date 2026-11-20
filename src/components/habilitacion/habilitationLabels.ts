import type { HabilitationDocumentStatus, HabilitationRequirementStatus } from '@/types/habilitation';

type DisplayStatus = HabilitationDocumentStatus | 'in_review';

export const HABILITATION_STATUS_STYLES: Record<DisplayStatus, string> = {
  received: 'bg-slate-100 text-slate-700 border-slate-200',
  processing: 'bg-sky-100 text-sky-800 border-sky-200',
  in_review: 'bg-amber-100 text-amber-800 border-amber-200',
  pre_validated: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  needs_review: 'bg-amber-100 text-amber-800 border-amber-200',
  approved: 'bg-green-100 text-green-800 border-green-300',
  rejected: 'bg-red-100 text-red-800 border-red-200',
};

export const HABILITATION_STATUS_OPTIONS: Array<{ value: HabilitationDocumentStatus; label: string }> = [
  { value: 'needs_review', label: 'Requiere revisión' },
  { value: 'pre_validated', label: 'Prevalidado' },
  { value: 'approved', label: 'Aprobado' },
  { value: 'rejected', label: 'Rechazado' },
  { value: 'received', label: 'Recibido' },
  { value: 'processing', label: 'En procesamiento' },
];

export const HABILITATION_LOG_ACTIONS: Record<string, string> = {
  uploaded: 'Documento cargado por el afiliado',
  processing_started: 'Inicio de extracción automática',
  validated: 'Datos extraídos y validados',
  extraction_failed: 'Falló la extracción automática',
  data_corrected: 'Datos corregidos por Talento Humano',
  approved: 'Documento aprobado',
  rejected: 'Documento rechazado',
  reprocess_requested: 'Se solicitó nueva extracción',
  exported: 'Exportado a Excel para ProSanet',
};

export const formatCop = (value?: number | null): string =>
  value === null || value === undefined
    ? '—'
    : new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);

export const formatDate = (value?: string | null): string => {
  if (!value) return '—';
  const date = value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
  return new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
};

export const formatDateTime = (value?: string | null): string =>
  value
    ? new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
    : '—';

export const REQUIREMENT_STATUS: Record<HabilitationRequirementStatus, { label: string; className: string }> = {
  valid: { label: 'Vigente', className: 'bg-green-100 text-green-800 border-green-200' },
  expiring: { label: 'Por vencer', className: 'bg-amber-100 text-amber-800 border-amber-200' },
  expired: { label: 'Vencido', className: 'bg-red-100 text-red-800 border-red-200' },
  missing: { label: 'Sin registrar', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  no_expiration_registered: { label: 'Registrado sin vencimiento', className: 'bg-sky-50 text-sky-800 border-sky-200' },
};

/** Nombre de curso de ProSanet (en mayúsculas) con formato de título para mostrar. */
export const formatCourseName = (name: string): string =>
  name.toLowerCase().replace(/(^|\s|\()([a-záéíóúñ])/g, (_, prefix: string, letter: string) => prefix + letter.toUpperCase());
