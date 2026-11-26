import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Clock, Loader2, RefreshCw, Save, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { getHabilitationErrorMessage, habilitationAdminApi, habilitationPublicApi } from '@/services/habilitationApi';
import {
  HABILITATION_LOG_ACTIONS,
  HABILITATION_STATUS_STYLES,
  buildChecklistSections,
  formatCop,
  formatCourseName,
  formatDateTime,
} from '@/components/habilitacion/habilitationLabels';
import type { HabilitationAffiliateFile, HabilitationDocument, HabilitationDocumentData } from '@/types/habilitation';
import HabilitationAffiliateChecklistPanel from './HabilitationAffiliateChecklistPanel';

interface FieldConfig {
  key: keyof HabilitationDocumentData;
  label: string;
  type?: 'text' | 'date' | 'number' | 'currency' | 'course';
  wide?: boolean;
}

const COURSE_FIELDS: FieldConfig[] = [
  { key: 'course_prosanet_id', label: 'Curso (catálogo ProSanet)', type: 'course', wide: true },
  { key: 'holder_name', label: 'Nombre del titular', wide: true },
  { key: 'holder_document', label: 'Documento del titular' },
  { key: 'hours', label: 'Intensidad (horas)', type: 'number' },
  { key: 'issuer', label: 'Entidad que certifica', wide: true },
  { key: 'issued_at', label: 'Fecha de expedición', type: 'date' },
  { key: 'expires_at', label: 'Fecha de vencimiento', type: 'date' },
];

const POLICY_FIELDS: FieldConfig[] = [
  { key: 'insurer', label: 'Aseguradora' },
  { key: 'policy_number', label: 'Número de póliza' },
  { key: 'insured_name', label: 'Nombre del asegurado', wide: true },
  { key: 'insured_document', label: 'Documento del asegurado' },
  { key: 'insured_amount', label: 'Monto asegurado (COP)', type: 'currency' },
  { key: 'profession', label: 'Profesión u oficio', wide: true },
  { key: 'valid_from', label: 'Vigencia desde', type: 'date' },
  { key: 'valid_until', label: 'Vigencia hasta', type: 'date' },
  { key: 'issued_at', label: 'Fecha de expedición', type: 'date' },
];

const NUMERIC_FIELDS: Array<keyof HabilitationDocumentData> = ['course_prosanet_id', 'hours', 'insured_amount'];

/** Muestra un monto en pesos con separador de miles (400000000 → 400.000.000). */
const formatThousands = (value: unknown): string => {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits ? new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(digits)) : '';
};

const REVIEWABLE_STATUSES = ['pre_validated', 'needs_review'];

interface HabilitationReviewDialogProps {
  /** Documento de identidad del afiliado cuyo expediente se revisa. */
  documentNumber: string | null;
  initialDocumentId: number | null;
  canManage: boolean;
  onClose: () => void;
  onChanged: () => void;
}

const reviewTitle = (item: HabilitationDocument): string =>
  item.kind === 'course'
    ? formatCourseName(item.data.course_name_catalog ?? item.data.course_name ?? 'Curso sin identificar')
    : `Póliza · ${item.data.insurer_canonical ?? item.data.insurer ?? 'aseguradora sin identificar'}`;

const HOLDER_DOCUMENT_FIELDS: Array<keyof HabilitationDocumentData> = ['holder_document', 'insured_document'];
const HOLDER_NAME_FIELDS: Array<keyof HabilitationDocumentData> = ['holder_name', 'insured_name'];

/** Iniciales de primer nombre y primer apellido (nombres colombianos: dos nombres y dos apellidos). */
const initials = (name?: string | null): string => {
  const parts = (name ?? '').split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '·';
  const surname = parts.length >= 4 ? parts[2] : parts[1];
  return `${parts[0][0]}${surname?.[0] ?? ''}`.toUpperCase();
};

const nameTokens = (value: unknown): string[] =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter((token) => token.length > 2);

/** null cuando no hay dato para comparar. */
const documentsMatch = (value: unknown, affiliateDocument: string): boolean | null => {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits === '' ? null : digits === affiliateDocument.replace(/\D/g, '');
};

const namesMatch = (value: unknown, affiliateName: string | null): boolean | null => {
  const holder = nameTokens(value);
  const affiliate = new Set(nameTokens(affiliateName));
  if (holder.length === 0 || affiliate.size === 0) return null;
  const shared = holder.filter((token) => affiliate.has(token)).length;
  return shared >= Math.min(2, holder.length);
};

