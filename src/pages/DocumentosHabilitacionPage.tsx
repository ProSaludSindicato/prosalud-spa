import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  FileCheck2,
  FileUp,
  Home,
  Loader2,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import MainLayout from '@/components/layout/MainLayout';
import RequireAfiliadoDataUpdateAuth from '@/components/auth/RequireAfiliadoDataUpdateAuth';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAfiliadoAuth } from '@/context/AfiliadoAuthContext';
import { cn } from '@/lib/utils';
import { getHabilitationErrorMessage, habilitationPublicApi } from '@/services/habilitationApi';
import { HABILITATION_STATUS_STYLES, REQUIREMENT_STATUS, formatCourseName, formatDate } from '@/components/habilitacion/habilitationLabels';
import { Progress } from '@/components/ui/progress';
import type { HabilitationCatalog, HabilitationDocumentKind, HabilitationPublicDocument, HabilitationRequirements } from '@/types/habilitation';

const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

const KIND_OPTIONS: Array<{ value: HabilitationDocumentKind; title: string; description: string; icon: typeof BookOpenCheck }> = [
  {
    value: 'course',
    title: 'Curso',
    description: 'Certificados como Código Fucsia, RCP o soporte vital, con su fecha de expedición y vencimiento.',
    icon: BookOpenCheck,
  },
  {
    value: 'policy',
    title: 'Póliza',
    description: 'Póliza de responsabilidad civil con el monto asegurado y su vigencia.',
    icon: ShieldCheck,
  },
];

const formatFileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);

const DocumentosHabilitacionContent: React.FC = () => {
  const { afiliado } = useAfiliadoAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [catalog, setCatalog] = useState<HabilitationCatalog | null>(null);
  const [documents, setDocuments] = useState<HabilitationPublicDocument[]>([]);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(true);
  const [kind, setKind] = useState<HabilitationDocumentKind>('course');
  const [email, setEmail] = useState(afiliado?.correo_personal ?? '');
  const [files, setFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requirements, setRequirements] = useState<HabilitationRequirements | null>(null);

  const fullName = useMemo(
    () => [afiliado?.nombres, afiliado?.apellidos].filter(Boolean).join(' ').trim(),
    [afiliado?.nombres, afiliado?.apellidos]
  );
  const maxFiles = catalog?.max_files_per_upload ?? 5;
  const maxFileSizeKb = catalog?.max_file_size_kb ?? 10240;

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
    habilitationPublicApi.getMyRequirements().then(setRequirements).catch(() => setRequirements(null));
    loadDocuments();
  }, [loadDocuments]);

  const addFiles = (selected: FileList | null) => {
    if (!selected) return;

    const valid: File[] = [];
    Array.from(selected).forEach((file) => {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        toast.error(`${file.name}: solo se permiten archivos PDF, JPG o PNG.`);
      } else if (file.size > maxFileSizeKb * 1024) {
        toast.error(`${file.name}: supera el tamaño máximo de ${Math.round(maxFileSizeKb / 1024)} MB.`);
      } else {
        valid.push(file);
      }
    });

    setFiles((current) => {
      const merged = [...current, ...valid];
      if (merged.length > maxFiles) {
        toast.error(`Puedes adjuntar máximo ${maxFiles} documentos por envío.`);
      }
      return merged.slice(0, maxFiles);
    });

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (files.length === 0) {
      toast.error('Adjunta al menos un documento.');
      return;
    }
    if (!email.trim()) {
      toast.error('Indica un correo electrónico para informarte el resultado.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await habilitationPublicApi.uploadDocuments({ kind, fullName, email: email.trim(), files });
      toast.success(result.message);
      setFiles([]);
      await loadDocuments();
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible enviar tus documentos. Intenta nuevamente.'));
    } finally {
      setIsSubmitting(false);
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
                <Progress value={requirements.percent ?? 0} className="h-2" />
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
              <CardDescription>Selecciona el tipo de documento y adjunta los archivos.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-3">
                  <Label>Tipo de documento</Label>
                  <div className="grid gap-3 sm:grid-cols-2" role="radiogroup">
                    {KIND_OPTIONS.map((option) => {
                      const Icon = option.icon;
                      const selected = kind === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setKind(option.value)}
                          className={cn(
                            'flex gap-3 rounded-xl border p-4 text-left transition-colors',
                            selected
                              ? 'border-primary-prosalud bg-primary-prosalud/5 ring-1 ring-primary-prosalud'
                              : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                          )}
                        >
                          <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', selected ? 'text-primary-prosalud' : 'text-slate-500')} />
                          <span>
                            <span className="block font-semibold text-slate-900">{option.title}</span>
                            <span className="mt-1 block text-xs leading-relaxed text-slate-600">{option.description}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="habilitation-name">Nombre</Label>
                    <Input id="habilitation-name" value={fullName} disabled />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="habilitation-email">Correo para notificaciones</Label>
                    <Input
                      id="habilitation-email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="tucorreo@ejemplo.com"
                      required
                    />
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
                      PDF, JPG o PNG · máximo {Math.round(maxFileSizeKb / 1024)} MB por archivo · hasta {maxFiles} archivos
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

                  {files.length > 0 && (
                    <ul className="divide-y rounded-lg border">
                      {files.map((file, index) => (
                        <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                          <span className="min-w-0 truncate">{file.name}</span>
                          <span className="flex shrink-0 items-center gap-3 text-xs text-slate-500">
                            {formatFileSize(file.size)}
                            <button
                              type="button"
                              onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Quitar ${file.name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <Button type="submit" className="w-full gap-2 sm:w-auto" disabled={isSubmitting || files.length === 0}>
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {isSubmitting ? 'Enviando…' : 'Enviar documentos'}
                </Button>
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
                          <p className="truncate text-sm font-medium text-slate-900">{document.file_name}</p>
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

const DocumentosHabilitacionPage: React.FC = () => (
  <RequireAfiliadoDataUpdateAuth>
    <DocumentosHabilitacionContent />
  </RequireAfiliadoDataUpdateAuth>
);

export default DocumentosHabilitacionPage;
