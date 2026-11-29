import api, { authenticatedApi } from './api';
import { getAffiliateSessionToken } from '@/utils/affiliateSessionToken';
import type {
  HabilitationAffiliateContact,
  HabilitationAvailability,
  HabilitationAffiliateFile,
  HabilitationAffiliateGroup,
  HabilitationCatalog,
  HabilitationComplianceRow,
  HabilitationCourseType,
  HabilitationDocument,
  HabilitationDocumentData,
  HabilitationDocumentFilters,
  HabilitationDocumentKind,
  HabilitationDocumentStatus,
  HabilitationExpiration,
  HabilitationExpirationGroup,
  HabilitationExportBatch,
  HabilitationHospital,
  HabilitationInsurer,
  HabilitationMinInsuredAmount,
  HabilitationParameterImportResult,
  HabilitationParameters,
  HabilitationProsanetLookup,
  HabilitationPublicDocument,
  HabilitationReminderLog,
  HabilitationRequirementProfile,
  HabilitationRequirements,
  HabilitationSyncStatus,
  PaginatedResponse,
} from '@/types/habilitation';

const ADMIN = '/api/admin/habilitation';

const affiliateHeaders = () => {
  const token = getAffiliateSessionToken();
  return token ? { 'X-Voter-Token': token } : {};
};

const cleanParams = (params: object) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null));

/**
 * Endpoints públicos del afiliado (requieren la sesión de actualización de datos).
 * Se envían con las cookies del panel para que, en modo de prueba, el backend reconozca al usuario interno.
 */
export const habilitationPublicApi = {
  async getAvailability(): Promise<HabilitationAvailability> {
    const { data } = await authenticatedApi.get('/api/habilitation/availability');
    return data.data;
  },

  async getCatalog(): Promise<HabilitationCatalog> {
    const { data } = await api.get('/api/habilitation/catalog');
    return data.data;
  },

  async getMe(): Promise<HabilitationAffiliateContact> {
    const { data } = await authenticatedApi.get('/api/habilitation/me', { headers: affiliateHeaders() });
    return data.data;
  },

  async getMyDocuments(): Promise<HabilitationPublicDocument[]> {
    const { data } = await authenticatedApi.get('/api/habilitation/my-documents', { headers: affiliateHeaders() });
    return data.data;
  },

  async getMyRequirements(): Promise<HabilitationRequirements | null> {
    const { data } = await authenticatedApi.get('/api/habilitation/my-requirements', { headers: affiliateHeaders() });
    return data.data;
  },

  /** Sube un archivo por solicitud; el correo y el nombre se toman de ProSanet en el servidor. */
  async uploadDocument(kind: HabilitationDocumentKind, file: File): Promise<HabilitationPublicDocument> {
    const formData = new FormData();
    formData.append('kind', kind);
    formData.append('files[]', file);

    // El interceptor de authenticatedApi quita el Content-Type para que el navegador agregue el boundary del multipart.
    const { data } = await authenticatedApi.post('/api/habilitation/documents', formData, {
      headers: affiliateHeaders(),
      timeout: 120000,
    });

    return data.data[0];
  },
};