const MatchHint: React.FC<{ matches: boolean | null; label: string }> = ({ matches, label }) => {
  if (matches === null) return null;
  return matches ? (
    <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-700">
      <CheckCircle2 className="h-3 w-3" /> Coincide con el afiliado
    </p>
  ) : (
    <p className="flex items-center gap-1 text-[11px] font-medium text-red-700">
      <AlertTriangle className="h-3 w-3" /> El {label} no coincide con el afiliado
    </p>
  );
};

/** Orden de navegación: el mismo del panel de requisitos (por revisar, faltan, cumple) y luego los demás documentos. */
const navigationOrder = (affiliateFile: HabilitationAffiliateFile | null): HabilitationDocument[] => {
  if (!affiliateFile) return [];
  const byId = new Map(affiliateFile.documents.map((item) => [item.id, item]));
  const ids = [
    ...buildChecklistSections(affiliateFile.checklist.items).flatMap((section) => section.items.map((item) => item.document_id)),
    ...affiliateFile.checklist.extra_document_ids,
  ];
  return ids.filter((id): id is number => id !== null && byId.has(id)).map((id) => byId.get(id) as HabilitationDocument);
};

const HabilitationReviewDialog: React.FC<HabilitationReviewDialogProps> = ({ documentNumber, initialDocumentId, canManage, onClose, onChanged }) => {
  const [documentId, setDocumentId] = useState<number | null>(initialDocumentId);
  const [affiliateFile, setAffiliateFile] = useState<HabilitationAffiliateFile | null>(null);
  const [document, setDocument] = useState<HabilitationDocument | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [form, setForm] = useState<HabilitationDocumentData>({});
  const [rejectReason, setRejectReason] = useState('');
  const [showReject, setShowReject] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [courseOptions, setCourseOptions] = useState<Array<{ prosanet_id: number; name: string }>>([]);

  const loadAffiliateFile = useCallback(async (): Promise<HabilitationAffiliateFile | null> => {
    if (!documentNumber) return null;
    try {
      const loaded = await habilitationAdminApi.getAffiliateFile(documentNumber);
      setAffiliateFile(loaded);
      return loaded;
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible cargar los requisitos del afiliado.'));
      return null;
    }
  }, [documentNumber]);

  useEffect(() => {
    setDocumentId(initialDocumentId);
  }, [initialDocumentId, documentNumber]);

  useEffect(() => {
    setAffiliateFile(null);
    loadAffiliateFile();
  }, [loadAffiliateFile]);

  const items = useMemo(() => navigationOrder(affiliateFile), [affiliateFile]);
  const affiliate = affiliateFile ?? document;
  const currentIndex = items.findIndex((item) => item.id === documentId);

  useEffect(() => {
    if (documentId !== null || items.length === 0) return;
    setDocumentId((items.find((item) => REVIEWABLE_STATUSES.includes(item.status)) ?? items[0]).id);
  }, [documentId, items]);

  useEffect(() => {
    habilitationPublicApi
      .getCatalog()
      .then((catalog) =>
        setCourseOptions(
          catalog.course_types
            .filter((course): course is typeof course & { prosanet_id: number } => course.prosanet_id !== null)
            .map((course) => ({ prosanet_id: course.prosanet_id, name: course.name }))
        )
      )
      .catch(() => setCourseOptions([]));
  }, []);

  useEffect(() => {
    if (documentId === null) return;

    let objectUrl: string | null = null;
    setDocument(null);
    setFileUrl(null);
    setShowReject(false);
    setShowHistory(false);
    setRejectReason('');

    habilitationAdminApi
      .getDocument(documentId)
      .then((loaded) => {
        setDocument(loaded);
        setForm(loaded.data ?? {});
      })
      .catch((error) => toast.error(getHabilitationErrorMessage(error, 'No fue posible cargar el documento.')));

    habilitationAdminApi
      .getDocumentFile(documentId)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        setFileUrl(objectUrl);
      })
      .catch(() => setFileUrl(null));

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [documentId]);

  const fields = document?.kind === 'policy' ? POLICY_FIELDS : COURSE_FIELDS;
  const selectedCourse = courseOptions.find((course) => course.prosanet_id === Number(form.course_prosanet_id));
  const isReviewable = document ? ['pre_validated', 'needs_review'].includes(document.status) : false;
  const isImage = document?.file.mime.startsWith('image/');

  const hasChanges = useMemo(
    () => (document ? fields.some((field) => String(form[field.key] ?? '') !== String(document.data?.[field.key] ?? '')) : false),
    [fields, form, document]
  );

  const selectDocument = useCallback(
    (targetId: number) => {
      if (targetId === documentId) return;
      if (hasChanges && !window.confirm('Tienes cambios sin guardar en este documento. ¿Quieres descartarlos?')) return;
      setDocumentId(targetId);
    },
    [documentId, hasChanges]
  );

  const step = useCallback(
    (delta: number) => {
      if (hasChanges && !window.confirm('Tienes cambios sin guardar en este documento. ¿Quieres descartarlos?')) return;
      setDocumentId((current) => {
        const index = items.findIndex((item) => item.id === current);
        return items[index + delta]?.id ?? current;
      });
    },
    [items, hasChanges]
  );

  useEffect(() => {
    if (documentId === null || items.length < 2) return;
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [documentId, items.length, step]);

  const advanceToNextPending = (fromId: number, refreshed: HabilitationAffiliateFile | null) => {
    const ordered = navigationOrder(refreshed);
    const fromIndex = ordered.findIndex((item) => item.id === fromId);
    const rotated = fromIndex >= 0 ? [...ordered.slice(fromIndex + 1), ...ordered.slice(0, fromIndex)] : ordered;
    const next = rotated.find((item) => item.id !== fromId && REVIEWABLE_STATUSES.includes(item.status));
    if (next) setDocumentId(next.id);
  };

  const runAction = async (action: string, request: () => Promise<HabilitationDocument>, successMessage: string) => {
    setBusyAction(action);
    try {
      const updated = await request();
      setDocument(updated);
      setForm(updated.data ?? {});
      toast.success(successMessage);
      onChanged();
      const refreshed = await loadAffiliateFile();
      if (['approved', 'rejected'].includes(updated.status)) advanceToNextPending(updated.id, refreshed);
      return updated;
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible completar la acción.'));
      return null;
    } finally {
      setBusyAction(null);
    }
  };

  const handleSave = () => {
    if (!document) return;
    const payload = Object.fromEntries(
      fields.map((field) => {
        const value = form[field.key];
        if (value === '' || value === undefined || value === null) return [field.key, null];
        return [field.key, NUMERIC_FIELDS.includes(field.key) ? Number(value) : value];
      })
    ) as HabilitationDocumentData;

    runAction('save', () => habilitationAdminApi.updateDocumentData(document.id, payload), 'Datos guardados y validados nuevamente.');
  };

  const handleReject = async () => {
    if (!document || rejectReason.trim().length < 5) {
      toast.error('Escribe el motivo del rechazo (mínimo 5 caracteres); se enviará al afiliado.');
      return;
    }
    const updated = await runAction('reject', () => habilitationAdminApi.rejectDocument(document.id, rejectReason.trim()), 'Documento rechazado. Se notificó al afiliado.');
    if (updated) setShowReject(false);
  };

  return (
    <Dialog open={documentNumber !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex h-[88vh] max-h-[860px] w-[94vw] max-w-[1360px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[1360px]">
        <DialogHeader className="flex-row items-center gap-4 space-y-0 border-b px-6 py-3 pr-14 text-left">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-prosalud/10 text-sm font-semibold text-primary-prosalud">
              {initials(affiliate?.full_name)}
            </div>
            <div className="min-w-0 space-y-1">
              <DialogTitle className="truncate text-xl font-semibold text-slate-900">
                {affiliate?.full_name ? formatCourseName(affiliate.full_name) : 'Cargando afiliado…'}
              </DialogTitle>
              <DialogDescription asChild>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
                  {affiliate && (
                    <>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-sm font-semibold text-slate-900">
                        {affiliate.document_type} {affiliate.document_number}
                      </span>
                      {affiliate.process && <span>{formatCourseName(affiliate.process)}</span>}
                      {affiliate.hospital && <span className="text-slate-400">· {affiliate.hospital}</span>}
                    </>
                  )}
                </div>
              </DialogDescription>
            </div>
          </div>
          {items.length > 1 && currentIndex >= 0 && (
            <div className="flex shrink-0 items-center gap-1 text-xs text-slate-500">
              <Button type="button" size="icon" variant="outline" className="h-8 w-8" aria-label="Documento anterior" disabled={currentIndex <= 0} onClick={() => step(-1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="w-16 text-center">{currentIndex + 1} de {items.length}</span>
              <Button type="button" size="icon" variant="outline" className="h-8 w-8" aria-label="Documento siguiente" disabled={currentIndex >= items.length - 1} onClick={() => step(1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </DialogHeader>

        <div className="flex min-h-0 flex-1">
        <aside className="hidden w-64 shrink-0 border-r bg-slate-50 lg:block">
          {affiliateFile ? (
            <HabilitationAffiliateChecklistPanel file={affiliateFile} currentDocumentId={documentId} onSelect={selectDocument} />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Cargando requisitos…
            </div>
          )}
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
        {!document ? (
          <div className="flex flex-1 items-center justify-center py-16 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Cargando…
          </div>
        ) : (
          <>
          <div className="grid min-h-0 flex-1 overflow-y-auto xl:grid-cols-[minmax(0,1fr)_400px] xl:overflow-hidden">
            <div className="min-h-[55vh] border-b bg-slate-100 xl:min-h-0 xl:border-b-0 xl:border-r">
              {!fileUrl ? (
                <div className="flex h-full min-h-[55vh] items-center justify-center text-sm text-slate-500">
                  Vista previa no disponible
                </div>
              ) : isImage ? (
                <img src={fileUrl} alt={document.file.name} className="h-full w-full object-contain" />
              ) : (
                <iframe
                  src={`${fileUrl}#navpanes=0&view=${document.kind === 'policy' ? 'FitH' : 'Fit'}`}
                  title={document.file.name}
                  className="block h-full min-h-[55vh] w-full border-0"
                />
              )}
            </div>

            <div className="flex flex-col xl:min-h-0">
              <div className="flex-1 space-y-5 p-6 xl:overflow-y-auto">
                <div className="space-y-1.5">
                  <h3 className="text-base font-semibold leading-snug text-slate-900">{reviewTitle(document)}</h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <Badge variant="outline" className={HABILITATION_STATUS_STYLES[document.status]}>
                      {document.status_label}
                    </Badge>
                    {document.validation_issues.length === 0 && document.extraction_status === 'completed' && (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Datos validados
                      </span>
                    )}
                    {document.validation_issues.length > 0 && (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {document.validation_issues.length === 1 ? '1 observación' : `${document.validation_issues.length} observaciones`}
                      </span>
                    )}
                    <span className="font-mono">{document.reference}</span>
                    <span>· {document.kind_label}</span>
                  </div>
                </div>

                {document.validation_issues.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <ul className="space-y-1 text-sm text-amber-900">
                      {document.validation_issues.map((issue) => (
                        <li key={issue.code} className="flex gap-2">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                          {issue.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                  {fields.map((field) => (
                    <div key={field.key} className={field.wide ? 'space-y-1.5 sm:col-span-2' : 'space-y-1.5'}>
                      <Label htmlFor={`field-${field.key}`} className="text-xs text-slate-600">{field.label}</Label>
                      {field.type === 'course' ? (
                        <>
                          <Select
                            value={form.course_prosanet_id ? String(form.course_prosanet_id) : undefined}
                            onValueChange={(value) => setForm((current) => ({ ...current, course_prosanet_id: Number(value) }))}
                            disabled={!canManage || !isReviewable}
                          >
                            <SelectTrigger id={`field-${field.key}`}>
                              <SelectValue placeholder="Selecciona el curso del catálogo">
                                {selectedCourse ? `${selectedCourse.prosanet_id}: ${selectedCourse.name}` : form.course_prosanet_id ? `Curso ${form.course_prosanet_id}` : undefined}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent className="max-h-72">
                              {courseOptions.map((course) => (
                                <SelectItem key={course.prosanet_id} value={String(course.prosanet_id)}>
                                  {course.prosanet_id}: {course.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {document.data.course_name && (
                            <p className="text-xs text-slate-500">En el certificado: “{document.data.course_name}”</p>
                          )}
                        </>
                      ) : field.type === 'currency' ? (
                        <div className="relative">
                          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">$</span>
                          <Input
                            id={`field-${field.key}`}
                            type="text"
                            inputMode="numeric"
                            className="pl-7 tabular-nums"
                            value={formatThousands(form[field.key])}
                            onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value.replace(/\D/g, '') }))}
                            disabled={!canManage || !isReviewable}
                          />
                        </div>
                      ) : (
                        <Input
                          id={`field-${field.key}`}
                          type={field.type ?? 'text'}
                          value={(form[field.key] as string | number | null | undefined) ?? ''}
                          title={String(form[field.key] ?? '')}
                          onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value }))}
                          disabled={!canManage || !isReviewable}
                        />
                      )}
                      {HOLDER_DOCUMENT_FIELDS.includes(field.key) && (
                        <MatchHint matches={documentsMatch(form[field.key], document.document_number)} label="documento" />
                      )}
                      {HOLDER_NAME_FIELDS.includes(field.key) && <MatchHint matches={namesMatch(form[field.key], document.full_name)} label="nombre" />}
                    </div>
                  ))}
                </div>

                {document.kind === 'policy' && (
                  <p className="text-xs text-slate-500">
                    Monto mínimo para el proceso: <span className="font-medium">{formatCop(document.data.min_insured_amount)}</span>
                    {document.data.insured_amount_smmlv ? ` · En el documento: ${document.data.insured_amount_smmlv} SMMLV` : ''}
                    {document.data.insurer_canonical ? ` · Aseguradora del catálogo: ${document.data.insurer_canonical}` : ''}
                  </p>
                )}
                {document.data.expires_at_calculated && (
                  <p className="text-xs text-slate-500">La fecha de vencimiento se calculó con la vigencia configurada para el curso.</p>
                )}
                {document.status === 'rejected' && document.rejection_reason && (
                  <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">Motivo del rechazo: {document.rejection_reason}</p>
                )}

                <div className="border-t pt-3">
                  <button
                    type="button"
                    onClick={() => setShowHistory((value) => !value)}
                    aria-expanded={showHistory}
                    className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
                  >
                    {showHistory ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    <Clock className="h-4 w-4" /> Historial ({document.logs?.length ?? 0})
                  </button>
                  {showHistory && (
                    <ol className="mt-3 space-y-3 border-l border-slate-200 pl-4">
                      {(document.logs ?? []).map((log) => (
                        <li key={log.id} className="relative">
                          <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary-prosalud" />
                          <p className="text-sm text-slate-800">{HABILITATION_LOG_ACTIONS[log.action] ?? log.action}</p>
                          <p className="text-xs text-slate-500">
                            {formatDateTime(log.created_at)}
                            {log.user ? ` · ${log.user.name}` : ' · Sistema'}
                          </p>
                          {log.notes && <p className="mt-1 text-xs text-slate-600">{log.notes}</p>}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>

              {canManage && isReviewable && (
                <div className="sticky bottom-0 space-y-3 border-t bg-white px-6 py-3">
                  {showReject && (
                    <div className="space-y-2">
                      <Label htmlFor="reject-reason" className="text-xs">Motivo del rechazo (se envía al afiliado)</Label>
                      <Textarea
                        id="reject-reason"
                        value={rejectReason}
                        onChange={(event) => setRejectReason(event.target.value)}
                        placeholder="Ej.: El monto asegurado es inferior al requerido para tu proceso."
                        rows={2}
                        autoFocus
                      />
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    {showReject ? (
                      <>
                        <Button variant="ghost" onClick={() => setShowReject(false)} disabled={busyAction !== null}>
                          Cancelar
                        </Button>
                        <Button variant="destructive" className="ml-auto gap-2" onClick={handleReject} disabled={busyAction !== null}>
                          {busyAction === 'reject' ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
                          Confirmar rechazo
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          variant="outline"
                          className="gap-2 border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
                          disabled={busyAction !== null}
                          onClick={() => setShowReject(true)}
                        >
                          <XCircle className="h-4 w-4" /> Rechazar
                        </Button>
                        {document.extraction_status === 'failed' && (
                          <Button
                            variant="ghost"
                            className="gap-2"
                            disabled={busyAction !== null}
                            onClick={() => runAction('reprocess', () => habilitationAdminApi.reprocessDocument(document.id), 'Se envió nuevamente a extracción automática.')}
                          >
                            <RefreshCw className="h-4 w-4" /> Reintentar extracción
                          </Button>
                        )}
                        <div className="ml-auto flex gap-2">
                          {hasChanges && (
                            <Button variant="outline" className="gap-2" onClick={handleSave} disabled={busyAction !== null}>
                              {busyAction === 'save' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                              Guardar y validar
                            </Button>
                          )}
                          <Button
                            className="gap-2 bg-emerald-600 hover:bg-emerald-700"
                            disabled={hasChanges || busyAction !== null}
                            title={hasChanges ? 'Guarda los cambios antes de aprobar' : undefined}
                            onClick={() => runAction('approve', () => habilitationAdminApi.approveDocument(document.id), 'Documento aprobado. Se notificó al afiliado.')}
                          >
                            {busyAction === 'approve' ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                            Aprobar
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
          </>
        )}
        </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default HabilitationReviewDialog;
