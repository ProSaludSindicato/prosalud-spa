import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Loader2, RefreshCw, Save, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { getHabilitationErrorMessage, habilitationAdminApi, habilitationPublicApi } from '@/services/habilitationApi';
import {
  HABILITATION_LOG_ACTIONS,
  HABILITATION_STATUS_STYLES,
  formatCop,
  formatDateTime,
} from '@/components/habilitacion/habilitationLabels';
import type { HabilitationDocument, HabilitationDocumentData } from '@/types/habilitation';

interface FieldConfig {
  key: keyof HabilitationDocumentData;
  label: string;
  type?: 'text' | 'date' | 'number' | 'course';
  wide?: boolean;
}

const COURSE_FIELDS: FieldConfig[] = [
  { key: 'course_prosanet_id', label: 'Curso (catálogo ProSanet)', type: 'course', wide: true },
  { key: 'holder_name', label: 'Nombre del titular' },
  { key: 'holder_document', label: 'Documento del titular' },
  { key: 'issuer', label: 'Entidad que certifica' },
  { key: 'hours', label: 'Intensidad (horas)', type: 'number' },
  { key: 'issued_at', label: 'Fecha de expedición', type: 'date' },
  { key: 'expires_at', label: 'Fecha de vencimiento', type: 'date' },
];

const POLICY_FIELDS: FieldConfig[] = [
  { key: 'insurer', label: 'Aseguradora' },
  { key: 'policy_number', label: 'Número de póliza' },
  { key: 'insured_name', label: 'Nombre del asegurado' },
  { key: 'insured_document', label: 'Documento del asegurado' },
  { key: 'insured_amount', label: 'Monto asegurado (COP)', type: 'number' },
  { key: 'profession', label: 'Profesión u oficio' },
  { key: 'valid_from', label: 'Vigencia desde', type: 'date' },
  { key: 'valid_until', label: 'Vigencia hasta', type: 'date' },
  { key: 'issued_at', label: 'Fecha de expedición', type: 'date' },
];

const NUMERIC_FIELDS: Array<keyof HabilitationDocumentData> = ['course_prosanet_id', 'hours', 'insured_amount'];

interface HabilitationReviewDialogProps {
  documentId: number | null;
  canManage: boolean;
  onClose: () => void;
  onChanged: () => void;
}

const HabilitationReviewDialog: React.FC<HabilitationReviewDialogProps> = ({ documentId, canManage, onClose, onChanged }) => {
  const [document, setDocument] = useState<HabilitationDocument | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [form, setForm] = useState<HabilitationDocumentData>({});
  const [rejectReason, setRejectReason] = useState('');
  const [showReject, setShowReject] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [courseOptions, setCourseOptions] = useState<Array<{ prosanet_id: number; name: string }>>([]);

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
  const isReviewable = document ? ['pre_validated', 'needs_review'].includes(document.status) : false;
  const isImage = document?.file.mime.startsWith('image/');

  const hasChanges = useMemo(
    () => fields.some((field) => String(form[field.key] ?? '') !== String(document?.data?.[field.key] ?? '')),
    [fields, form, document]
  );

  const runAction = async (action: string, request: () => Promise<HabilitationDocument>, successMessage: string) => {
    setBusyAction(action);
    try {
      const updated = await request();
      setDocument(updated);
      setForm(updated.data ?? {});
      toast.success(successMessage);
      onChanged();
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
    <Dialog open={documentId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] w-[96vw] max-w-6xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-3">
            {document ? `${document.kind_label} · ${document.reference}` : 'Cargando documento…'}
            {document && (
              <Badge variant="outline" className={HABILITATION_STATUS_STYLES[document.status]}>
                {document.status_label}
              </Badge>
            )}
          </DialogTitle>
          {document && (
            <DialogDescription>
              {document.full_name} · {document.document_type} {document.document_number}
              {document.process ? ` · ${document.process}` : ''}
              {document.hospital ? ` · ${document.hospital}` : ''}
            </DialogDescription>
          )}
        </DialogHeader>

        {!document ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Cargando…
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="min-h-[420px] overflow-hidden rounded-lg border bg-slate-50">
              {!fileUrl ? (
                <div className="flex h-full min-h-[420px] items-center justify-center text-sm text-slate-500">
                  Vista previa no disponible
                </div>
              ) : isImage ? (
                <img src={fileUrl} alt={document.file.name} className="h-full max-h-[70vh] w-full object-contain" />
              ) : (
                <iframe src={fileUrl} title={document.file.name} className="h-[70vh] w-full" />
              )}
            </div>

            <div className="space-y-5">
              {document.validation_issues.length > 0 ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-800">
                    <AlertTriangle className="h-4 w-4" /> Observaciones de la validación
                  </p>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-amber-900">
                    {document.validation_issues.map((issue) => (
                      <li key={issue.code}>{issue.message}</li>
                    ))}
                  </ul>
                </div>
              ) : document.extraction_status === 'completed' ? (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" /> Los datos cumplen las validaciones configuradas.
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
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
                          <SelectTrigger id={`field-${field.key}`}><SelectValue placeholder="Selecciona el curso del catálogo" /></SelectTrigger>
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
                    ) : (
                      <Input
                        id={`field-${field.key}`}
                        type={field.type ?? 'text'}
                        value={(form[field.key] as string | number | null | undefined) ?? ''}
                        onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value }))}
                        disabled={!canManage || !isReviewable}
                      />
                    )}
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

              {canManage && isReviewable && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" className="gap-2" onClick={handleSave} disabled={!hasChanges || busyAction !== null}>
                      {busyAction === 'save' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Guardar y validar
                    </Button>
                    <Button
                      className="gap-2 bg-emerald-600 hover:bg-emerald-700"
                      disabled={hasChanges || busyAction !== null}
                      title={hasChanges ? 'Guarda los cambios antes de aprobar' : undefined}
                      onClick={() => runAction('approve', () => habilitationAdminApi.approveDocument(document.id), 'Documento aprobado. Se notificó al afiliado.')}
                    >
                      {busyAction === 'approve' ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                      Aprobar
                    </Button>
                    <Button variant="destructive" className="gap-2" disabled={busyAction !== null} onClick={() => setShowReject((value) => !value)}>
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
                  </div>

                  {showReject && (
                    <div className="space-y-2 rounded-lg border border-red-200 p-3">
                      <Label htmlFor="reject-reason">Motivo del rechazo (se envía al afiliado)</Label>
                      <Textarea
                        id="reject-reason"
                        value={rejectReason}
                        onChange={(event) => setRejectReason(event.target.value)}
                        placeholder="Ej.: El monto asegurado es inferior al requerido para tu proceso."
                        rows={3}
                      />
                      <Button variant="destructive" size="sm" onClick={handleReject} disabled={busyAction !== null}>
                        {busyAction === 'reject' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Confirmar rechazo
                      </Button>
                    </div>
                  )}
                </div>
              )}

              <Separator />

              <div>
                <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Clock className="h-4 w-4" /> Trazabilidad
                </p>
                <ol className="space-y-3 border-l border-slate-200 pl-4">
                  {(document.logs ?? []).map((log) => (
                    <li key={log.id} className="relative">
                      <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary-prosalud" />
                      <p className="text-sm text-slate-800">{HABILITATION_LOG_ACTIONS[log.action] ?? log.action}</p>
                      <p className={cn('text-xs text-slate-500')}>
                        {formatDateTime(log.created_at)}
                        {log.user ? ` · ${log.user.name}` : ' · Sistema'}
                      </p>
                      {log.notes && <p className="mt-1 text-xs text-slate-600">{log.notes}</p>}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default HabilitationReviewDialog;