/** Endpoints internos de Talento Humano. */
export const habilitationAdminApi = {
  async listDocuments(
    filters: HabilitationDocumentFilters
  ): Promise<PaginatedResponse<HabilitationDocument> & { summary: Partial<Record<HabilitationDocumentStatus, number>> }> {
    const { data } = await authenticatedApi.get(`${ADMIN}/documents`, { params: cleanParams(filters) });
    return data;
  },

  async listDocumentGroups(
    filters: HabilitationDocumentFilters
  ): Promise<PaginatedResponse<HabilitationAffiliateGroup> & { summary: Partial<Record<HabilitationDocumentStatus, number>> }> {
    const { data } = await authenticatedApi.get(`${ADMIN}/document-groups`, { params: cleanParams(filters) });
    return data;
  },

  async getAffiliateFile(documentNumber: string): Promise<HabilitationAffiliateFile> {
    const { data } = await authenticatedApi.get(`${ADMIN}/affiliates/${encodeURIComponent(documentNumber)}`);
    return data.data;
  },

  async getDocument(id: number): Promise<HabilitationDocument> {
    const { data } = await authenticatedApi.get(`${ADMIN}/documents/${id}`);
    return data.data;
  },

  async getDocumentFile(id: number): Promise<Blob> {
    const { data } = await authenticatedApi.get(`${ADMIN}/documents/${id}/file`, { responseType: 'blob' });
    return data;
  },

  async updateDocumentData(id: number, documentData: HabilitationDocumentData): Promise<HabilitationDocument> {
    const { data } = await authenticatedApi.put(`${ADMIN}/documents/${id}`, { data: documentData });
    return data.data;
  },

  async approveDocument(id: number, notes?: string): Promise<HabilitationDocument> {
    const { data } = await authenticatedApi.post(`${ADMIN}/documents/${id}/approve`, { notes });
    return data.data;
  },

  async rejectDocument(id: number, reason: string): Promise<HabilitationDocument> {
    const { data } = await authenticatedApi.post(`${ADMIN}/documents/${id}/reject`, { reason });
    return data.data;
  },

  async reprocessDocument(id: number): Promise<HabilitationDocument> {
    const { data } = await authenticatedApi.post(`${ADMIN}/documents/${id}/reprocess`);
    return data.data;
  },

  async listExports(page = 1): Promise<PaginatedResponse<HabilitationExportBatch>> {
    const { data } = await authenticatedApi.get(`${ADMIN}/exports`, { params: { page } });
    return data;
  },

  async createExport(): Promise<{ message: string; batch: HabilitationExportBatch }> {
    const { data } = await authenticatedApi.post(`${ADMIN}/exports`);
    return { message: data.message, batch: data.data };
  },

  async downloadExport(batchId: number): Promise<Blob> {
    const { data } = await authenticatedApi.get(`${ADMIN}/exports/${batchId}/download`, { responseType: 'blob' });
    return data;
  },

  async listExpirations(params: {
    window?: string;
    kind?: string;
    search?: string;
    page?: number;
  }): Promise<PaginatedResponse<HabilitationExpiration> & { prosanet_lookup: HabilitationProsanetLookup | null }> {
    const { data } = await authenticatedApi.get(`${ADMIN}/expirations`, { params: cleanParams(params) });
    return data;
  },

  async listExpirationGroups(params: {
    window?: string;
    kind?: string;
    search?: string;
    page?: number;
    per_page?: number;
  }): Promise<PaginatedResponse<HabilitationExpirationGroup> & { prosanet_lookup: HabilitationProsanetLookup | null }> {
    const { data } = await authenticatedApi.get(`${ADMIN}/expiration-groups`, { params: cleanParams(params) });
    return data;
  },

  async downloadParametersSpreadsheet(): Promise<Blob> {
    const { data } = await authenticatedApi.get(`${ADMIN}/parameters/spreadsheet`, { responseType: 'blob' });
    return data;
  },

  /** Revisa el Excel de parámetros; con apply los guarda si no hay errores. Los errores del archivo llegan en el resultado (no lanzan). */
  async importParametersSpreadsheet(file: File, apply: boolean): Promise<HabilitationParameterImportResult> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('apply', apply ? '1' : '0');
    try {
      const { data } = await authenticatedApi.post(`${ADMIN}/parameters/spreadsheet`, formData, { timeout: 120000 });
      return data.data;
    } catch (error) {
      const result = (error as { response?: { data?: { data?: HabilitationParameterImportResult } } })?.response?.data?.data;
      if (result?.sheets) return result;
      throw error;
    }
  },

  async getSyncStatus(): Promise<HabilitationSyncStatus> {
    const { data } = await authenticatedApi.get(`${ADMIN}/sync`);
    return data.data;
  },

  /** Encola una sincronización completa con ProSanet. */
  async startSync(): Promise<HabilitationSyncStatus> {
    const { data } = await authenticatedApi.post(`${ADMIN}/sync`);
    return data.data;
  },

  async listReminderLogs(page = 1, perPage = 20): Promise<PaginatedResponse<HabilitationReminderLog>> {
    const { data } = await authenticatedApi.get(`${ADMIN}/reminder-logs`, { params: { page, per_page: perPage } });
    return data;
  },

  async listCompliance(params: { hospital_id?: number; status?: string; search?: string; page?: number; per_page?: number }): Promise<
    PaginatedResponse<HabilitationComplianceRow> & { summary: { with_pending: number; unmapped: number; union_staff: number }; prosanet_lookup: HabilitationProsanetLookup | null }
  > {
    const { data } = await authenticatedApi.get(`${ADMIN}/compliance`, { params: cleanParams(params) });
    return data;
  },

  async updateHospital(hospital: Pick<HabilitationHospital, 'id' | 'name' | 'aliases'>): Promise<void> {
    await authenticatedApi.put(`${ADMIN}/hospitals/${hospital.id}`, { name: hospital.name, aliases: hospital.aliases });
  },

  async saveProfile(profile: Partial<HabilitationRequirementProfile>): Promise<void> {
    const payload = {
      habilitation_hospital_id: profile.habilitation_hospital_id,
      name: profile.name,
      process_aliases: profile.process_aliases ?? [],
      course_prosanet_ids: profile.course_prosanet_ids ?? [],
    };
    if (profile.id) {
      await authenticatedApi.put(`${ADMIN}/profiles/${profile.id}`, payload);
    } else {
      await authenticatedApi.post(`${ADMIN}/profiles`, payload);
    }
  },

  async deleteProfile(id: number): Promise<void> {
    await authenticatedApi.delete(`${ADMIN}/profiles/${id}`);
  },

  async getParameters(): Promise<HabilitationParameters> {
    const { data } = await authenticatedApi.get(`${ADMIN}/parameters`);
    return data.data;
  },

  async saveCourseType(courseType: Partial<HabilitationCourseType>): Promise<HabilitationCourseType> {
    const { data } = courseType.id
      ? await authenticatedApi.put(`${ADMIN}/course-types/${courseType.id}`, courseType)
      : await authenticatedApi.post(`${ADMIN}/course-types`, courseType);
    return data.data;
  },

  async deleteCourseType(id: number): Promise<void> {
    await authenticatedApi.delete(`${ADMIN}/course-types/${id}`);
  },

  async saveInsurer(insurer: Partial<HabilitationInsurer>): Promise<HabilitationInsurer> {
    const { data } = insurer.id
      ? await authenticatedApi.put(`${ADMIN}/insurers/${insurer.id}`, insurer)
      : await authenticatedApi.post(`${ADMIN}/insurers`, insurer);
    return data.data;
  },

  async deleteInsurer(id: number): Promise<void> {
    await authenticatedApi.delete(`${ADMIN}/insurers/${id}`);
  },

  async saveMinInsuredAmount(amount: Partial<HabilitationMinInsuredAmount>): Promise<HabilitationMinInsuredAmount> {
    const { data } = amount.id
      ? await authenticatedApi.put(`${ADMIN}/min-insured-amounts/${amount.id}`, amount)
      : await authenticatedApi.post(`${ADMIN}/min-insured-amounts`, amount);
    return data.data;
  },

  async deleteMinInsuredAmount(id: number): Promise<void> {
    await authenticatedApi.delete(`${ADMIN}/min-insured-amounts/${id}`);
  },
};

/** Extrae el mensaje de error de una respuesta de la API (validación o error general). */
export const getHabilitationErrorMessage = (error: unknown, fallback: string): string => {
  const response = (error as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response;
  const firstValidationError = response?.data?.errors ? Object.values(response.data.errors)[0]?.[0] : undefined;
  return firstValidationError || response?.data?.message || fallback;
};

/** Descarga un Blob en el navegador con el nombre indicado. */
export const downloadBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
