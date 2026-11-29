export type HabilitationDocumentKind = 'course' | 'policy';

export type HabilitationDocumentStatus =
  | 'received'
  | 'processing'
  | 'pre_validated'
  | 'needs_review'
  | 'approved'
  | 'rejected';

export interface HabilitationValidationIssue {
  code: string;
  message: string;
}

/** Datos extraídos o corregidos de un curso o una póliza. */
export interface HabilitationDocumentData {
  course_prosanet_id?: number | null;
  course_name?: string | null;
  course_name_catalog?: string | null;
  course_type_code?: string | null;
  hours?: number | null;
  holder_name?: string | null;
  holder_document?: string | null;
  issuer?: string | null;
  policy_number?: string | null;
  insurer?: string | null;
  insurer_canonical?: string | null;
  insured_name?: string | null;
  insured_document?: string | null;
  insured_amount?: number | null;
  insured_amount_smmlv?: number | null;
  amount_unit?: 'COP' | 'SMMLV' | null;
  min_insured_amount?: number | null;
  valid_from?: string | null;
  valid_until?: string | null;
  profession?: string | null;
  issued_at?: string | null;
  expires_at?: string | null;
  expires_at_calculated?: boolean;
}

export interface HabilitationDocumentLog {
  id: number;
  action: string;
  from_status: HabilitationDocumentStatus | null;
  to_status: HabilitationDocumentStatus | null;
  user: { id: number; name: string } | null;
  notes: string | null;
  meta: Record<string, unknown> | null;
  created_at: string;
}

export interface HabilitationDocument {
  id: number;
  reference: string;
  kind: HabilitationDocumentKind;
  kind_label: string;
  document_type: string;
  document_number: string;
  full_name: string | null;
  email: string | null;
  process: string | null;
  hospital?: string | null;
  file: { name: string; mime: string; size: number };
  status: HabilitationDocumentStatus;
  status_label: string;
  extraction_status: 'pending' | 'completed' | 'failed';
  extracted_data: HabilitationDocumentData | null;
  reviewed_data: HabilitationDocumentData | null;
  data: HabilitationDocumentData;
  validation_issues: HabilitationValidationIssue[];
  rejection_reason: string | null;
  reviewer?: { id: number; name: string } | null;
  reviewed_at: string | null;
  exported_at: string | null;
  export_batch_id: number | null;
  logs?: HabilitationDocumentLog[];
  created_at: string;
}

/** Vista del documento para el afiliado. */
export interface HabilitationPublicDocument {
  id: number;
  reference: string;
  kind: HabilitationDocumentKind;
  kind_label: string;
  file_name: string;
  status: 'in_review' | 'approved' | 'rejected';
  status_label: string;
  rejection_reason: string | null;
  created_at: string;
}

export interface HabilitationCatalog {
  course_types: Array<{ id: number; prosanet_id: number | null; name: string; code: string; has_expiration: boolean }>;
  insurers: Array<{ id: number; name: string }>;
  max_file_size_kb: number;
  max_files_per_upload: number;
  max_files_per_submission: number;
}

export interface HabilitationAffiliateContact {
  full_name: string | null;
  email_masked: string | null;
  has_email: boolean;
  /** En modo de prueba, email_masked es el correo del usuario interno que recibe las notificaciones. */
  test_mode?: boolean;
}

export interface HabilitationAvailability {
  test_mode: boolean;
  available: boolean;
}

export interface HabilitationCourseType {
  id: number;
  prosanet_id: number | null;
  name: string;
  code: string;
  aliases: string[] | null;
  has_expiration: boolean;
  validity_months: number | null;
  is_active: boolean;
}

export interface HabilitationInsurer {
  id: number;
  name: string;
  aliases: string[] | null;
  is_active: boolean;
}

export interface HabilitationMinInsuredAmount {
  id: number;
  process: string;
  min_amount: number;
}

export interface HabilitationRequirementProfile {
  id: number;
  habilitation_hospital_id: number;
  name: string;
  process_aliases: string[];
  course_prosanet_ids: number[];
}

export interface HabilitationHospital {
  id: number;
  name: string;
  aliases: string[];
  profiles: HabilitationRequirementProfile[];
}

export interface HabilitationParameters {
  course_types: HabilitationCourseType[];
  insurers: HabilitationInsurer[];
  min_insured_amounts: HabilitationMinInsuredAmount[];
  hospitals: HabilitationHospital[];
}

export type HabilitationRequirementStatus = 'valid' | 'expiring' | 'expired' | 'missing' | 'no_expiration_registered';

