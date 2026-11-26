import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileUp,
  FlaskConical,
  Home,
  Loader2,
  Mail,
  RotateCw,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import MainLayout from '@/components/layout/MainLayout';
import RequireAfiliadoDataUpdateAuth from '@/components/auth/RequireAfiliadoDataUpdateAuth';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { getHabilitationErrorMessage, habilitationPublicApi } from '@/services/habilitationApi';
import { HABILITATION_STATUS_STYLES, REQUIREMENT_STATUS, formatCourseName, formatDate } from '@/components/habilitacion/habilitationLabels';
import { Progress } from '@/components/ui/progress';
import { useHabilitationAvailability } from '@/hooks/useHabilitationAvailability';
import type {
  HabilitationAffiliateContact,
  HabilitationCatalog,
  HabilitationDocumentKind,
  HabilitationPublicDocument,
  HabilitationRequirements,
} from '@/types/habilitation';

const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

const KIND_OPTIONS: Array<{ value: HabilitationDocumentKind; title: string; icon: typeof BookOpenCheck }> = [
  { value: 'course', title: 'Curso', icon: BookOpenCheck },
  { value: 'policy', title: 'Póliza', icon: ShieldCheck },
];

const POLICY_FILENAME_HINTS = ['poliza', 'responsabilidad civil', 'fepasde', 'seguro', 'aseguradora'];

/** Sugiere el tipo a partir del nombre del archivo; el afiliado puede cambiarlo antes de enviar. */
const guessKindFromFileName = (fileName: string): HabilitationDocumentKind => {
  const normalized = fileName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return POLICY_FILENAME_HINTS.some((hint) => normalized.includes(hint)) ? 'policy' : 'course';
};

const DATA_UPDATE_PATH = '/servicios/actualizar-datos-personales';

type QueueStatus = 'pending' | 'uploading' | 'done' | 'error';

interface QueuedFile {
  id: string;
  file: File;
  kind: HabilitationDocumentKind;
  status: QueueStatus;
  error?: string;
}

const formatFileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);