export interface HabilitationRequirementItem {
  course_prosanet_id: number | null;
  course_name: string;
  status: HabilitationRequirementStatus;
  expires_at: string | null;
  source: 'prosanet' | 'platform' | null;
}

export interface HabilitationRequirements {
  profile: { id: number; name: string; hospital: string } | null;
  items: HabilitationRequirementItem[];
  required: number;
  compliant: number;
  percent: number | null;
}

export interface HabilitationComplianceRow extends HabilitationRequirements {
  document_type: string | null;
  document_number: string;
  full_name: string | null;
  email: string | null;
  hospital: string | null;
  process: string | null;
  synced_at: string | null;
  pending: number;
  /** Por qué no tiene checklist: personal del sindicato, hospital no configurado o cargo sin perfil. */
  group: 'union_staff' | 'unmapped_hospital' | 'unmapped_process' | null;
}

export interface HabilitationExpiration {
  id: number;
  document_type: string | null;
  document_number: string;
  full_name: string | null;
  email: string | null;
  kind: HabilitationDocumentKind;
  kind_label: string;
  item_name: string;
  expires_at: string;
  days_left: number;
  /** false cuando ProSanet registra el curso sin vencimiento (misma fecha de expedición y vencimiento). */
  has_registered_expiration: boolean;
  reminders_sent?: number;
  synced_at: string | null;
}

export interface HabilitationExpirationGroup {
  document_type: string | null;
  document_number: string;
  full_name: string | null;
  email: string | null;
  hospital: string | null;
  process: string | null;
  total: number;
  expired_count: number;
  next_expires_at: string | null;
  reminders_sent: number;
  items: HabilitationExpiration[];
}

export interface HabilitationReminderLog {
  id: number;
  stage: string;
  recipient: string;
  status: 'sent' | 'failed';
  error: string | null;
  expires_at: string | null;
  sent_at: string | null;
  expiration: { document_number: string; full_name: string | null; kind_label: string; item_name: string } | null;
  created_at: string;
}

export interface HabilitationExportBatch {
  id: number;
  documents_count: number;
  file_name: string;
  user: { id: number; name: string } | null;
  created_at: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

/** Resultado de consultar en ProSanet un documento buscado que no estaba en la copia local. */
export interface HabilitationProsanetLookup {
  status: 'synced' | 'not_found' | 'unavailable' | 'inactive';
  synced_at: string | null;
}

export interface HabilitationParameterImportResult {
  applied: boolean;
  sheets: Array<{ sheet: string; created: number; updated: number; unchanged: number }>;
  errors: Array<{ sheet: string; row: number; message: string }>;
}

export interface HabilitationSyncStatus {
  status: 'never' | 'queued' | 'running' | 'completed' | 'failed';
  trigger: 'scheduled' | 'manual' | null;
  requested_by: string | null;
  started_at: string | null;
  finished_at: string | null;
  affiliates: number | null;
  expirations: number | null;
  error: string | null;
}

export interface HabilitationChecklistItem extends HabilitationRequirementItem {
  document_id: number | null;
  document_status: HabilitationDocumentStatus | null;
}

export interface HabilitationChecklistSummary {
  profile: { id: number; name: string; hospital: string } | null;
  required: number;
  compliant: number;
  in_review: number;
  missing: number;
  /** Última consulta a ProSanet de los cursos del afiliado; null si nunca se ha consultado. */
  prosanet_synced_at: string | null;
}

export interface HabilitationAffiliateChecklist extends HabilitationChecklistSummary {
  items: HabilitationChecklistItem[];
  percent: number | null;
  pending: number;
  extra_document_ids: number[];
}

export interface HabilitationAffiliateFile {
  document_type: string | null;
  document_number: string;
  full_name: string | null;
  process: string | null;
  hospital: string | null;
  prosanet: { status: 'synced' | 'not_found' | 'unavailable'; synced_at: string | null };
  checklist: HabilitationAffiliateChecklist;
  documents: HabilitationDocument[];
}

export interface HabilitationAffiliateGroup {
  document_type: string | null;
  document_number: string;
  full_name: string | null;
  process: string | null;
  hospital: string | null;
  total: number;
  last_received_at: string | null;
  status_counts: Partial<Record<HabilitationDocumentStatus, number>>;
  checklist: HabilitationChecklistSummary;
  documents: HabilitationDocument[];
}

export interface HabilitationDocumentFilters {
  status?: HabilitationDocumentStatus | '';
  kind?: HabilitationDocumentKind | '';
  search?: string;
  exported?: '0' | '1' | '';
  page?: number;
  per_page?: number;
}