const DocumentosHabilitacionContent: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [catalog, setCatalog] = useState<HabilitationCatalog | null>(null);
  const [contact, setContact] = useState<HabilitationAffiliateContact | null>(null);
  const [documents, setDocuments] = useState<HabilitationPublicDocument[]>([]);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(true);
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requirements, setRequirements] = useState<HabilitationRequirements | null>(null);

  const maxFiles = catalog?.max_files_per_submission ?? 20;
  const maxFileSizeKb = catalog?.max_file_size_kb ?? 10240;
  const doneCount = queue.filter((item) => item.status === 'done').length;
  const pendingCount = queue.filter((item) => item.status === 'pending' || item.status === 'error').length;
  const errorCount = queue.filter((item) => item.status === 'error').length;
  const progress = useMemo(() => (queue.length ? Math.round((doneCount * 100) / queue.length) : 0), [doneCount, queue.length]);

  const loadDocuments = useCallback(async () => {
    setIsLoadingDocuments(true);
    try {
      setDocuments(await habilitationPublicApi.getMyDocuments());
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible consultar tus documentos enviados.'));
    } finally {
      setIsLoadingDocuments(false);
    }
  }, []);

  useEffect(() => {
    habilitationPublicApi.getCatalog().then(setCatalog).catch(() => setCatalog(null));
    habilitationPublicApi.getMe().then(setContact).catch(() => setContact(null));
    habilitationPublicApi.getMyRequirements().then(setRequirements).catch(() => setRequirements(null));
    loadDocuments();
  }, [loadDocuments]);

  const addFiles = (selected: FileList | null) => {
    if (!selected) return;

    const valid: QueuedFile[] = [];
    Array.from(selected).forEach((file) => {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        toast.error(`${file.name}: solo se permiten archivos PDF, JPG o PNG.`);
      } else if (file.size > maxFileSizeKb * 1024) {
        toast.error(`${file.name}: supera el tamaño máximo de ${Math.round(maxFileSizeKb / 1024)} MB.`);
      } else {
        valid.push({ id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2)}`, file, kind: guessKindFromFileName(file.name), status: 'pending' });
      }
    });

    setQueue((current) => {
      const remaining = current.filter((item) => item.status !== 'done');
      const merged = [...remaining, ...valid];
      if (merged.length > maxFiles) {
        toast.error(`Puedes preparar hasta ${maxFiles} archivos por envío. Envía estos y luego agrega los demás.`);
      }
      return merged.slice(0, maxFiles);
    });

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const updateItem = (id: string, patch: Partial<QueuedFile>) =>
    setQueue((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const toSend = queue.filter((item) => item.status === 'pending' || item.status === 'error');
    if (toSend.length === 0) {
      toast.error('Adjunta al menos un documento.');
      return;
    }

    setIsSubmitting(true);
    let sent = 0;
    for (const item of toSend) {
      updateItem(item.id, { status: 'uploading', error: undefined });
      try {
        await habilitationPublicApi.uploadDocument(item.kind, item.file);
        updateItem(item.id, { status: 'done' });
        sent += 1;
      } catch (error) {
        updateItem(item.id, { status: 'error', error: getHabilitationErrorMessage(error, 'No se pudo enviar. Intenta nuevamente.') });
      }
    }
    setIsSubmitting(false);

    if (sent > 0) {
      toast.success(
        `${sent === 1 ? 'Recibimos tu documento' : `Recibimos ${sent} documentos`}. ${
          contact?.has_email ? 'Te informaremos por correo el resultado de la revisión.' : 'Consulta el resultado en esta página.'
        }`
      );
      await loadDocuments();
    }
    if (sent < toSend.length) {
      toast.error(`${toSend.length - sent} archivo(s) no se pudieron enviar. Revisa la lista y usa "Reintentar".`);
    }
  };

  return (
    <MainLayout>
      <div className="container mx-auto px-4 pb-2 pt-6 md:px-6 lg:px-8">
        <Breadcrumb className="mb-8">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/"><Home className="mr-1 inline-block h-4 w-4" /> Inicio</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>
                <FileCheck2 className="mr-1 inline-block h-4 w-4" /> Documentos de habilitación
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="container mx-auto space-y-8 px-4 py-8 md:px-6 lg:px-8">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-primary-prosalud-dark" />
            <h1 className="text-xl font-bold text-primary-prosalud-dark md:text-2xl">
              Actualiza tus documentos de habilitación
            </h1>
          </div>
          <p className="max-w-3xl text-sm text-muted-foreground md:text-base">
            Carga tus certificados de cursos y tus pólizas para mantener al día tus requisitos de habilitación.
            Revisaremos cada documento y te informaremos el resultado por correo electrónico.
          </p>
        </div>

        {contact?.test_mode && (
          <Alert className="border-amber-300 bg-amber-50 text-amber-900">
            <FlaskConical className="h-4 w-4 !text-amber-600" />
            <AlertTitle>Modo de prueba</AlertTitle>
            <AlertDescription className="text-sm">
              Este servicio aún no es público: solo lo ven usuarios internos con sesión iniciada. Los correos de recibido y de revisión llegan a{' '}
              <span className="font-medium">{contact.email_masked}</span>, no al afiliado, y no se envían recordatorios a los afiliados.
            </AlertDescription>
          </Alert>
        )}

        <Alert className="border-primary-prosalud/30 bg-primary-prosalud/5">
          <AlertCircle className="h-4 w-4 text-primary-prosalud" />
          <AlertTitle>Antes de cargar</AlertTitle>
          <AlertDescription>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              <li>El documento debe estar a tu nombre y ser legible (PDF o foto nítida en JPG o PNG).</li>
              <li>En los cursos deben verse el nombre del curso, la fecha de expedición y, si aplica, la de vencimiento.</li>
              <li>En las pólizas deben verse la aseguradora, el monto asegurado y la vigencia.</li>
            </ul>
          </AlertDescription>
        </Alert>

        {requirements?.profile && (
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="text-lg">Tus requisitos de habilitación</CardTitle>
                <CardDescription>
                  Cursos obligatorios para tu cargo ({requirements.profile.name}, {requirements.profile.hospital}) según nuestros registros.
                </CardDescription>
              </div>
              <div className="w-full sm:w-56">
                <Progress value={requirements.percent ?? 0} className="h-2 bg-slate-200" indicatorClassName="bg-emerald-600" />
                <p className="mt-1 text-xs text-slate-600">
                  {requirements.compliant} de {requirements.required} al día
                </p>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {requirements.items.map((item) => (
                  <li key={item.course_prosanet_id ?? item.course_name} className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-sm text-slate-800">{formatCourseName(item.course_name)}</p>
                      {item.expires_at && <p className="text-xs text-slate-500">Vence {formatDate(item.expires_at)}</p>}
                    </div>
                    <Badge variant="outline" className={cn('shrink-0', REQUIREMENT_STATUS[item.status].className)}>
                      {REQUIREMENT_STATUS[item.status].label}
                    </Badge>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-slate-500">
                Si un curso aparece sin registrar o vencido y ya lo tienes, carga el certificado abajo. Los documentos en revisión se reflejan cuando son aprobados.
              </p>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Cargar documentos</CardTitle>
              <CardDescription>
                Agrega tus certificados de cursos y pólizas, revisa que cada archivo tenga el tipo correcto y envíalos. Si tienes más de{' '}
                {maxFiles}, envía este grupo y luego agrega los demás.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-start gap-3">
                    <Mail className="mt-0.5 h-5 w-5 shrink-0 text-primary-prosalud" />
                    <div className="min-w-0 space-y-1 text-sm">
                      {contact === null ? (
                        <p className="text-slate-500">Consultando tus datos de contacto…</p>
                      ) : contact.has_email ? (
                        <>
                          <p className="text-slate-700">
                            Te informaremos el resultado a <span className="font-medium text-slate-900">{contact.email_masked}</span>, el correo registrado en
                            ProSalud.
                          </p>
                          <p className="text-xs text-slate-500">
                            ¿Ya no usas este correo?{' '}
                            <Link to={DATA_UPDATE_PATH} className="font-medium text-primary-prosalud underline-offset-2 hover:underline">
                              Solicita la actualización de tus datos
                            </Link>
                            .
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="font-medium text-amber-800">No tenemos un correo registrado para notificarte.</p>
                          <p className="text-xs text-slate-600">
                            Puedes enviar tus documentos y consultar el resultado en esta página. Para recibir avisos por correo,{' '}
                            <Link to={DATA_UPDATE_PATH} className="font-medium text-primary-prosalud underline-offset-2 hover:underline">
                              solicita la actualización de tus datos
                            </Link>
                            .
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <Label htmlFor="habilitation-files">Archivos</Label>
                  <label
                    htmlFor="habilitation-files"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      addFiles(event.dataTransfer.files);
                    }}
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-6 py-8 text-center transition-colors hover:border-primary-prosalud hover:bg-primary-prosalud/5"
                  >
                    <FileUp className="h-8 w-8 text-primary-prosalud" />
                    <span className="text-sm font-medium text-slate-800">Arrastra tus archivos o haz clic para seleccionarlos</span>
                    <span className="text-xs text-slate-500">
                      PDF, JPG o PNG · máximo {Math.round(maxFileSizeKb / 1024)} MB por archivo · hasta {maxFiles} archivos por envío
                    </span>
                  </label>
                  <input
                    ref={fileInputRef}
                    id="habilitation-files"
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="sr-only"
                    onChange={(event) => addFiles(event.target.files)}
                  />

                  {queue.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                        <span>
                          Indica si cada archivo es curso o póliza · {queue.length} de {maxFiles} archivos
                          {doneCount > 0 && ` · ${doneCount} enviados`}
                          {errorCount > 0 && ` · ${errorCount} con error`}
                        </span>
                        {!isSubmitting && doneCount > 0 && (
                          <button
                            type="button"
                            className="font-medium text-primary-prosalud hover:underline"
                            onClick={() => setQueue((current) => current.filter((item) => item.status !== 'done'))}
                          >
                            Limpiar enviados
                          </button>
                        )}
                      </div>
                      {(isSubmitting || doneCount > 0) && <Progress value={progress} className="h-1.5 bg-slate-200" indicatorClassName="bg-emerald-600" />}
                      <ul className="max-h-80 divide-y overflow-y-auto rounded-lg border">
                        {queue.map((item) => (
                          <li key={item.id} className="flex flex-col gap-2 px-3 py-2 text-sm sm:flex-row sm:items-center">
                            <div className="flex min-w-0 flex-1 items-center gap-2">
                              {item.status === 'done' ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Enviado" />
                              ) : item.status === 'uploading' ? (
                                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary-prosalud" aria-label="Enviando" />
                              ) : item.status === 'error' ? (
                                <XCircle className="h-4 w-4 shrink-0 text-red-600" aria-label="Error" />
                              ) : (
                                <Clock className="h-4 w-4 shrink-0 text-slate-400" aria-label="Pendiente" />
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-slate-800" title={item.file.name}>{item.file.name}</p>
                                <p className={cn('text-xs', item.status === 'error' ? 'text-red-600' : 'text-slate-500')}>
                                  {item.status === 'error' ? item.error : `${formatFileSize(item.file.size)}${item.status === 'done' ? ' · enviado' : ''}`}
                                </p>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2 pl-6 sm:pl-0">
                              <div className="inline-flex rounded-md border border-slate-200 p-0.5 text-xs" role="radiogroup" aria-label={`Tipo de ${item.file.name}`}>
                                {KIND_OPTIONS.map(({ value, title, icon: Icon }) => (
                                  <button
                                    key={value}
                                    type="button"
                                    role="radio"
                                    aria-checked={item.kind === value}
                                    disabled={item.status === 'done' || item.status === 'uploading'}
                                    onClick={() => updateItem(item.id, { kind: value })}
                                    className={cn(
                                      'inline-flex items-center gap-1 rounded px-2 py-1 transition-colors disabled:cursor-not-allowed',
                                      item.kind === value ? 'bg-primary-prosalud text-white' : 'text-slate-600 hover:bg-slate-100'
                                    )}
                                  >
                                    <Icon className="h-3.5 w-3.5" />
                                    {title}
                                  </button>
                                ))}
                              </div>
                              {item.status !== 'done' && item.status !== 'uploading' && (
                                <button
                                  type="button"
                                  disabled={isSubmitting}
                                  onClick={() => setQueue((current) => current.filter((queued) => queued.id !== item.id))}
                                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                                  aria-label={`Quitar ${item.file.name}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button type="submit" className="w-full gap-2 sm:w-auto" disabled={isSubmitting || pendingCount === 0}>
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : errorCount > 0 && errorCount === pendingCount ? (
                      <RotateCw className="h-4 w-4" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {isSubmitting
                      ? `Enviando ${doneCount + 1} de ${queue.length}…`
                      : errorCount > 0 && errorCount === pendingCount
                        ? 'Reintentar los que fallaron'
                        : pendingCount > 0
                          ? `Enviar ${pendingCount} ${pendingCount === 1 ? 'documento' : 'documentos'}`
                          : 'Enviar documentos'}
                  </Button>
                  {isSubmitting && <p className="text-xs text-slate-500">No cierres esta página hasta que termine el envío.</p>}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Mis documentos enviados</CardTitle>
              <CardDescription>Estado de la revisión de tus documentos.</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingDocuments ? (
                <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" /> Consultando…
                </div>
              ) : documents.length === 0 ? (
                <p className="py-6 text-sm text-slate-500">Aún no has enviado documentos de habilitación.</p>
              ) : (
                <ul className="space-y-3">
                  {documents.map((document) => (
                    <li key={document.id} className="rounded-lg border border-slate-200 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900" title={document.file_name}>{document.file_name}</p>
                          <p className="text-xs text-slate-500">
                            {document.kind_label} · {document.reference} · {formatDate(document.created_at)}
                          </p>
                        </div>
                        <Badge variant="outline" className={cn('shrink-0', HABILITATION_STATUS_STYLES[document.status])}>
                          {document.status === 'approved' && <CheckCircle2 className="mr-1 h-3 w-3" />}
                          {document.status_label}
                        </Badge>
                      </div>
                      {document.status === 'rejected' && document.rejection_reason && (
                        <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{document.rejection_reason}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
};

const DocumentosHabilitacionPage: React.FC = () => {
  const { isLoading, isAvailable } = useHabilitationAvailability();

  if (isLoading) {
    return (
      <MainLayout>
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary-prosalud" />
        </div>
      </MainLayout>
    );
  }

  if (!isAvailable) {
    return (
      <MainLayout>
        <div className="container mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center gap-3 px-4 text-center">
          <FileCheck2 className="h-10 w-10 text-primary-prosalud" />
          <h1 className="text-xl font-bold text-primary-prosalud-dark">Este servicio aún no está disponible</h1>
          <p className="text-sm text-muted-foreground">Muy pronto podrás cargar aquí tus certificados de cursos y tus pólizas.</p>
          <Button asChild variant="outline" className="mt-2">
            <Link to="/">Volver al inicio</Link>
          </Button>
        </div>
      </MainLayout>
    );
  }

  return (
    <RequireAfiliadoDataUpdateAuth>
      <DocumentosHabilitacionContent />
    </RequireAfiliadoDataUpdateAuth>
  );
};

export default DocumentosHabilitacionPage;
