import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import AdminLayout from '@/components/admin/AdminLayout';
import { cn } from '@/lib/utils';
import { usePermissions } from '@/hooks/usePermissions';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { toast } from 'sonner';
import {
  FileSignature,
  Send,
  History,
  BarChart3,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Mail,
  Eye,
  Clock,
  Search,
  Filter,
  RefreshCw,
  Calendar,
  X,
  Plus,
  FileText,
  FilePlus,
  User,
  Building2,
  DollarSign,
  Settings,
  IdCard,
  Hash,
  Download,
  ExternalLink,
  FileDown,
  Upload,
  FileSpreadsheet,
  PenLine,
  CheckSquare,
  Star,
  ChevronLeft,
  ChevronRight,
  Ban,
} from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
// Manual signing service (ACTIVE)
import {
  getEmailHistory as getEmailHistoryManual,
  resendEmails as resendEmailsManual,
  retryFailedEmails,
  getFailedEmailDays,
  getStatistics as getStatisticsManual,
  getTrackingDetail,
  generateAndSendConvenio,
  downloadGeneratedConvenio,
  exportTemplate,
  importBulkConvenios,
  importPdfZip,
  getConvenioDeliveryConfig,
  invalidateConvenio,
  requestAffiliateResign,
  CONVENIO_DUPLICATE_IMPORT_CHECK_ENABLED,
  isConvenioDuplicateImportError,
  downloadConvenioFinalPdf,
  downloadConvenioOriginalPdf,
  openBlankConvenioPreviewTab,
  openPdfBlobInNewTab,
  signAsPresident,
  signAsPresidentBulk,
  completeConvenioBulk,
  fetchActivePresidentSignBatch,
  isPresidentSignBatchDismissed,
  ConvenioReviewTrackingItem,
  ConvenioEmailTracking,
  ConvenioSigningEstado,
  ConvenioDeliveryMode,
  visibleConvenioSendError,
  EmailHistoryParams as ManualEmailHistoryParams,
  EmailHistoryResponse,
  EmailHistoryEstadoFiltro,
  EmailHistoryCalificacionFiltro,
  GenerateAndSendConvenioRequest,
  GenerateAndSendConvenioResponse,
  DownloadGeneratedConvenioResult,
  ImportBulkConveniosResponse,
  ImportPdfZipResponse,
  ConvenioDuplicateAction,
  ConvenioDuplicateConflict,
  ConvenioImportConfirmation,
  TrackingDetailResponse,
  CONVENIO_PERIODO_TODOS,
  currentConvenioPeriodo,
  convenioPeriodoLabel,
  fallbackConvenioPeriodos,
} from '@/services/conveniosManualService';
import {
  authenticateForDataUpdate,
  AuthenticateForDataUpdateRequest,
  AfiliadoDataForUpdate,
  ConvenioDataForUpdate,
} from '@/services/afiliadosDataUpdateService';
// DocuSign service (TEMPORARILY DISABLED - preserved for future use)
// El servicio documentSigningService.ts contiene toda la funcionalidad de DocuSign
// y está preservado para reactivación futura. Las rutas del backend están comentadas
// pero no eliminadas. Para reactivar, cambiar DOCUSIGN_ENABLED a true y descomentar
// las importaciones y código relacionado.
// import { sendBulkEmails, getEmailHistory, resendEmails, getStatistics, EmailTracking, EmailHistoryParams } from '@/services/documentSigningService';
import DataPagination from '@/components/ui/data-pagination';
import ExportConvenioHistoryDialog from '@/components/admin/convenios/ExportConvenioHistoryDialog';
import PresidentSignCampaignDialog from '@/components/admin/convenios/PresidentSignCampaignDialog';
import PresidentSignBatchProgressBar from '@/components/admin/convenios/PresidentSignBatchProgressBar';
import ConvenioReviewDialog from '@/components/admin/convenios/ConvenioReviewDialog';
import ConvenioManagementStatistics from '@/components/admin/convenios/ConvenioManagementStatistics';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import ConvenioActivityTimeline from '@/components/admin/convenios/ConvenioActivityTimeline';
import ImportDuplicateConfirmDialog from '@/components/admin/convenios/ImportDuplicateConfirmDialog';
import InvalidateConvenioDialog from '@/components/admin/convenios/InvalidateConvenioDialog';
import RequestAffiliateResignDialog from '@/components/admin/convenios/RequestAffiliateResignDialog';
import ConvenioTestOrRealDialog from '@/components/admin/convenios/ConvenioTestOrRealDialog';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { PieChart, Pie, Cell, Legend, ResponsiveContainer } from 'recharts';
import { buildConvenioHospitalOptions } from '@/utils/hospitalDisplayName';

// Opciones de hospitales / sedes (catálogo alineado con backend Laravel)
const HOSPITAL_OPTIONS = buildConvenioHospitalOptions();

// Mapa de label de hospital a ciudad para prediligenciar ciudad cuando aplique
const HOSPITAL_CITY_MAP: Record<string, string> = {
  'E.S.E. Hospital La María': 'MEDELLÍN (ANT)',
  'E.S.E. Hospital Marco Fidel Suarez de Bello': 'BELLO (ANT)',
  'E.S.E. Hospital San Juan de Dios - Rionegro': 'RIONEGRO (ANT)',
  'E.S.E. Hospital Carisma': 'MEDELLÍN (ANT)',
};

// Schema de validación para el formulario de crear convenio
const createConvenioSchema = z.object({
  // Campos requeridos
  numero_documento: z.string().min(1, 'El número de documento es requerido').max(50, 'El número de documento no puede exceder 50 caracteres'),
  apellidos: z.string().min(1, 'Los apellidos son requeridos').max(255, 'Los apellidos no pueden exceder 255 caracteres'),
  nombres: z.string().min(1, 'Los nombres son requeridos').max(255, 'Los nombres no pueden exceder 255 caracteres'),
  fecha_nacimiento: z.string().min(1, 'La fecha de nacimiento es requerida').refine((val) => {
    return /^\d{4}-\d{2}-\d{2}$/.test(val);
  }, 'La fecha de nacimiento debe estar en formato YYYY-MM-DD'),
  lugar_nacimiento: z.string().min(1, 'El lugar de nacimiento es requerido').max(255, 'El lugar de nacimiento no puede exceder 255 caracteres'),
  
  // Campos requeridos - Datos del Convenio
  proceso: z.string().min(1, 'El proceso es requerido').max(255, 'El proceso no puede exceder 255 caracteres'),
  ciudad: z.string().min(1, 'La ciudad es requerida').max(255, 'La ciudad no puede exceder 255 caracteres'),
  sede: z.string().min(1, 'La sede es requerida').max(255, 'La sede no puede exceder 255 caracteres'),
  fecha_inicio: z.string().min(1, 'La fecha de inicio es requerida').refine((val) => {
    return /^\d{4}-\d{2}-\d{2}$/.test(val);
  }, 'La fecha debe estar en formato YYYY-MM-DD'),
  fecha_finalizacion: z.string().optional().refine((val) => {
    if (!val) return true;
    return /^\d{4}-\d{2}-\d{2}$/.test(val);
  }, 'La fecha debe estar en formato YYYY-MM-DD'),
  direccion: z.string().min(1, 'La dirección es requerida').max(500, 'La dirección no puede exceder 500 caracteres'),
  celular: z.string().min(1, 'El celular es requerido').max(50, 'El celular no puede exceder 50 caracteres'),
  
  // Campos requeridos - Compensación
  tipo_compensacion: z.enum(['redactada', 'valores'], { required_error: 'Selecciona un tipo de compensación' }),
  compensacion_basica_redactada: z.string().optional(),
  
  // Campos opcionales - Valores de Compensación
  basico: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  auxilios: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  auxilio_especial: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  manutencion: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  provisiones: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  horas: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  valor_hora_diurna: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  valor_hora_nocturna: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  valor_hora_diurna_festiva: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  valor_hora_nocturna_festiva: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  auxilio_de_transporte: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  auxilio_de_manutencion: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  auxilio_de_encierro: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  auxilio_de_rodamiento: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  valor_auxilio_diurno: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  valor_auxilio_recargo_nocturno: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  valor_auxilio_recargo_festivo: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  valor_auxilio_recargo_festivo_nocturno: z.number().min(0, 'El valor debe ser mayor o igual a 0').optional(),
  
  // Campos opcionales - Techo (TEMPORALMENTE COMENTADO)
  // tiene_techo: z.boolean().optional(),
  
  // Campos opcionales - Opciones de Procesamiento
  send_email: z.boolean().optional(),
  email: z.string().email('El email debe tener un formato válido').max(255, 'El email no puede exceder 255 caracteres').optional(),
  download: z.boolean().optional(),
}).superRefine((data, ctx) => {
  // Validar compensación según el tipo seleccionado
  if (data.tipo_compensacion === 'redactada') {
    if (!data.compensacion_basica_redactada || data.compensacion_basica_redactada.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'La compensación redactada es requerida',
        path: ['compensacion_basica_redactada'],
      });
    }
  } else if (data.tipo_compensacion === 'valores') {
    // Validar que al menos un valor de compensación haya sido diligenciado
    const hasAnyValue =
      data.basico != null ||
      data.auxilios != null ||
      data.auxilio_especial != null ||
      data.manutencion != null ||
      data.provisiones != null ||
      data.valor_hora_diurna != null ||
      data.valor_hora_nocturna != null ||
      data.valor_hora_diurna_festiva != null ||
      data.valor_hora_nocturna_festiva != null ||
      data.auxilio_de_transporte != null ||
      data.auxilio_de_manutencion != null ||
      data.auxilio_de_encierro != null ||
      data.auxilio_de_rodamiento != null ||
      data.valor_auxilio_diurno != null ||
      data.valor_auxilio_recargo_nocturno != null ||
      data.valor_auxilio_recargo_festivo != null ||
      data.valor_auxilio_recargo_festivo_nocturno != null;

    if (!hasAnyValue) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Debes diligenciar al menos un valor de compensación cuando se usan valores individuales',
        path: ['tipo_compensacion'],
      });
    }
  }
  
  // Validar email si send_email está activado
  if (data.send_email) {
    if (!data.email || data.email.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'El correo electrónico es requerido cuando se activa el envío por correo',
        path: ['email'],
      });
    }
  }
});

type CreateConvenioFormValues = z.infer<typeof createConvenioSchema>;

/** Misma convención que AdminSolicitudBienestarPage / AdminUsuariosPage / AdminDashboard (grid en TabsList reparte el ancho). */
const CONVENIO_TAB_TRIGGER_CLASS =
  'flex h-auto w-full min-w-0 max-w-full items-center justify-center gap-1.5 sm:gap-2 overflow-hidden whitespace-normal py-2 text-xs sm:text-sm data-[state=active]:bg-accent data-[state=active]:text-accent-foreground transition-all duration-200';

const AUDIT_EVENT_LABELS: Record<string, string> = {
  document_opened: 'Documento abierto',
  page_navigated: 'Navegó en el documento',
  signature_area_clicked: 'Abrió el recuadro de firma',
  signature_drawn: 'Dibujó su firma',
  signature_uploaded: 'Subió una imagen de firma',
  signature_positioned: 'Colocó la firma en el documento',
  signature_cleared: 'Borró la firma',
  terms_accepted: 'Aceptó términos y condiciones',
  document_submitted: 'Envió el convenio firmado',
  document_confirmed: 'Confirmó el envío',
  document_downloaded: 'Descargó el documento firmado',
};

const auditEventLabel = (event: { type: string; label?: string; metadata?: Record<string, unknown> }): string => {
  if (event.label) {
    return event.label;
  }
  if (event.type === 'page_navigated' && event.metadata?.reason === 'signature_page') {
    return 'Llegó a la página de firma';
  }
  return AUDIT_EVENT_LABELS[event.type] ?? 'Actividad en el visor';
};

const SATISFACTION_SCORE_LABELS: Record<number, string> = {
  1: 'Muy mala',
  2: 'Mala',
  3: 'Regular',
  4: 'Buena',
  5: 'Excelente',
};

function formatFailedEmailDayLabel(fecha: string): string {
  return format(new Date(`${fecha}T12:00:00`), "d 'de' MMMM yyyy", { locale: es });
}

function SatisfactionStars({ score, className }: { score: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} aria-label={`${score} de 5`}>
      {([1, 2, 3, 4, 5] as const).map((value) => (
        <Star
          key={value}
          className={cn(
            'h-4 w-4',
            value <= score ? 'fill-amber-500 text-amber-500' : 'text-muted-foreground/30',
          )}
          aria-hidden
        />
      ))}
    </span>
  );
}

const AdminDocumentSigningPage: React.FC = () => {
  const { can } = usePermissions();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('history');

  useEffect(() => {
    if (activeTab === 'send') {
      setActiveTab('history');
    }
  }, [activeTab]);

  const [resendDialogOpen, setResendDialogOpen] = useState(false);
  
  // Estados para importación masiva
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [bulkImportMode, setBulkImportMode] = useState<'excel' | 'zip'>('excel');
  const [bulkSendEmail, setBulkSendEmail] = useState(true);
  // Con modo TEST habilitado, acción en espera de que el usuario elija si es de prueba o real.
  const [pendingDeliveryChoice, setPendingDeliveryChoice] = useState<
    | { kind: 'create'; data: CreateConvenioFormValues }
    | { kind: 'import' }
    | { kind: 'bulk_resend' }
    | null
  >(null);
  const lastImportIsTestRef = useRef<boolean | undefined>(undefined);
  const [importResult, setImportResult] = useState<ImportBulkConveniosResponse | null>(null);
  const [importZipResult, setImportZipResult] = useState<ImportPdfZipResponse | null>(null);
  // TODO: reactivar cuando retomen confirmación de duplicados en importación.
  const [duplicateImportOpen, setDuplicateImportOpen] = useState(false);
  const [duplicateConflicts, setDuplicateConflicts] = useState<ConvenioDuplicateConflict[]>([]);
  const [invalidateDialogOpen, setInvalidateDialogOpen] = useState(false);
  const [trackingToInvalidate, setTrackingToInvalidate] = useState<ConvenioEmailTracking | null>(null);
  const [affiliateResignDialogOpen, setAffiliateResignDialogOpen] = useState(false);
  const [trackingToAffiliateResign, setTrackingToAffiliateResign] = useState<ConvenioEmailTracking | null>(null);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [selectedTrackingId, setSelectedTrackingId] = useState<number | null>(null);
  const [selectedTrackingInfo, setSelectedTrackingInfo] = useState<ConvenioEmailTracking | null>(null);
  const [resendEmail, setResendEmail] = useState('');
  const [isResending, setIsResending] = useState(false);
  const [isBulkResending, setIsBulkResending] = useState(false);
  const [retryFailedDialogOpen, setRetryFailedDialogOpen] = useState(false);
  const [isRetryingFailed, setIsRetryingFailed] = useState(false);
  const [selectedRetryDates, setSelectedRetryDates] = useState<string[]>([]);
  const [trackingDetailOpen, setTrackingDetailOpen] = useState(false);
  const [trackingDetail, setTrackingDetail] = useState<TrackingDetailResponse['data'] | null>(null);
  const [isLoadingTrackingDetail, setIsLoadingTrackingDetail] = useState(false);
  const [isManualRefreshingHistory, setIsManualRefreshingHistory] = useState(false);
  const [isManualRefreshingStats, setIsManualRefreshingStats] = useState(false);
  
  // Estado para consulta de afiliado
  const [consultTipoDocumento, setConsultTipoDocumento] = useState<string>('CC');
  const [consultDocumento, setConsultDocumento] = useState<string>('');
  const [consultFechaExpedicion, setConsultFechaExpedicion] = useState<string>('');
  const [isConsulting, setIsConsulting] = useState(false);
  const [consultedData, setConsultedData] = useState<{
    afiliado: AfiliadoDataForUpdate;
    convenios: ConvenioDataForUpdate[];
  } | null>(null);
  
  // Form para crear convenio
  const createConvenioForm = useForm<CreateConvenioFormValues>({
    resolver: zodResolver(createConvenioSchema),
    defaultValues: {
      numero_documento: '',
      apellidos: '',
      nombres: '',
      fecha_nacimiento: '',
      lugar_nacimiento: '',
      proceso: '',
      ciudad: '',
      sede: '',
      fecha_inicio: '',
      direccion: '',
      celular: '',
      send_email: true,
      download: true,
      tipo_compensacion: undefined,
      // tiene_techo: false, // TEMPORALMENTE COMENTADO
    },
  });
  
  // Observar el tipo de compensación seleccionado
  const tipoCompensacion = createConvenioForm.watch('tipo_compensacion');
  
  // Componente helper para input monetario
  const MoneyInput = ({ field, placeholder, ...props }: { field: any; placeholder?: string; [key: string]: any }) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [localValue, setLocalValue] = useState<string>(() => 
      field.value !== undefined && field.value !== null ? field.value.toString() : ''
    );
    const isFocusedRef = useRef(false);
    const hasInitializedRef = useRef(false);
    
    // Función para formatear número con separadores de miles
    const formatNumber = (value: string): string => {
      if (!value || value === '') return '';
      // Remover cualquier formato existente
      const numericValue = value.replace(/\./g, '');
      // Formatear con puntos como separadores de miles
      return numericValue.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    };
    
    // Función para remover formato (solo números)
    const unformatNumber = (value: string): string => {
      return value.replace(/\./g, '');
    };
    
    // Inicializar el valor local solo una vez al montar o cuando cambia externamente (no desde el input)
    useEffect(() => {
      if (!isFocusedRef.current && !hasInitializedRef.current) {
        const newValue = field.value !== undefined && field.value !== null ? field.value.toString() : '';
        setLocalValue(newValue);
        hasInitializedRef.current = true;
      }
    }, []);
    
    // Sincronizar solo cuando el valor cambia externamente (reset del formulario, prediligenciado, etc.)
    // pero NO cuando el input está enfocado
    useEffect(() => {
      if (!isFocusedRef.current) {
        const newValue = field.value !== undefined && field.value !== null ? field.value.toString() : '';
        if (newValue !== localValue) {
          setLocalValue(newValue);
        }
      }
    }, [field.value]);
    
    // Valor formateado para mostrar (con puntos como separadores de miles)
    const displayValue = isFocusedRef.current 
      ? localValue // Mientras está enfocado, mostrar sin formato para facilitar edición
      : formatNumber(localValue); // Cuando no está enfocado, mostrar formateado
    
    return (
      <div className="flex items-center rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
        <div className="shrink-0 text-base text-muted-foreground select-none">$</div>
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          placeholder={placeholder}
          value={displayValue}
          onFocus={() => {
            isFocusedRef.current = true;
            // Al enfocar, mostrar el valor sin formato para facilitar edición
            setLocalValue(unformatNumber(localValue));
          }}
          onChange={(e) => {
            const newValue = e.target.value;
            // Remover formato y permitir solo números
            const unformatted = unformatNumber(newValue);
            if (unformatted === '' || /^\d+$/.test(unformatted)) {
              setLocalValue(unformatted);
              // NO actualizar el formulario aquí para evitar re-renders
              // Solo actualizar en onBlur
            }
          }}
          onBlur={() => {
            isFocusedRef.current = false;
            // Actualizar el formulario solo cuando se pierde el foco
            const unformatted = unformatNumber(localValue);
            if (unformatted === '') {
              field.onChange(undefined);
            } else {
              const numValue = Number(unformatted);
              if (!isNaN(numValue)) {
                field.onChange(numValue);
              } else {
                field.onChange(undefined);
              }
            }
          }}
          className="block min-w-0 grow bg-background py-1.5 pr-3 pl-1 text-base text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-sm"
          {...props}
        />
        <div className="shrink-0 text-base text-muted-foreground select-none">COP</div>
      </div>
    );
  };
  
  // Función para consultar datos del afiliado
  const handleConsultAffiliate = async () => {
    if (!consultDocumento.trim() || !consultFechaExpedicion) {
      toast.error('Datos incompletos', {
        description: 'Por favor, ingresa el número de documento y la fecha de expedición.',
      });
      return;
    }

    setIsConsulting(true);
    try {
      const requestData: AuthenticateForDataUpdateRequest = {
        tipo_documento: consultTipoDocumento,
        documento: consultDocumento.trim(),
        fecha_expedicion: consultFechaExpedicion,
      };

      const response = await authenticateForDataUpdate(requestData);
      
      if (response.success && response.data) {
        setConsultedData({
          afiliado: response.data.afiliado,
          convenios: response.data.convenios,
        });
        
        // Prediligenciar formulario
        const afiliado = response.data.afiliado;
        const convenioActivo = response.data.convenios.find(c => c.estado === 'ACTIVO') || response.data.convenios[0];
        
        // Función helper para formatear fecha
        const formatDate = (dateString: string | null | undefined): string => {
          if (!dateString) return '';
          // Si ya está en formato YYYY-MM-DD, retornar directamente
          if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return dateString;
          // Si tiene formato ISO con T, extraer solo la fecha
          if (dateString.includes('T')) return dateString.split('T')[0];
          // Intentar parsear y formatear
          try {
            const date = new Date(dateString);
            if (!isNaN(date.getTime())) {
              return date.toISOString().split('T')[0];
            }
          } catch {
            // Si falla, retornar vacío
          }
          return '';
        };

        const toUpperSafe = (value: string | null | undefined) => (value || '').toUpperCase();

        // Función para normalizar texto (mayúsculas y sin acentos) para comparación
        const normalizeForComparison = (text: string): string => {
          return text
            .toUpperCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, ''); // Elimina acentos
        };

        // Buscar label legible de la sede a partir del código del convenio
        const rawSedeCode = convenioActivo?.cliente || '';
        const sedeOption = HOSPITAL_OPTIONS.find((opt) => opt.value === rawSedeCode);
        const sedeLabel = sedeOption?.label || rawSedeCode || '';
        
        // Buscar ciudad en el mapa usando comparación case-insensitive y sin acentos
        let ciudadDesdeSede = '';
        if (sedeLabel) {
          const normalizedSedeLabel = normalizeForComparison(sedeLabel);
          const matchingKey = Object.keys(HOSPITAL_CITY_MAP).find(
            key => normalizeForComparison(key) === normalizedSedeLabel
          );
          if (matchingKey) {
            ciudadDesdeSede = HOSPITAL_CITY_MAP[matchingKey];
          }
        }
        
        // Importante: no sobrescribir fecha_inicio.
        // Conservamos el valor actual del formulario (por defecto vacío: la fecha debe ingresarla el usuario).
        const currentFechaInicio = createConvenioForm.getValues('fecha_inicio') || '';
        const currentFechaNacimiento = createConvenioForm.getValues('fecha_nacimiento') || '';
        const currentLugarNacimiento = createConvenioForm.getValues('lugar_nacimiento') || '';

        createConvenioForm.reset({
          numero_documento: afiliado.documento || '',
          apellidos: toUpperSafe(afiliado.apellidos),
          nombres: toUpperSafe(afiliado.nombres),
          fecha_nacimiento: (afiliado as any).fecha_nacimiento ? formatDate((afiliado as any).fecha_nacimiento) : currentFechaNacimiento,
          lugar_nacimiento: (afiliado as any).lugar_nacimiento ? toUpperSafe((afiliado as any).lugar_nacimiento) : currentLugarNacimiento,
          proceso: convenioActivo?.proceso ? toUpperSafe(convenioActivo.proceso) : '',
          ciudad: ciudadDesdeSede,
          sede: sedeLabel ? toUpperSafe(sedeLabel) : '',
          fecha_inicio: currentFechaInicio,
          fecha_finalizacion: formatDate(convenioActivo?.fecha_fin),
          direccion: afiliado.direccion || '',
          celular: afiliado.celular || '',
          send_email: true,
          email: afiliado.correo_personal || '',
          download: true,
          tipo_compensacion: undefined,
        });
        
        toast.success('Datos consultados exitosamente', {
          description: `Se encontraron los datos de ${afiliado.nombres} ${afiliado.apellidos}. El formulario ha sido prediligenciado.`,
          duration: 5000,
        });
      }
    } catch (error: any) {
      toast.error('Error al consultar', {
        description: error.message || 'No se pudo consultar los datos del afiliado. Verifica que el afiliado exista en el sistema.',
      });
      setConsultedData(null);
    } finally {
      setIsConsulting(false);
    }
  };
  
  // Filtros para historial (Manual)
  const [historyFilters, setHistoryFilters] = useState<ManualEmailHistoryParams>({
    per_page: 15,
    page: 1,
  });
  const [periodoFilter, setPeriodoFilter] = useState<string>(() => currentConvenioPeriodo());
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  
  // Filtros para estadísticas (Manual)
  const [statsFilters, setStatsFilters] = useState<{ fecha_desde?: string; fecha_hasta?: string }>({});
  // Estado para selección múltiple (firma presidencial bulk)
  const [selectedTrackingIds, setSelectedTrackingIds] = useState<Set<number>>(new Set());
  const [isBulkSigning, setIsBulkSigning] = useState(false);
  const [isBulkCompletingReview, setIsBulkCompletingReview] = useState(false);
  const [confirmBulkCompleteReviewOpen, setConfirmBulkCompleteReviewOpen] = useState(false);
  const [campaignDialogOpen, setCampaignDialogOpen] = useState(false);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [reviewBatchId, setReviewBatchId] = useState<number | null>(null);
  const [reviewInitialTrackings, setReviewInitialTrackings] = useState<ConvenioReviewTrackingItem[]>([]);
  const [activePresidentBatchId, setActivePresidentBatchId] = useState<number | null>(null);
  const [showPresidentBatchBar, setShowPresidentBatchBar] = useState(false);
  const [forcePresidentPollingUntil, setForcePresidentPollingUntil] = useState<number | null>(null);
  const [pendingPresidentQueueUntil, setPendingPresidentQueueUntil] = useState<Record<number, number>>({});
  const [highlightedPresidentSignIds, setHighlightedPresidentSignIds] = useState<
    Record<number, 'success' | 'error'>
  >({});

  type PresidentSignWatch = {
    id: number;
    nombre_afiliado: string;
    documento: string;
    lastKnownEstado: ConvenioSigningEstado | null | undefined;
  };

  const watchedPresidentSignsRef = useRef<Map<number, PresidentSignWatch>>(new Map());
  const presidentSignHighlightTimeoutsRef = useRef<Record<number, number>>({});

  const clearPresidentSignHighlight = useCallback((trackingId: number) => {
    setHighlightedPresidentSignIds((previous) => {
      if (!(trackingId in previous)) {
        return previous;
      }
      const next = { ...previous };
      delete next[trackingId];
      return next;
    });
  }, []);

  const schedulePresidentSignHighlightClear = useCallback(
    (trackingId: number) => {
      const existing = presidentSignHighlightTimeoutsRef.current[trackingId];
      if (existing) {
        window.clearTimeout(existing);
      }
      presidentSignHighlightTimeoutsRef.current[trackingId] = window.setTimeout(() => {
        clearPresidentSignHighlight(trackingId);
        delete presidentSignHighlightTimeoutsRef.current[trackingId];
      }, 15000);
    },
    [clearPresidentSignHighlight],
  );

  const applyPresidentSignHighlights = useCallback(
    (entries: Array<{ id: number; outcome: 'success' | 'error' }>) => {
      if (entries.length === 0) {
        return;
      }

      setHighlightedPresidentSignIds((previous) => {
        const next = { ...previous };
        entries.forEach(({ id, outcome }) => {
          next[id] = outcome;
        });
        return next;
      });
      entries.forEach(({ id }) => schedulePresidentSignHighlightClear(id));
    },
    [schedulePresidentSignHighlightClear],
  );

  const unregisterPresidentSignWatch = useCallback((trackingId: number) => {
    watchedPresidentSignsRef.current.delete(trackingId);
    setPendingPresidentQueueUntil((previous) => {
      if (!(trackingId in previous)) {
        return previous;
      }
      const next = { ...previous };
      delete next[trackingId];
      return next;
    });
  }, []);

  const notifyPresidentSignCompletions = useCallback(
    (
      completions: Array<
        Pick<ConvenioEmailTracking, 'id' | 'nombre_afiliado' | 'documento'> & {
          reviewReady?: boolean;
        }
      >,
    ) => {
      if (completions.length === 0) {
        return;
      }

      if (completions.length === 1) {
        const tracking = completions[0];
        toast.success(
          tracking.reviewReady ? 'Listo para revisión' : 'Firma presidencial completada',
          {
            description: tracking.reviewReady
              ? `Revise el convenio completo de ${tracking.nombre_afiliado} (${tracking.documento}) antes de completarlo.`
              : `El convenio de ${tracking.nombre_afiliado} (${tracking.documento}) ya está listo para descargar.`,
            duration: 10000,
          },
        );
      } else {
        const reviewCount = completions.filter((tracking) => tracking.reviewReady).length;
        toast.success(
          reviewCount > 0
            ? `${completions.length} convenios listos (${reviewCount} para revisión)`
            : `${completions.length} convenios completados`,
          {
            description: completions
              .map((tracking) => `${tracking.nombre_afiliado} (${tracking.documento})`)
              .join(' · '),
            duration: 12000,
          },
        );
      }

      applyPresidentSignHighlights(
        completions.map((tracking) => ({ id: tracking.id, outcome: 'success' as const })),
      );
      completions.forEach((tracking) => unregisterPresidentSignWatch(tracking.id));
    },
    [applyPresidentSignHighlights, unregisterPresidentSignWatch],
  );

  const notifyPresidentSignErrors = useCallback(
    (
      errors: Array<
        Pick<
          ConvenioEmailTracking,
          'id' | 'nombre_afiliado' | 'documento' | 'president_sign_last_error'
        >
      >,
    ) => {
      if (errors.length === 0) {
        return;
      }

      errors.forEach((tracking) => {
        toast.error('Error en firma presidencial', {
          description: `${tracking.nombre_afiliado} (${tracking.documento}): ${
            tracking.president_sign_last_error ?? 'No se pudo aplicar la firma del presidente.'
          }`,
          duration: 10000,
        });
      });

      applyPresidentSignHighlights(
        errors.map((tracking) => ({ id: tracking.id, outcome: 'error' as const })),
      );
      errors.forEach((tracking) => unregisterPresidentSignWatch(tracking.id));
    },
    [applyPresidentSignHighlights, unregisterPresidentSignWatch],
  );

  const processPresidentSignWatchUpdates = useCallback(
    (
      trackings: Array<
        Pick<
          ConvenioEmailTracking,
          'id' | 'nombre_afiliado' | 'documento' | 'signing_estado' | 'president_sign_last_error'
        >
      >,
    ) => {
      const watched = watchedPresidentSignsRef.current;
      if (watched.size === 0) {
        return;
      }

      const completions: Array<
        Pick<ConvenioEmailTracking, 'id' | 'nombre_afiliado' | 'documento'> & {
          reviewReady?: boolean;
        }
      > = [];
      const errors: Array<
        Pick<
          ConvenioEmailTracking,
          'id' | 'nombre_afiliado' | 'documento' | 'president_sign_last_error'
        >
      > = [];

      trackings.forEach((tracking) => {
        const watch = watched.get(tracking.id);
        if (!watch) {
          return;
        }

        const previousEstado = watch.lastKnownEstado;
        const currentEstado = tracking.signing_estado;
        watch.lastKnownEstado = currentEstado;

        if (currentEstado === 'completado' && previousEstado !== 'completado') {
          completions.push({ ...tracking, reviewReady: false });
        } else if (
          currentEstado === 'pendiente_revision' &&
          previousEstado !== 'pendiente_revision'
        ) {
          completions.push({ ...tracking, reviewReady: true });
        } else if (
          currentEstado === 'error_firma_presidente' &&
          previousEstado !== 'error_firma_presidente'
        ) {
          errors.push(tracking);
        }
      });

      notifyPresidentSignCompletions(completions);
      notifyPresidentSignErrors(errors);

      const firstUpdatedId = (completions[0] ?? errors[0])?.id;
      if (firstUpdatedId) {
        window.requestAnimationFrame(() => {
          document
            .querySelector(`[data-president-sign-tracking-id="${firstUpdatedId}"]`)
            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      }
    },
    [notifyPresidentSignCompletions, notifyPresidentSignErrors],
  );

  const registerPresidentSignWatch = useCallback(
    (
      trackings: Array<
        Pick<ConvenioEmailTracking, 'id' | 'nombre_afiliado' | 'documento' | 'signing_estado'>
      >,
      durationMs = 45000,
    ) => {
      if (trackings.length === 0) {
        return;
      }

      const until = Date.now() + durationMs;
      setPendingPresidentQueueUntil((previous) => {
        const next = { ...previous };
        trackings.forEach((tracking) => {
          next[tracking.id] = until;
          watchedPresidentSignsRef.current.set(tracking.id, {
            id: tracking.id,
            nombre_afiliado: tracking.nombre_afiliado,
            documento: tracking.documento,
            lastKnownEstado: tracking.signing_estado ?? 'firmado_afiliado',
          });
        });
        return next;
      });
      setForcePresidentPollingUntil(until);
    },
    [],
  );

  const presidentSignHighlightClassName = useCallback(
    (trackingId: number) => {
      const highlight = highlightedPresidentSignIds[trackingId];
      if (highlight === 'success') {
        return 'bg-emerald-50/90 ring-2 ring-inset ring-emerald-400/70 transition-colors duration-500 dark:bg-emerald-950/40 dark:ring-emerald-600/50';
      }
      if (highlight === 'error') {
        return 'bg-red-50/90 ring-2 ring-inset ring-red-400/70 transition-colors duration-500 dark:bg-red-950/40 dark:ring-red-600/50';
      }
      return undefined;
    },
    [highlightedPresidentSignIds],
  );

  const shouldForcePresidentPolling =
    forcePresidentPollingUntil !== null && Date.now() < forcePresidentPollingUntil;

  const historyQueryFilters = useMemo(
    () => ({
      ...historyFilters,
      periodo: periodoFilter === CONVENIO_PERIODO_TODOS ? undefined : periodoFilter,
    }),
    [historyFilters, periodoFilter],
  );

  const statsQueryFilters = useMemo(
    () => ({
      ...statsFilters,
      periodo: periodoFilter === CONVENIO_PERIODO_TODOS ? undefined : periodoFilter,
    }),
    [statsFilters, periodoFilter],
  );

  // Query para historial (Manual) — con polling automático cuando hay firmas en curso
  const { data: historyData, isLoading: isLoadingHistory, refetch: refetchHistory } = useQuery({
    queryKey: ['convenios-manual-history', historyQueryFilters],
    queryFn: () => getEmailHistoryManual(historyQueryFilters),
    enabled: activeTab === 'history' && can('document_signing.view'),
    staleTime: 0,
    refetchOnMount: 'always',
    structuralSharing: false,
    refetchInterval: (query) => {
      const rows = query.state.data?.data.data ?? [];
      const presidentSigning = rows.some((t) => t.signing_estado === 'firmando_presidente');
      const waitingAffiliate = rows.some((t) => t.signing_estado === 'pendiente_firma');
      if (presidentSigning || shouldForcePresidentPolling || showPresidentBatchBar) {
        return 8000;
      }
      if (waitingAffiliate) {
        return 15000;
      }
      return false;
    },
  });

  useEffect(() => {
    const rows = historyData?.data.data ?? [];
    processPresidentSignWatchUpdates(rows);
  }, [historyData, processPresidentSignWatchUpdates]);

  useEffect(() => {
    if (watchedPresidentSignsRef.current.size === 0) {
      return;
    }

    const pollOffPageWatches = async () => {
      const watched = watchedPresidentSignsRef.current;
      if (watched.size === 0) {
        return;
      }

      const visibleIds = new Set((historyData?.data.data ?? []).map((row) => row.id));
      const offPageIds = Array.from(watched.keys()).filter((trackingId) => !visibleIds.has(trackingId));
      if (offPageIds.length === 0) {
        return;
      }

      const updates: ConvenioEmailTracking[] = [];
      await Promise.all(
        offPageIds.map(async (trackingId) => {
          try {
            const detail = await getTrackingDetail(trackingId);
            updates.push(detail.data.tracking);
          } catch {
            // Ignorar fallos puntuales de consulta individual.
          }
        }),
      );

      if (updates.length === 0) {
        return;
      }

      processPresidentSignWatchUpdates(updates);
      if (
        updates.some(
          (tracking) =>
            tracking.signing_estado === 'completado' ||
            tracking.signing_estado === 'error_firma_presidente',
        )
      ) {
        void refetchHistory();
      }
    };

    void pollOffPageWatches();

    if (!shouldForcePresidentPolling) {
      return;
    }

    const intervalId = window.setInterval(() => {
      void pollOffPageWatches();
    }, 8000);

    return () => window.clearInterval(intervalId);
  }, [historyData, shouldForcePresidentPolling, processPresidentSignWatchUpdates, refetchHistory]);

  useEffect(
    () => () => {
      Object.values(presidentSignHighlightTimeoutsRef.current).forEach((timeoutId) => {
        window.clearTimeout(timeoutId);
      });
    },
    [],
  );

  // Query para estadísticas (Manual)
  const { data: statsData, isLoading: isLoadingStats, refetch: refetchStats } = useQuery({
    queryKey: ['convenios-manual-statistics', statsQueryFilters],
    queryFn: () => getStatisticsManual(statsQueryFilters),
    enabled: activeTab === 'statistics' && can('document_signing.view'),
  });

  const { data: failedEmailDaysData } = useQuery({
    queryKey: ['convenios-manual-failed-email-days'],
    queryFn: getFailedEmailDays,
    enabled: activeTab === 'history' && can('document_signing.manage'),
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const failedEmailDays = failedEmailDaysData?.data.days ?? [];
  const failedEmailTotal = failedEmailDaysData?.data.total ?? 0;
  const hasFailedEmails = failedEmailTotal > 0;
  const selectedRetryFailedCount = failedEmailDays
    .filter((day) => selectedRetryDates.includes(day.fecha))
    .reduce((sum, day) => sum + day.total, 0);

  // Feature flag: la firma digital se oculta cuando el backend la tiene deshabilitada.
  // Se obtiene desde la primera respuesta disponible (historial o estadísticas).
  const digitalSigningEnabled: boolean =
    historyData?.digital_signing_enabled ??
    statsData?.data?.digital_signing_enabled ??
    true;

  const autoSignEnabled: boolean =
    historyData?.auto_sign_enabled ??
    statsData?.data?.auto_sign_enabled ??
    false;

  const presidentSignBulkEnabled: boolean =
    historyData?.president_sign_bulk_enabled ??
    historyData?.ui?.president_sign_bulk_enabled ??
    statsData?.data?.president_sign_bulk_enabled ??
    false;

  const presidentSignRequireReview: boolean =
    historyData?.president_sign_require_review ??
    historyData?.ui?.president_sign_require_review ??
    statsData?.data?.president_sign_require_review ??
    true;

  useEffect(() => {
    if (activeTab !== 'history' || !presidentSignBulkEnabled || !can('document_signing.manage')) {
      return;
    }

    void fetchActivePresidentSignBatch().then((result) => {
      const batch = result.batch;
      if (!batch) {
        return;
      }

      const needsBar =
        batch.status === 'processing' ||
        batch.signing > 0 ||
        (presidentSignRequireReview && batch.ready_for_review > 0);

      if (needsBar && !isPresidentSignBatchDismissed(batch.id)) {
        setActivePresidentBatchId(batch.id);
        setShowPresidentBatchBar(true);
      }
    });
  }, [activeTab, presidentSignBulkEnabled, presidentSignRequireReview, can]);

  // Si no se obtiene la configuración, no se envía is_test y el backend aplica el modo global
  // (TEST cuando está habilitado), así que el fallback nunca termina en un envío real al afiliado.
  const { data: deliveryConfigData } = useQuery({
    queryKey: ['convenios-manual-delivery-config'],
    queryFn: getConvenioDeliveryConfig,
    enabled: can('document_signing.view'),
    staleTime: 60_000,
    retry: false,
  });

  const deliveryMode: ConvenioDeliveryMode =
    deliveryConfigData?.delivery_mode ??
    historyData?.delivery_mode ??
    statsData?.delivery_mode ??
    'production';

  const availablePeriodos = useMemo(() => {
    const fromApi = historyData?.filter_options?.periodos?.length
      ? historyData.filter_options.periodos
      : statsData?.filter_options?.periodos ?? [];
    const base = fromApi.length > 0 ? [...fromApi] : fallbackConvenioPeriodos();

    if (periodoFilter !== CONVENIO_PERIODO_TODOS && !base.includes(periodoFilter)) {
      base.push(periodoFilter);
    }

    return [...new Set(base)].sort((a, b) => b.localeCompare(a));
  }, [historyData?.filter_options?.periodos, statsData?.filter_options?.periodos, periodoFilter]);

  const handlePeriodoChange = (next: string) => {
    setPeriodoFilter(next);
    setHistoryFilters((previous) => ({ ...previous, page: 1 }));
  };

  const isTestDeliveryMode = deliveryMode !== 'production';

  const presidentSignButtonClassName =
    'bg-accent text-accent-foreground shadow-sm hover:bg-accent/90 focus-visible:ring-accent';

  const shouldShowEmailResend = (tracking: ConvenioEmailTracking): boolean => {
    if (!digitalSigningEnabled) {
      return true;
    }

    const estado = tracking.signing_estado;
    if (!estado) {
      return true;
    }

    if (
      estado === 'firmado_afiliado' ||
      estado === 'firmando_presidente' ||
      estado === 'error_firma_presidente' ||
      estado === 'completado'
    ) {
      return false;
    }

    return true;
  };

  const canResendTracking = (tracking: ConvenioEmailTracking): boolean =>
    shouldShowEmailResend(tracking) && (tracking.available_actions?.resend ?? true);

  // Estado para controlar apertura asíncrona del PDF generado
  const [isDownloadingConvenio, setIsDownloadingConvenio] = useState(false);
  const pendingConvenioPreviewWindowRef = useRef<Window | null>(null);
  const pendingGeneratedConvenioRef = useRef<{ numero_documento: string; download: boolean } | null>(null);

  const closePendingConvenioPreviewWindow = () => {
    pendingConvenioPreviewWindowRef.current?.close();
    pendingConvenioPreviewWindowRef.current = null;
  };

  // Mutación para crear convenio
  const createConvenioMutation = useMutation({
    mutationFn: (data: GenerateAndSendConvenioRequest) => generateAndSendConvenio(data),
    onSuccess: (response: GenerateAndSendConvenioResponse) => {
      toast.success('Convenio generado exitosamente', {
        description: response.message || 'La generación del convenio ha sido encolada correctamente.',
        duration: 5000,
      });
      
      // Mostrar warnings si existen
      if (response.warnings && response.warnings.length > 0) {
        response.warnings.forEach((warning) => {
          toast.warning('Advertencia', {
            description: warning,
            duration: 8000,
          });
        });
      }
      
      const responseTestMode =
        typeof response.data?.is_test === 'boolean'
          ? response.data.is_test
          : (response.delivery_mode != null && response.delivery_mode !== 'production') || isTestDeliveryMode;

      if (response.data?.email && responseTestMode) {
        toast.info('Modo TEST', {
          description: 'El correo se enviará a tu usuario (con enlace de firma o PDF) y el registro quedará marcado como TEST en el historial.',
          duration: 5000,
        });
      } else if (response.data?.email) {
        toast.info('Correo encolado', {
          description: `El correo se enviará a ${(response.data.email as { email?: string }).email ?? 'el afiliado'}.`,
          duration: 5000,
        });
      }

      if (response.next_step === 'email-history' || responseTestMode) {
        setTimeout(() => {
          setActiveTab('history');
          void refetchHistory();
        }, 800);
      }

      // Si el usuario activó abrir el PDF, esperar a que esté listo y mostrarlo en la pestaña ya abierta
      if (pendingGeneratedConvenioRef.current?.download && pendingGeneratedConvenioRef.current.numero_documento) {
        const numeroDocumento = pendingGeneratedConvenioRef.current.numero_documento;
        const previewToken =
          typeof response.data?.preview_token === 'string' ? response.data.preview_token : undefined;
        setIsDownloadingConvenio(true);

        const pollDownload = async (attempt: number = 1) => {
          try {
            const result: DownloadGeneratedConvenioResult = await downloadGeneratedConvenio(numeroDocumento, previewToken);

            if (result.status === 200 && result.blob) {
              const filename = `Convenio_${numeroDocumento}.pdf`;
              const previewWindow = pendingConvenioPreviewWindowRef.current;
              const opened = openPdfBlobInNewTab(result.blob, filename, previewWindow);
              pendingConvenioPreviewWindowRef.current = null;

              if (opened) {
                toast.success('Convenio abierto', {
                  description: 'El convenio se abrió en una pestaña nueva.',
                });
              } else {
                toast.error('No se pudo abrir el convenio', {
                  description: 'El navegador bloqueó la pestaña nueva. Permite ventanas emergentes o ábrelo desde el historial.',
                });
              }
              setIsDownloadingConvenio(false);
              return;
            }

            // Si es 404 y está en proceso, continuar polling
            if (result.status === 404 && result.processing === true) {
              // Máximo 20 intentos = ~1 minuto (cada 3 segundos)
              if (attempt >= 20) {
                closePendingConvenioPreviewWindow();
                toast.error('Tiempo de espera agotado', {
                  description: 'El convenio está tardando más de lo esperado. Por favor, intente nuevamente más tarde desde el historial.',
                  duration: 8000,
                });
                setIsDownloadingConvenio(false);
                return;
              }

              // Mostrar mensaje informativo cada 5 intentos (cada 15 segundos)
              if (attempt % 5 === 1 && attempt > 1) {
                toast.info('Generando convenio...', {
                  description: `El convenio está en proceso. Intentando abrir... (${attempt}/20)`,
                  duration: 3000,
                });
              }

              // Esperar 3 segundos antes del siguiente intento
              setTimeout(() => pollDownload(attempt + 1), 3000);
              return;
            }

            // Si es 404 pero no está en proceso, o cualquier otro error
            closePendingConvenioPreviewWindow();
            const errorMessage = result.message || `El servidor respondió con estado ${result.status}`;
            toast.error('Error al abrir el convenio', {
              description: errorMessage,
              duration: 8000,
            });
            setIsDownloadingConvenio(false);
          } catch (error: any) {
            closePendingConvenioPreviewWindow();
            toast.error('Error al abrir el convenio', {
              description: error?.message || 'Ocurrió un error al intentar abrir el convenio generado.',
              duration: 8000,
            });
            setIsDownloadingConvenio(false);
          }
        };

        // Iniciar polling
        pollDownload();
      }
      
      // Resetear formulario con valores por defecto explícitos
      createConvenioForm.reset({
        numero_documento: '',
        apellidos: '',
        nombres: '',
        fecha_nacimiento: '',
        lugar_nacimiento: '',
        proceso: '',
        ciudad: '',
        sede: '',
        fecha_inicio: '',
        fecha_finalizacion: '',
        direccion: '',
        celular: '',
        send_email: true,
        email: '',
        download: true,
        tipo_compensacion: undefined,
      });
      
      // Cambiar a historial para ver el nuevo convenio
      setTimeout(() => {
        setActiveTab('history');
        refetchHistory();
      }, 2000);
    },
    onError: (error: any) => {
      closePendingConvenioPreviewWindow();
      if (error.isValidationError && error.errors) {
        // Mostrar errores de validación
        Object.entries(error.errors).forEach(([field, messages]) => {
          const fieldMessages = Array.isArray(messages) ? messages : [messages];
          fieldMessages.forEach((message: string) => {
            toast.error(`Error en ${field}`, {
              description: message,
            });
          });
        });
      } else {
        toast.error('Error al generar el convenio', {
          description: error.message || 'Ocurrió un error al generar el convenio.',
        });
      }
    },
  });

  const handleDownloadConvenioFinal = (tracking: ConvenioEmailTracking) => {
    const previewWindow = openBlankConvenioPreviewTab();
    void (async () => {
      try {
        await downloadConvenioFinalPdf(tracking, previewWindow);
        toast.success('Convenio abierto en una pestaña nueva');
      } catch (error: unknown) {
        previewWindow?.close();
        const message =
          typeof error === 'object' && error !== null && 'message' in error && typeof (error as { message?: string }).message === 'string'
            ? (error as { message: string }).message
            : 'No se pudo abrir el convenio firmado';
        toast.error(message);
      }
    })();
  };

  const canDownloadOriginalConvenio = (tracking: ConvenioEmailTracking): boolean =>
    tracking.signing_estado !== 'firmado_afiliado' && tracking.signing_estado !== 'completado';

  const handleDownloadConvenioOriginal = (tracking: ConvenioEmailTracking) => {
    const previewWindow = openBlankConvenioPreviewTab();
    void (async () => {
      try {
        await downloadConvenioOriginalPdf(tracking, previewWindow);
        toast.success('Convenio original abierto en una pestaña nueva');
      } catch (error: unknown) {
        previewWindow?.close();
        const message =
          typeof error === 'object' && error !== null && 'message' in error && typeof (error as { message?: string }).message === 'string'
            ? (error as { message: string }).message
            : 'No se pudo abrir el PDF original';
        toast.error(message);
      }
    })();
  };
  
  // Handler para crear convenio: con modo TEST habilitado y envío de correo, primero se pide
  // confirmar si es de prueba o real.
  const handleCreateConvenio = (data: CreateConvenioFormValues) => {
    if (isTestDeliveryMode && data.send_email) {
      setPendingDeliveryChoice({ kind: 'create', data });
      return;
    }

    submitCreateConvenio(data);
  };

  const submitCreateConvenio = (data: CreateConvenioFormValues, isTest?: boolean) => {
    const toUpperTrim = (value: string) => value ? value.trim().toUpperCase() : value;

    // Guardar última configuración para saber si debemos abrir el PDF automáticamente
    const shouldOpenGeneratedPdf = data.download ?? true;
    const pendingGeneratedConvenio = {
      numero_documento: data.numero_documento,
      download: shouldOpenGeneratedPdf,
    };
    pendingGeneratedConvenioRef.current = pendingGeneratedConvenio;
    pendingConvenioPreviewWindowRef.current = shouldOpenGeneratedPdf
      ? openBlankConvenioPreviewTab('Generando convenio…')
      : null;

    // Preparar datos para el API
    const requestData: GenerateAndSendConvenioRequest = {
      numero_documento: data.numero_documento,
      apellidos: toUpperTrim(data.apellidos),
      nombres: toUpperTrim(data.nombres),
      fecha_nacimiento: data.fecha_nacimiento,
      lugar_nacimiento: toUpperTrim(data.lugar_nacimiento),
    };
    
    // Agregar campos opcionales solo si tienen valor
    if (data.proceso) requestData.proceso = toUpperTrim(data.proceso);
    if (data.ciudad) requestData.ciudad = data.ciudad;
    if (data.sede) requestData.sede = toUpperTrim(data.sede);
    if (data.fecha_inicio) requestData.fecha_inicio = data.fecha_inicio;
    if (data.fecha_finalizacion) requestData.fecha_finalizacion = data.fecha_finalizacion;
    if (data.direccion) requestData.direccion = data.direccion;
    if (data.celular) requestData.celular = data.celular;
    
    // Compensación: solo agregar según el tipo seleccionado
    if (data.tipo_compensacion === 'redactada' && data.compensacion_basica_redactada) {
      requestData.compensacion_basica_redactada = data.compensacion_basica_redactada;
    } else if (data.tipo_compensacion === 'valores') {
      // Solo agregar valores si el tipo es 'valores'
      if (data.basico !== undefined) requestData.basico = data.basico;
      if (data.auxilios !== undefined) requestData.auxilios = data.auxilios;
      if (data.auxilio_especial !== undefined) requestData.auxilio_especial = data.auxilio_especial;
      if (data.manutencion !== undefined) requestData.manutencion = data.manutencion;
      if (data.provisiones !== undefined) requestData.provisiones = data.provisiones;
      if (data.horas !== undefined) requestData.horas = data.horas;
      if (data.valor_hora_diurna !== undefined) requestData.valor_hora_diurna = data.valor_hora_diurna;
      if (data.valor_hora_nocturna !== undefined) requestData.valor_hora_nocturna = data.valor_hora_nocturna;
      if (data.valor_hora_diurna_festiva !== undefined) requestData.valor_hora_diurna_festiva = data.valor_hora_diurna_festiva;
      if (data.valor_hora_nocturna_festiva !== undefined) requestData.valor_hora_nocturna_festiva = data.valor_hora_nocturna_festiva;
      if (data.auxilio_de_transporte !== undefined) requestData.auxilio_de_transporte = data.auxilio_de_transporte;
      if (data.auxilio_de_manutencion !== undefined) requestData.auxilio_de_manutencion = data.auxilio_de_manutencion;
      if (data.auxilio_de_encierro !== undefined) requestData.auxilio_de_encierro = data.auxilio_de_encierro;
      if (data.auxilio_de_rodamiento !== undefined) requestData.auxilio_de_rodamiento = data.auxilio_de_rodamiento;
      if (data.valor_auxilio_diurno !== undefined) requestData.valor_auxilio_diurno = data.valor_auxilio_diurno;
      if (data.valor_auxilio_recargo_nocturno !== undefined) requestData.valor_auxilio_recargo_nocturno = data.valor_auxilio_recargo_nocturno;
      if (data.valor_auxilio_recargo_festivo !== undefined) requestData.valor_auxilio_recargo_festivo = data.valor_auxilio_recargo_festivo;
      if (data.valor_auxilio_recargo_festivo_nocturno !== undefined) requestData.valor_auxilio_recargo_festivo_nocturno = data.valor_auxilio_recargo_festivo_nocturno;
    }
    
    // Techo (TEMPORALMENTE COMENTADO)
    // if (data.tiene_techo) {
    //   requestData.tiene_techo = true;
    // }
    
    // Opciones de procesamiento
    if (data.send_email !== undefined) requestData.send_email = data.send_email;
    if (data.email) requestData.email = data.email;
    // Siempre usamos flujo asíncrono desde el frontend (download=false)
    requestData.download = false;
    if (isTest !== undefined) requestData.is_test = isTest;
    
    createConvenioMutation.mutate(requestData);
  };

  // Función para descargar plantilla Excel
  const handleDownloadTemplate = async () => {
    setIsDownloadingTemplate(true);
    try {
      const blob = await exportTemplate();
      
      // Generar nombre de archivo con fecha actual (YYYY-MM-DD)
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, '0');
      const day = String(today.getDate()).padStart(2, '0');
      const dateString = `${year}-${month}-${day}`;
      const fileName = `Plantilla_Convenios_Masivos_${dateString}.xlsx`;
      
      // Crear URL temporal y descargar
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      toast.success('Plantilla descargada', {
        description: 'El archivo Excel se ha descargado correctamente.',
        duration: 3000,
      });
    } catch (error: any) {
      toast.error('Error al descargar la plantilla', {
        description: error.message || 'Ocurrió un error al descargar la plantilla.',
      });
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  // Función para manejar cambio de archivo
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (bulkImportMode === 'excel') {
      const allowedExtensions = ['.xlsx', '.xls'];
      const fileExtension = `.${file.name.split('.').pop()?.toLowerCase() ?? ''}`;
      if (!allowedExtensions.includes(fileExtension)) {
        toast.error('Archivo inválido', {
          description: 'El archivo debe ser un Excel (.xlsx o .xls).',
        });
        setSelectedFile(null);
        return;
      }

      const maxSizeBytes = 10 * 1024 * 1024;
      if (file.size > maxSizeBytes) {
        toast.error('Archivo muy grande', {
          description: 'El archivo no puede ser mayor a 10MB.',
        });
        setSelectedFile(null);
        return;
      }
    } else {
      const fileExtension = `.${file.name.split('.').pop()?.toLowerCase() ?? ''}`;
      if (fileExtension !== '.zip') {
        toast.error('Archivo inválido', {
          description: 'El archivo debe ser un ZIP (.zip).',
        });
        setSelectedFile(null);
        return;
      }

      const maxSizeBytes = 50 * 1024 * 1024;
      if (file.size > maxSizeBytes) {
        toast.error('Archivo muy grande', {
          description: 'El archivo no puede ser mayor a 50MB.',
        });
        setSelectedFile(null);
        return;
      }
    }

    setSelectedFile(file);
    setImportResult(null);
    setImportZipResult(null);
  };

  // Mutación para importar convenios masivamente
  const importBulkMutation = useMutation({
    mutationFn: (data: { file: File; send_email: boolean; is_test?: boolean } & ConvenioImportConfirmation) =>
      importBulkConvenios(data.file, data.send_email, CONVENIO_DUPLICATE_IMPORT_CHECK_ENABLED ? {
        confirm_duplicates: data.confirm_duplicates,
        duplicate_actions: data.duplicate_actions,
        invalidation_reason: data.invalidation_reason,
      } : undefined, data.is_test),
    onSuccess: (response) => {
      setImportResult(response);
      setImportZipResult(null);
      setDuplicateImportOpen(false);
      setDuplicateConflicts([]);
      const { procesados, exitosos, errores } = response.data;

      if (exitosos === 0 && errores > 0) {
        toast.error('Importación con errores', {
          description: response.message || `${errores} fila(s) tuvieron errores. Revisa los detalles abajo.`,
          duration: 8000,
        });
      } else if (exitosos > 0 && errores > 0) {
        toast.warning('Importación parcial', {
          description: response.message || `Se encolaron ${exitosos} de ${procesados} filas. ${errores} fila(s) tuvieron errores.`,
          duration: 8000,
        });
      } else if (exitosos > 0) {
        toast.success('Importación procesada', {
          description: response.message || `Se procesaron ${procesados} filas. ${exitosos} convenios encolados exitosamente.`,
          duration: 8000,
        });
      } else {
        toast.info('Importación completada', {
          description: response.message || 'No se encontraron filas con datos para procesar.',
          duration: 8000,
        });
      }

      if (exitosos > 0) {
        setTimeout(() => {
          setActiveTab('history');
          void refetchHistory();
        }, 1000);
      }
      
      // Limpiar archivo seleccionado
      setSelectedFile(null);
      const fileInput = document.getElementById('bulk-import-file') as HTMLInputElement;
      if (fileInput) {
        fileInput.value = '';
      }
    },
    onError: (error: unknown) => {
      if (CONVENIO_DUPLICATE_IMPORT_CHECK_ENABLED && isConvenioDuplicateImportError(error)) {
        setDuplicateConflicts(error.duplicates);
        setDuplicateImportOpen(true);
        return;
      }

      const importError = error as {
        isValidationError?: boolean;
        missing_columns?: string[];
        errors?: Record<string, string[]>;
        message?: string;
      };

      if (importError.isValidationError) {
        if (importError.missing_columns && importError.missing_columns.length > 0) {
          toast.error('Columnas requeridas faltantes', {
            description: `Faltan las siguientes columnas: ${importError.missing_columns.join(', ')}. Descarga la plantilla para ver el formato correcto.`,
            duration: 10000,
          });
        } else if (importError.errors) {
          Object.entries(importError.errors).forEach(([field, messages]) => {
            const fieldMessages = Array.isArray(messages) ? messages : [messages];
            fieldMessages.forEach((message: string) => {
              toast.error(`Error en ${field}`, {
                description: message,
              });
            });
          });
        } else {
          toast.error('Error de validación', {
            description: importError.message || 'El archivo no cumple con los requisitos.',
          });
        }
      } else {
        toast.error('Error al importar convenios', {
          description: importError.message || 'Ocurrió un error al procesar el archivo.',
        });
      }
    },
  });

  const importZipMutation = useMutation({
    mutationFn: (data: { file: File; send_email: boolean; is_test?: boolean } & ConvenioImportConfirmation) =>
      importPdfZip(data.file, data.send_email, CONVENIO_DUPLICATE_IMPORT_CHECK_ENABLED ? {
        confirm_duplicates: data.confirm_duplicates,
        duplicate_actions: data.duplicate_actions,
        invalidation_reason: data.invalidation_reason,
      } : undefined, data.is_test),
    onSuccess: (response) => {
      setImportZipResult(response);
      setImportResult(null);
      setDuplicateImportOpen(false);
      setDuplicateConflicts([]);

      if (response.data.validos > 0 && response.data.rechazados > 0) {
        toast.warning('Importación parcial', {
          description: response.message,
          duration: 8000,
        });
      } else if (response.data.validos > 0) {
        toast.success('ZIP recibido', {
          description: response.message,
          duration: 8000,
        });
      } else {
        toast.error('No se importaron PDFs', {
          description: response.message,
          duration: 8000,
        });
      }

      if (response.data.validos > 0) {
        setTimeout(() => {
          setActiveTab('history');
          void refetchHistory();
        }, 1000);
      }

      setSelectedFile(null);
      const fileInput = document.getElementById('bulk-import-file') as HTMLInputElement;
      if (fileInput) {
        fileInput.value = '';
      }
    },
    onError: (error: unknown) => {
      if (CONVENIO_DUPLICATE_IMPORT_CHECK_ENABLED && isConvenioDuplicateImportError(error)) {
        setDuplicateConflicts(error.duplicates);
        setDuplicateImportOpen(true);
        return;
      }

      const importError = error as { isValidationError?: boolean; message?: string };
      if (importError.isValidationError) {
        toast.error('Error de validación', {
          description: importError.message || 'El ZIP no cumple con los requisitos.',
        });
      } else {
        toast.error('Error al importar ZIP', {
          description: importError.message || 'Ocurrió un error al procesar el archivo.',
        });
      }
    },
  });

  const handleConfirmDuplicateImport = (actions: ConvenioDuplicateAction[]) => {
    if (!CONVENIO_DUPLICATE_IMPORT_CHECK_ENABLED) {
      return;
    }

    if (!selectedFile) {
      toast.error('Archivo requerido', {
        description: 'Vuelva a seleccionar el archivo para continuar la importación.',
      });
      return;
    }

    const payload = {
      file: selectedFile,
      send_email: bulkSendEmail,
      is_test: lastImportIsTestRef.current,
      confirm_duplicates: true,
      duplicate_actions: actions,
    };

    if (bulkImportMode === 'excel') {
      importBulkMutation.mutate(payload);
      return;
    }

    importZipMutation.mutate(payload);
  };

  const invalidateMutation = useMutation({
    mutationFn: ({ trackingId, reason }: { trackingId: number; reason: string }) =>
      invalidateConvenio(trackingId, reason),
    onSuccess: (_data, variables) => {
      toast.success('Convenio invalidado', {
        description: 'El afiliado ya no puede firmar este registro.',
      });
      setInvalidateDialogOpen(false);
      setTrackingToInvalidate(null);

      queryClient.setQueryData<EmailHistoryResponse>(
        ['convenios-manual-history', historyQueryFilters],
        (old) => {
          if (!old?.data?.data) {
            return old;
          }

          return {
            ...old,
            data: {
              ...old.data,
              data: old.data.data.map((tracking) =>
                tracking.id === variables.trackingId
                  ? {
                      ...tracking,
                      signing_estado: 'rechazado',
                      rechazado_at: new Date().toISOString(),
                      available_actions: {
                        ...tracking.available_actions,
                        resend: false,
                        mark_invalid: false,
                        president_sign: false,
                        complete_review: false,
                        mark_review_error: false,
                      },
                    }
                  : tracking,
              ),
            },
          };
        },
      );

      window.setTimeout(() => {
        void refetchHistory();
      }, 1500);
    },
    onError: (error: unknown) => {
      const message = error && typeof error === 'object' && 'message' in error
        ? String((error as { message?: string }).message)
        : 'No se pudo invalidar el convenio.';
      toast.error('No se pudo invalidar', { description: message });
    },
  });

  const canInvalidateTracking = (tracking: ConvenioEmailTracking): boolean =>
    can('document_signing.manage') && (tracking.available_actions?.mark_invalid ?? false);

  const canRequestAffiliateResignTracking = (tracking: ConvenioEmailTracking): boolean =>
    can('document_signing.manage') && (tracking.available_actions?.request_affiliate_resign ?? false);

  const affiliateResignMutation = useMutation({
    mutationFn: (trackingId: number) => requestAffiliateResign(trackingId),
    onSuccess: () => {
      toast.success('Nueva firma solicitada', {
        description: 'Se reenvió el convenio original al afiliado para que lo firme nuevamente.',
      });
      setAffiliateResignDialogOpen(false);
      setTrackingToAffiliateResign(null);
      void refetchHistory();
    },
    onError: (error: unknown) => {
      const message =
        error && typeof error === 'object' && 'message' in error
          ? String((error as { message?: string }).message)
          : 'No se pudo solicitar la nueva firma del afiliado.';
      toast.error('No se pudo solicitar la nueva firma', { description: message });
    },
  });

  // Función para importar convenios. Con modo TEST habilitado se pide confirmar si es prueba o real
  // cuando la importación envía correos o crea registros (el ZIP siempre crea registros).
  const handleImportBulk = () => {
    if (!selectedFile) {
      toast.error('Archivo requerido', {
        description: bulkImportMode === 'excel'
          ? 'Por favor, selecciona un archivo Excel para importar.'
          : 'Por favor, selecciona un archivo ZIP con PDFs para importar.',
      });
      return;
    }

    if (isTestDeliveryMode && (bulkSendEmail || bulkImportMode === 'zip')) {
      setPendingDeliveryChoice({ kind: 'import' });
      return;
    }

    submitImportBulk();
  };

  const submitImportBulk = (isTest?: boolean) => {
    if (!selectedFile) {
      return;
    }

    lastImportIsTestRef.current = isTest;

    if (bulkImportMode === 'excel') {
      importBulkMutation.mutate({
        file: selectedFile,
        send_email: bulkSendEmail,
        is_test: isTest,
      });
      return;
    }

    importZipMutation.mutate({
      file: selectedFile,
      send_email: bulkSendEmail,
      is_test: isTest,
    });
  };

  const handleBulkResend = () => {
    if (resendEligibleSelectedIds.length === 0) {
      return;
    }

    // En modo TEST los reenvíos respetan el tipo de cada registro: si hay reales, confirmar que
    // esos sí llegarán a los afiliados.
    if (isTestDeliveryMode && resendSelectedRealCount > 0) {
      setPendingDeliveryChoice({ kind: 'bulk_resend' });
      return;
    }

    void submitBulkResend();
  };

  const submitBulkResend = async () => {
    if (resendEligibleSelectedIds.length === 0) {
      return;
    }

    setIsBulkResending(true);
    try {
      const response = await resendEmailsManual({
        tracking_ids: resendEligibleSelectedIds,
      });

      if (response.data.success_count > 0) {
        toast.success(
          resendEligibleSelectedIds.length > 1 ? 'Reenvíos encolados' : 'Reenvío encolado',
          {
            description:
              response.message ??
              'Los registros TEST llegan a tu usuario y los reales a los afiliados. Consulte el historial para ver el estado.',
          },
        );
        setSelectedTrackingIds(new Set());
        void refetchHistory();
      } else if (response.data.failed_count > 0) {
        toast.error('No se pudieron reenviar algunos registros', {
          description: response.data.results.failed[0]?.error ?? 'Revise el historial.',
        });
      }
    } catch (error: unknown) {
      const message =
        typeof error === 'object' && error !== null && 'message' in error && typeof (error as { message?: string }).message === 'string'
          ? (error as { message: string }).message
          : 'Ocurrió un error al reenviar los convenios seleccionados.';
      toast.error('Error al reenviar', { description: message });
    } finally {
      setIsBulkResending(false);
    }
  };

  const openRetryFailedDialog = () => {
    const today = format(new Date(), 'yyyy-MM-dd');
    const hasToday = failedEmailDays.some((day) => day.fecha === today);
    setSelectedRetryDates(hasToday ? [today] : failedEmailDays[0] ? [failedEmailDays[0].fecha] : []);
    setRetryFailedDialogOpen(true);
  };

  const toggleRetryDate = (fecha: string) => {
    setSelectedRetryDates((current) =>
      current.includes(fecha) ? current.filter((value) => value !== fecha) : [...current, fecha],
    );
  };

  const handleRetryFailedEmails = async () => {
    if (selectedRetryDates.length === 0) {
      toast.info('Seleccione al menos un día', {
        description: 'Elija uno o más días con envíos fallidos para reintentar.',
      });
      return;
    }

    setIsRetryingFailed(true);
    try {
      const response = await retryFailedEmails({
        fechas: selectedRetryDates,
      });

      setRetryFailedDialogOpen(false);

      if (response.data.success_count > 0) {
        toast.success('Reintentos encolados', {
          description:
            response.message ??
            `Se encolaron ${response.data.success_count} convenios fallidos.`,
        });
        setSelectedTrackingIds(new Set());
        void refetchHistory();
        void queryClient.invalidateQueries({ queryKey: ['convenios-manual-failed-email-days'] });
        return;
      }

      if (response.data.failed_count > 0) {
        toast.error('No se pudieron reintentar algunos registros', {
          description: response.data.results.failed[0]?.error ?? 'Revise el historial.',
        });
        void queryClient.invalidateQueries({ queryKey: ['convenios-manual-failed-email-days'] });
        return;
      }

      toast.info('Sin convenios para reintentar', {
        description: response.message ?? 'No hay convenios fallidos en los días seleccionados.',
      });
      void queryClient.invalidateQueries({ queryKey: ['convenios-manual-failed-email-days'] });
    } catch (error: unknown) {
      const message =
        typeof error === 'object' && error !== null && 'message' in error && typeof (error as { message?: string }).message === 'string'
          ? (error as { message: string }).message
          : 'Ocurrió un error al reintentar los convenios fallidos.';
      toast.error('Error al reintentar', { description: message });
    } finally {
      setIsRetryingFailed(false);
    }
  };

  const handleOpenTrackingDetail = async (tracking: ConvenioEmailTracking): Promise<void> => {
    setTrackingDetailOpen(true);
    setTrackingDetail(null);
    setIsLoadingTrackingDetail(true);

    try {
      const response = await getTrackingDetail(tracking.id);
      setTrackingDetail(response.data);
    } catch (error: unknown) {
      const message =
        typeof error === 'object' && error !== null && 'message' in error && typeof (error as { message?: string }).message === 'string'
          ? (error as { message: string }).message
          : 'No se pudo cargar el detalle del convenio.';
      toast.error('Error al cargar detalle', { description: message });
      setTrackingDetailOpen(false);
    } finally {
      setIsLoadingTrackingDetail(false);
    }
  };

  const handleRefreshHistory = async (): Promise<void> => {
    setIsManualRefreshingHistory(true);
    try {
      await Promise.all([
        refetchHistory(),
        queryClient.refetchQueries({ queryKey: ['convenios-manual-failed-email-days'] }),
      ]);

      if (!trackingDetailOpen || !trackingDetail?.tracking.id) {
        return;
      }

      const response = await getTrackingDetail(trackingDetail.tracking.id);
      setTrackingDetail(response.data);
    } catch {
      // El listado ya se actualizó; el detalle se puede reabrir si falla este refresco.
    } finally {
      setIsManualRefreshingHistory(false);
    }
  };

  const handleRefreshStats = async (): Promise<void> => {
    setIsManualRefreshingStats(true);
    try {
      await refetchStats();
    } finally {
      setIsManualRefreshingStats(false);
    }
  };

  const isRefreshingHistory = isManualRefreshingHistory;
  const isRefreshingStats = isManualRefreshingStats;

  const handleOpenResendDialog = (tracking: ConvenioEmailTracking) => {
    setSelectedTrackingId(tracking.id);
    setSelectedTrackingInfo(tracking);
    // Prediligenciar el correo actual si está disponible
    setResendEmail(tracking.email_afiliado || '');
    setResendDialogOpen(true);
  };

  // Handler para reenvío (Manual) - después de confirmación
  const handleConfirmResend = async () => {
    if (!selectedTrackingId) return;

    // Validar email si se proporcionó
    if (resendEmail.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(resendEmail.trim())) {
        toast.error('Email inválido', {
          description: 'Por favor, ingresa un email válido.',
        });
        return;
      }
    }

    setIsResending(true);
    try {
      const requestData: any = {
        tracking_ids: [selectedTrackingId],
      };

      // Agregar email si se proporcionó
      // Formato requerido: emails debe ser un objeto asociativo donde las claves
      // son los tracking_ids como strings y los valores son los correos electrónicos
      // Ejemplo: { "17": "nuevo-email@example.com" }
      if (resendEmail.trim()) {
        requestData.emails = {
          [selectedTrackingId.toString()]: resendEmail.trim(),
        };
      }

      const response = await resendEmailsManual(requestData);

      if (response.data.success_count > 0) {
        const responseTestMode =
          (response.data.test_count ?? 0) > 0 ||
          Boolean(selectedTrackingInfo?.is_test || selectedTrackingInfo?.estado === 'verificacion');
        toast.success('Correo reenviado exitosamente', {
          description:
            response.message ??
            (responseTestMode
              ? 'El correo del registro TEST llegará a tu usuario, no al afiliado.'
              : 'Consulte el historial para ver el estado.'),
        });
        refetchHistory();
        setResendDialogOpen(false);
        setSelectedTrackingId(null);
        setSelectedTrackingInfo(null);
        setResendEmail('');
      } else if (response.data.failed_count > 0) {
        const failed = response.data.results.failed.find(f => f.tracking_id === selectedTrackingId);
        toast.error('Error al reenviar', {
          description: failed?.error || 'No se pudo reenviar el correo.',
        });
      }
    } catch (error: any) {
      toast.error('Error al reenviar correo', {
        description: error.message || 'Ocurrió un error al reenviar el correo.',
      });
    } finally {
      setIsResending(false);
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    try {
      return format(new Date(dateString), 'dd/MM/yyyy HH:mm', { locale: es });
    } catch {
      return dateString;
    }
  };

  // Badge de estado para Manual
  const getManualStatusBadge = (status: ConvenioEmailTracking['estado']) => {
    const statusConfig = {
      pendiente: { label: 'Pendiente', variant: 'secondary' as const, icon: Clock, color: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
      enviado: { label: 'Enviado', variant: 'default' as const, icon: CheckCircle2, color: 'bg-green-100 text-green-800 border-green-200' },
      fallido: { label: 'Fallido', variant: 'destructive' as const, icon: XCircle, color: 'bg-red-100 text-red-800 border-red-200' },
      verificacion: { label: 'Verificación', variant: 'outline' as const, icon: Eye, color: 'bg-sky-100 text-sky-800 border-sky-200' },
    };

    const config = statusConfig[status] || statusConfig.pendiente;
    const Icon = config.icon;

    return (
      <Badge variant={config.variant} className={`inline-flex w-fit items-center gap-1 ${config.color}`}>
        <Icon className="h-3 w-3" />
        {config.label}
      </Badge>
    );
  };

  const getTestBadge = () => (
    <Badge
      variant="outline"
      className="inline-flex w-fit items-center border-amber-400 bg-amber-50 text-amber-950 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-50"
    >
      TEST
    </Badge>
  );

  type TrackingStatusTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

  const TRACKING_STATUS_DOT: Record<TrackingStatusTone, string> = {
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    error: 'bg-red-500',
    info: 'bg-sky-500',
    neutral: 'bg-muted-foreground/50',
  };

  const TRACKING_STATUS_BADGE: Record<TrackingStatusTone, string> = {
    success:
      'border-emerald-400 bg-emerald-50 text-emerald-900 hover:bg-emerald-50 dark:border-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-100',
    warning:
      'border-amber-400 bg-amber-50 text-amber-950 hover:bg-amber-50 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-50',
    error:
      'border-red-400 bg-red-50 text-red-900 hover:bg-red-50 dark:border-red-600 dark:bg-red-950/40 dark:text-red-100',
    info: 'border-sky-400 bg-sky-50 text-sky-900 hover:bg-sky-50 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-100',
    neutral:
      'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900/40 dark:text-slate-200',
  };

  const EMAIL_STATUS_CONFIG: Record<
    ConvenioEmailTracking['estado'],
    { label: string; tone: TrackingStatusTone; description: string }
  > = {
    pendiente: {
      label: 'Pendiente envío',
      tone: 'warning',
      description: 'El convenio aún no se ha enviado por correo electrónico.',
    },
    enviado: {
      label: 'Enviado',
      tone: 'success',
      description: 'El convenio fue enviado correctamente al correo del afiliado.',
    },
    fallido: {
      label: 'Fallido',
      tone: 'error',
      description: 'No se pudo entregar el convenio por correo electrónico.',
    },
    verificacion: {
      label: 'Verificación',
      tone: 'info',
      description: 'Envío de prueba para verificar el proceso, sin efecto legal.',
    },
  };

  const getSigningStatusPresentation = (
    tracking: ConvenioEmailTracking,
  ): {
    label: string;
    tone: TrackingStatusTone;
    description: string;
    spinning?: boolean;
    errorDetail?: string;
  } => {
    const signingEstado = tracking.signing_estado;
    if (!signingEstado) {
      return { label: '—', tone: 'neutral', description: 'Sin información de firma digital.' };
    }

    if (signingEstado === 'pendiente_firma') {
      return {
        label: 'Pendiente firma',
        tone: 'warning',
        description: 'El afiliado recibió el convenio y aún no lo ha firmado.',
      };
    }

    if (signingEstado === 'firmando_presidente') {
      return {
        label: 'Firmando presidente',
        tone: 'info',
        spinning: true,
        description: 'El afiliado ya firmó y se está aplicando la firma del presidente.',
      };
    }

    if (signingEstado === 'error_firma_presidente') {
      if (tracking.firmado_presidente_at) {
        return {
          label: 'Rechazado en revisión',
          tone: 'error',
          errorDetail: tracking.president_sign_last_error ?? undefined,
          description:
            'El convenio no pasó la revisión (p. ej. firma del afiliado mal ubicada). Use «Solicitar nueva firma del afiliado» para reenviar el documento original.',
        };
      }

      return {
        label: 'Error firma presidente',
        tone: 'error',
        errorDetail: tracking.president_sign_last_error ?? undefined,
        description: 'Falló la firma automática del presidente sobre el documento.',
      };
    }

    if (signingEstado === 'pendiente_revision') {
      return {
        label: 'Pendiente revisión',
        tone: 'warning',
        description:
          'El convenio fue autofirmado y espera una revisión general antes de completar y notificar al afiliado.',
      };
    }

    const map: Record<string, { label: string; tone: TrackingStatusTone; description: string }> = {
      firmado_afiliado: {
        label: 'Firmado afiliado',
        tone: 'info',
        description: 'El afiliado firmó el convenio; falta la firma del presidente.',
      },
      completado: {
        label: 'Completado',
        tone: 'success',
        description: 'El convenio fue firmado por el afiliado y el presidente.',
      },
      rechazado: {
        label: 'Invalidado',
        tone: 'error',
        description: tracking.motivo_rechazo?.trim()
          ? tracking.motivo_rechazo
          : 'Este convenio fue invalidado y ya no admite firma del afiliado.',
      },
    };

    return (
      map[signingEstado] ?? {
        label: signingEstado,
        tone: 'neutral',
        description: 'Estado de firma digital registrado en el sistema.',
      }
    );
  };

  const renderTrackingStatusCell = (tracking: ConvenioEmailTracking) => {
    const isTest = tracking.is_test || tracking.estado === 'verificacion';
    const emailStatus = EMAIL_STATUS_CONFIG[tracking.estado] ?? EMAIL_STATUS_CONFIG.pendiente;
    const sendError = visibleConvenioSendError(tracking);

    const primary =
      digitalSigningEnabled && tracking.signing_estado
        ? getSigningStatusPresentation(tracking)
        : {
            label: emailStatus.label,
            tone: emailStatus.tone,
            description: emailStatus.description,
          };

    const secondaryParts: string[] = [];

    if (digitalSigningEnabled && tracking.signing_estado) {
      if (tracking.estado === 'enviado' && tracking.signing_estado !== 'rechazado') {
        secondaryParts.push('Correo enviado');
      } else if (tracking.estado !== 'enviado') {
        secondaryParts.push(emailStatus.label);
      }
    }

    if (digitalSigningEnabled && tracking.integrity_badge_label) {
      secondaryParts.push(tracking.integrity_badge_label);
    }

    if (
      digitalSigningEnabled &&
      tracking.signing_satisfaction_score != null &&
      tracking.signing_satisfaction_score >= 1
    ) {
      secondaryParts.push(`${tracking.signing_satisfaction_score}/5`);
    }

    const statusBadge = (
      <Badge
        variant="outline"
        className={cn(
          'inline-flex w-fit cursor-help items-center gap-1.5 text-xs font-medium',
          TRACKING_STATUS_BADGE[primary.tone],
        )}
      >
        <span
          className={cn('h-2.5 w-2.5 shrink-0 rounded-full', TRACKING_STATUS_DOT[primary.tone])}
          aria-hidden
        />
        {primary.spinning && <Loader2 className="h-3 w-3 animate-spin" />}
        {primary.label}
      </Badge>
    );

    return (
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Tooltip>
            <TooltipTrigger asChild>{statusBadge}</TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs text-xs">
              <p className="font-medium">{primary.label}</p>
              <p className="mt-1 text-muted-foreground">{primary.description}</p>
              {primary.errorDetail && (
                <>
                  <p className="mt-2 font-medium text-destructive">Detalle del error</p>
                  <p className="mt-1 text-muted-foreground">{primary.errorDetail}</p>
                </>
              )}
            </TooltipContent>
          </Tooltip>
          {isTest && (
            <Badge
              variant="outline"
              className="border-amber-400 bg-amber-50 text-[10px] uppercase tracking-wide text-amber-950 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-50"
            >
              Test
            </Badge>
          )}
        </div>
        {secondaryParts.length > 0 && (
          <p className="text-xs leading-snug text-muted-foreground">{secondaryParts.join(' · ')}</p>
        )}
        {sendError && (
          <p className="text-xs text-red-600 leading-snug" title={sendError}>
            {sendError.length > 120 ? `${sendError.substring(0, 120)}…` : sendError}
          </p>
        )}
      </div>
    );
  };

  // Handler para firmar un convenio individual como presidente
  const handleSignAsPresident = async (tracking: ConvenioEmailTracking) => {
    try {
      await signAsPresident(tracking.id);
      toast.success('Firma encolada', {
        description: `El convenio de ${tracking.nombre_afiliado} fue enviado a la cola de firma presidencial.`,
      });
      registerPresidentSignWatch([tracking]);
      void refetchHistory();
    } catch (err: any) {
      toast.error('Error al encolar firma', {
        description: err?.message ?? 'No se pudo enviar el convenio a firma presidencial.',
      });
    }
  };

  // Handler para firma presidencial masiva
  const handleBulkSignAsPresident = async () => {
    if (presidentSignEligibleSelectedIds.length === 0) return;
    setIsBulkSigning(true);
    try {
      const result = await signAsPresidentBulk(presidentSignEligibleSelectedIds);
      toast.success(`${result.accepted} convenio(s) encolados`, {
        description:
          result.rejected.length > 0
            ? `${result.rejected.length} rechazados por estado inválido.`
            : 'Todos los convenios fueron enviados correctamente.',
      });
      if (result.batch_id) {
        setActivePresidentBatchId(result.batch_id);
        setShowPresidentBatchBar(true);
      }
      const rejectedIds = new Set(result.rejected.map((item) => item.tracking_id));
      const acceptedIds = presidentSignEligibleSelectedIds.filter((trackingId) => !rejectedIds.has(trackingId));
      const historyItems = historyData?.data.data ?? [];
      const acceptedTrackings = acceptedIds
        .map((trackingId) => historyItems.find((item) => item.id === trackingId))
        .filter((item): item is ConvenioEmailTracking => Boolean(item));
      registerPresidentSignWatch(acceptedTrackings);
      setSelectedTrackingIds((prev) => {
        const next = new Set(prev);
        presidentSignEligibleSelectedIds.forEach((id) => next.delete(id));
        return next;
      });
      void refetchHistory();
    } catch (err: any) {
      toast.error('Error en firma masiva', {
        description: err?.message ?? 'No se pudo procesar la firma masiva.',
      });
    } finally {
      setIsBulkSigning(false);
    }
  };

  const isEligibleForPresidentSign = (tracking: ConvenioEmailTracking): boolean =>
    tracking.available_actions?.president_sign ??
    (tracking.signing_estado === 'firmado_afiliado' ||
      tracking.signing_estado === 'error_firma_presidente');

  const isEligibleForReviewComplete = (tracking: ConvenioEmailTracking): boolean =>
    tracking.available_actions?.complete_review ?? tracking.signing_estado === 'pendiente_revision';

  const openReviewDialog = (batchId: number | null, trackings: ConvenioReviewTrackingItem[] = []) => {
    setReviewBatchId(batchId);
    setReviewInitialTrackings(trackings);
    setReviewDialogOpen(true);
  };

  const handleBulkCompleteReview = async () => {
    if (reviewCompleteEligibleSelectedIds.length === 0) {
      return;
    }
    setIsBulkCompletingReview(true);
    try {
      const result = await completeConvenioBulk(reviewCompleteEligibleSelectedIds);
      toast.success(`${result.accepted} convenio(s) completados`);
      setSelectedTrackingIds(new Set());
      void refetchHistory();
    } catch (err: any) {
      toast.error('Error al completar en lote', { description: err?.message });
    } finally {
      setIsBulkCompletingReview(false);
      setConfirmBulkCompleteReviewOpen(false);
    }
  };

  const handleOpenReviewForTracking = (tracking: ConvenioEmailTracking) => {
    openReviewDialog(null, [
      {
        id: tracking.id,
        documento: tracking.documento,
        nombre_afiliado: tracking.nombre_afiliado,
        nombre_convenio: tracking.nombre_convenio,
        signing_estado: tracking.signing_estado,
      },
    ]);
  };

  const handleCampaignStarted = (batchId: number) => {
    setActivePresidentBatchId(batchId);
    setShowPresidentBatchBar(true);
    void refetchHistory();
  };

  const canDownloadOriginalTracking = (tracking: ConvenioEmailTracking): boolean =>
    tracking.available_actions?.download_original ?? canDownloadOriginalConvenio(tracking);

  const canDownloadSignedTracking = (tracking: ConvenioEmailTracking): boolean => {
    if (!digitalSigningEnabled || !can('document_signing.view')) {
      return false;
    }

    if (tracking.available_actions?.download_final === true) {
      return true;
    }

    if (tracking.available_actions?.download_final === false) {
      return (
        tracking.signing_estado === 'error_firma_presidente' &&
        Boolean(tracking.firmado_afiliado_at)
      );
    }

    return (
      tracking.signing_estado === 'firmado_afiliado' ||
      tracking.signing_estado === 'firmando_presidente' ||
      tracking.signing_estado === 'error_firma_presidente' ||
      tracking.signing_estado === 'completado'
    );
  };

  const selectableTrackingIds = useMemo(() => {
    const items = historyData?.data.data ?? [];
    return items
      .filter(
        (t) =>
          canResendTracking(t) ||
          (presidentSignBulkEnabled && isEligibleForPresidentSign(t)) ||
          isEligibleForReviewComplete(t),
      )
      .map((t) => t.id);
  }, [historyData, presidentSignBulkEnabled]);

  const resendEligibleSelectedIds = useMemo(() => {
    const items = historyData?.data.data ?? [];
    return Array.from(selectedTrackingIds).filter((id) => {
      const tracking = items.find((t) => t.id === id);
      return tracking ? canResendTracking(tracking) : false;
    });
  }, [selectedTrackingIds, historyData]);

  const resendSelectedRealCount = useMemo(() => {
    const items = historyData?.data.data ?? [];
    return resendEligibleSelectedIds.filter((id) => {
      const tracking = items.find((t) => t.id === id);
      return tracking ? !(tracking.is_test || tracking.estado === 'verificacion') : false;
    }).length;
  }, [resendEligibleSelectedIds, historyData]);

  const presidentSignEligibleSelectedIds = useMemo(() => {
    const items = historyData?.data.data ?? [];
    return Array.from(selectedTrackingIds).filter((id) => {
      const tracking = items.find((t) => t.id === id);
      return tracking ? presidentSignBulkEnabled && isEligibleForPresidentSign(tracking) : false;
    });
  }, [selectedTrackingIds, historyData, presidentSignBulkEnabled]);

  const reviewCompleteEligibleSelectedIds = useMemo(() => {
    const items = historyData?.data.data ?? [];
    return Array.from(selectedTrackingIds).filter((id) => {
      const tracking = items.find((t) => t.id === id);
      return tracking ? isEligibleForReviewComplete(tracking) : false;
    });
  }, [selectedTrackingIds, historyData]);

  const isPresidentSigningProcessing = (tracking: ConvenioEmailTracking): boolean => {
    if (tracking.signing_estado === 'firmando_presidente') {
      return true;
    }

    const pendingUntil = pendingPresidentQueueUntil[tracking.id];
    return typeof pendingUntil === 'number' && pendingUntil > Date.now();
  };

  const getSignedDownloadButtonConfig = (
    tracking: ConvenioEmailTracking,
  ): {
    label: string;
    tooltip: string;
    variant: 'default' | 'outline';
    ariaLabel: string;
    buttonClassName?: string;
  } => {
    if (tracking.signing_estado === 'completado') {
      return {
        label: 'Final',
        tooltip: 'Abrir convenio final (afiliado + presidente)',
        variant: 'default',
        ariaLabel: 'Abrir convenio final con ambas firmas',
      };
    }

    return {
      label: 'Afiliado',
      tooltip: 'Abrir convenio firmado solo por afiliado',
      variant: 'default',
      ariaLabel: 'Abrir convenio firmado por afiliado',
      buttonClassName:
        'border border-emerald-700/30 bg-emerald-600 text-white hover:bg-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-700 dark:hover:bg-emerald-600',
    };
  };

  // Datos para gráficas de estadísticas
  const chartData = useMemo(() => {
    if (!statsData?.data) return null;

    const statusData = [
      { name: 'Pendiente', cantidad: statsData.data.by_status.pendiente || 0, color: '#eab308' },
      { name: 'Enviado', cantidad: statsData.data.by_status.enviado || 0, color: '#22c55e' },
      { name: 'Fallido', cantidad: statsData.data.by_status.fallido || 0, color: '#ef4444' },
    ];

    return {
      statusData: statusData.filter(item => item.cantidad > 0),
      total: statsData.data.total,
    };
  }, [statsData]);

  const signingChartData = useMemo(() => {
    if (!statsData?.data?.signing) {
      return null;
    }
    const s = statsData.data.signing;
    const rows = [
      { name: 'Pendiente firma', cantidad: s.pendiente_firma, color: '#f59e0b' },
      { name: 'Firmado afiliado', cantidad: s.firmado_afiliado, color: '#0ea5e9' },
      { name: 'Completado', cantidad: s.completado, color: '#10b981' },
    ].filter((row) => row.cantidad > 0);

    return rows.length > 0 ? rows : null;
  }, [statsData]);

  const statsEmailSuccessPct = useMemo(() => {
    if (!statsData?.data?.total) {
      return 0;
    }
    return (statsData.data.sent / statsData.data.total) * 100;
  }, [statsData]);

  const statsSigningProgressPct = useMemo(() => {
    if (!statsData?.data?.signing) {
      return 0;
    }
    const s = statsData.data.signing;
    const denom = s.pendiente_firma + s.firmado_afiliado + s.completado;
    if (denom <= 0) {
      return 0;
    }
    return ((s.firmado_afiliado + s.completado) / denom) * 100;
  }, [statsData]);

  const chartConfig = {
    cantidad: { label: 'Cantidad de Envíos', color: '#8884d8' },
    Pendiente: { label: 'Pendiente', color: '#eab308' },
    Enviado: { label: 'Enviado', color: '#22c55e' },
    Fallido: { label: 'Fallido', color: '#ef4444' },
  };

  const canViewDocumentSigning = can('document_signing.view');
  const canManageDocumentSigning = can('document_signing.manage');
  const convenioTabsListGridCols =
    canViewDocumentSigning && canManageDocumentSigning
      ? 'grid-cols-2 sm:grid-cols-4'
      : canManageDocumentSigning
        ? 'grid-cols-2'
        : canViewDocumentSigning
          ? 'grid-cols-2'
          : 'grid-cols-1';

  const trackingDetailSendError = trackingDetail
    ? visibleConvenioSendError(trackingDetail.tracking)
    : null;

  return (
    <AdminLayout>
      <div className="min-h-screen min-w-0 w-full overflow-x-hidden bg-slate-50">
        <div className="mx-auto min-w-0 w-full max-w-7xl space-y-4 p-3 sm:space-y-6 sm:p-4 md:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900">Firma de Convenios</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2 sm:gap-3">
                <span className="text-sm font-medium text-slate-600">Periodo:</span>
                <div className="flex items-center gap-1 rounded-lg border bg-white p-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    aria-label="Semestre anterior"
                    disabled={
                      periodoFilter === CONVENIO_PERIODO_TODOS ||
                      availablePeriodos.indexOf(periodoFilter) >= availablePeriodos.length - 1
                    }
                    onClick={() => {
                      const idx = availablePeriodos.indexOf(periodoFilter);
                      if (idx >= 0 && idx < availablePeriodos.length - 1) {
                        handlePeriodoChange(availablePeriodos[idx + 1]);
                      }
                    }}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Select value={periodoFilter} onValueChange={handlePeriodoChange}>
                    <SelectTrigger className="h-8 min-w-[10.5rem] border-0 shadow-none">
                      <SelectValue>{convenioPeriodoLabel(periodoFilter)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {availablePeriodos.map((periodo) => (
                        <SelectItem key={periodo} value={periodo}>
                          {convenioPeriodoLabel(periodo)}
                        </SelectItem>
                      ))}
                      <SelectItem value={CONVENIO_PERIODO_TODOS}>Todos los semestres</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    aria-label="Semestre siguiente"
                    disabled={periodoFilter === CONVENIO_PERIODO_TODOS || availablePeriodos.indexOf(periodoFilter) <= 0}
                    onClick={() => {
                      const idx = availablePeriodos.indexOf(periodoFilter);
                      if (idx > 0) {
                        handlePeriodoChange(availablePeriodos[idx - 1]);
                      }
                    }}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <p className="mt-1 break-words text-sm text-gray-600 sm:text-base">
                Genera convenios en PDF, importa masivamente y gestiona envíos desde el historial.
                Historial y estadísticas se agrupan por semestre de creación.
              </p>
            </div>
          </div>

          {isTestDeliveryMode && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 break-words">
              Modo TEST habilitado: al crear o importar convenios con envío de correo se te preguntará si son de <strong>prueba</strong> o <strong>reales</strong>. Los de prueba llegan a tu usuario (nunca al afiliado), indican que son de prueba y quedan marcados como TEST en el historial; los reales siguen el flujo normal hacia el afiliado. Los reenvíos respetan el tipo de cada registro.
            </div>
          )}

          <Tabs value={activeTab} onValueChange={setActiveTab} className="min-w-0 w-full space-y-4 sm:space-y-6">
            <TabsList
              className={cn(
                'grid h-auto w-full min-w-0 max-w-full gap-1 bg-gray-50 border p-1 [&>*]:min-w-0',
                convenioTabsListGridCols,
              )}
            >
              {canViewDocumentSigning && (
                <TabsTrigger value="history" className={CONVENIO_TAB_TRIGGER_CLASS}>
                  <History className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 truncate max-sm:sr-only">Historial</span>
                </TabsTrigger>
              )}
              {canManageDocumentSigning && (
                <TabsTrigger value="create" className={CONVENIO_TAB_TRIGGER_CLASS}>
                  <FilePlus className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 truncate max-sm:sr-only">Crear Convenio</span>
                </TabsTrigger>
              )}
              {canManageDocumentSigning && (
                <TabsTrigger value="bulk-import" className={CONVENIO_TAB_TRIGGER_CLASS}>
                  <FileSpreadsheet className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 truncate max-sm:sr-only">Importación Masiva</span>
                </TabsTrigger>
              )}
              {canViewDocumentSigning && (
                <TabsTrigger value="statistics" className={CONVENIO_TAB_TRIGGER_CLASS}>
                  <BarChart3 className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 truncate max-sm:sr-only">Estadísticas</span>
                </TabsTrigger>
              )}
            </TabsList>

            {/* Tab: Historial */}
            {can('document_signing.view') && (
              <TabsContent value="history" className="min-w-0 space-y-6">
                <Card className="min-w-0 overflow-hidden">
                  <CardHeader className="p-4 sm:p-6">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <CardTitle className="text-lg sm:text-xl">Historial y seguimiento</CardTitle>
                        <CardDescription className="mt-1 text-sm text-pretty">
                          Consulta envíos, descarga PDFs, reenvía seleccionados y gestiona la firma digital del{' '}
                          {periodoFilter === CONVENIO_PERIODO_TODOS
                            ? 'historial completo'
                            : convenioPeriodoLabel(periodoFilter).toLowerCase()}
                          .
                        </CardDescription>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {canManageDocumentSigning && presidentSignBulkEnabled && autoSignEnabled && (
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => setCampaignDialogOpen(true)}
                            className={`gap-1.5 ${presidentSignButtonClassName}`}
                          >
                            <PenLine className="h-4 w-4" />
                            Firma masiva
                          </Button>
                        )}
                        {can('document_signing.view') && (
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => setExportDialogOpen(true)}
                            className="gap-1.5"
                          >
                            <FileSpreadsheet className="h-4 w-4" />
                            Exportar reporte
                          </Button>
                        )}
                        {canManageDocumentSigning && hasFailedEmails && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={openRetryFailedDialog}
                            disabled={isRetryingFailed}
                            className="gap-1.5"
                          >
                            {isRetryingFailed ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <RefreshCw className="h-4 w-4" />
                            )}
                            Reintentar fallidos
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void handleRefreshHistory()}
                          disabled={isRefreshingHistory}
                          className="gap-1.5"
                        >
                          {isRefreshingHistory ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <RefreshCw className="h-4 w-4" />
                          )}
                          {isRefreshingHistory ? 'Actualizando...' : 'Actualizar'}
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="min-w-0 space-y-4 p-4 sm:p-6 sm:pt-0">
                    {showPresidentBatchBar && presidentSignBulkEnabled && (
                      <PresidentSignBatchProgressBar
                        activeBatchId={activePresidentBatchId}
                        requireReview={presidentSignRequireReview}
                        onReview={(batchId) => openReviewDialog(batchId)}
                        onBatchFullyManaged={() => {
                          setShowPresidentBatchBar(false);
                          setActivePresidentBatchId(null);
                        }}
                        onBatchFinished={() => void refetchHistory()}
                        onDismiss={() => {
                          setShowPresidentBatchBar(false);
                          setActivePresidentBatchId(null);
                        }}
                      />
                    )}
                    <TooltipProvider delayDuration={300}>
                    {/* Filtros */}
                    <div className="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-8">
                      <div className="space-y-2 sm:col-span-2 xl:col-span-2">
                        <Label>Buscar</Label>
                        <Input
                          placeholder="Documento o nombre de convenio"
                          value={historyFilters.q || ''}
                          onChange={(e) =>
                            setHistoryFilters({ ...historyFilters, q: e.target.value || undefined, page: 1 })
                          }
                        />
                      </div>

                      <div className="space-y-2 sm:col-span-2 xl:col-span-2">
                        <Label>Estado (correo o firma)</Label>
                        <Select
                          value={historyFilters.estado_filtro ?? 'todos'}
                          onValueChange={(value) =>
                            setHistoryFilters({
                              ...historyFilters,
                              estado_filtro:
                                value === 'todos' ? undefined : (value as EmailHistoryEstadoFiltro),
                              page: 1,
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Todos" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="todos">Todos</SelectItem>
                            <SelectGroup>
                              <SelectLabel>Envío del correo</SelectLabel>
                              <SelectItem value="pendiente">Pendiente de envío</SelectItem>
                              <SelectItem value="enviado">Enviado</SelectItem>
                              <SelectItem value="fallido">Fallido</SelectItem>
                              <SelectItem value="test">TEST</SelectItem>
                            </SelectGroup>
                            {digitalSigningEnabled && (
                              <SelectGroup>
                                <SelectLabel>Firma digital</SelectLabel>
                                <SelectItem value="firma_pendiente_firma">Pendiente de firma</SelectItem>
                                <SelectItem value="firma_firmado_afiliado">Firmado por afiliado</SelectItem>
                                {autoSignEnabled && (
                                  <SelectItem value="firma_error_presidente">Con observaciones</SelectItem>
                                )}
                                {autoSignEnabled && presidentSignRequireReview && (
                                  <SelectItem value="firma_pendiente_revision">Pendiente revisión</SelectItem>
                                )}
                                <SelectItem value="firma_completado">Completado</SelectItem>
                                <SelectItem value="firma_rechazado">Invalidado</SelectItem>
                              </SelectGroup>
                            )}
                          </SelectContent>
                        </Select>
                      </div>

                      {digitalSigningEnabled && (
                        <div className="space-y-2 xl:col-span-1">
                          <Label>Calificación</Label>
                          <Select
                            value={historyFilters.calificacion ?? 'todas'}
                            onValueChange={(value) =>
                              setHistoryFilters({
                                ...historyFilters,
                                calificacion:
                                  value === 'todas' ? undefined : (value as EmailHistoryCalificacionFiltro),
                                page: 1,
                              })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Todas" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="todas">Todas</SelectItem>
                              <SelectItem value="5">5 · Excelente</SelectItem>
                              <SelectItem value="4">4 · Buena</SelectItem>
                              <SelectItem value="3">3 · Regular</SelectItem>
                              <SelectItem value="2">2 · Mala</SelectItem>
                              <SelectItem value="1">1 · Muy mala</SelectItem>
                              <SelectItem value="sin_calificar">Sin calificar</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      <div className="space-y-2 xl:col-span-1">
                        <Label>Fecha desde</Label>
                        <Input
                          type="date"
                          value={historyFilters.fecha_desde || ''}
                          onChange={(e) =>
                            setHistoryFilters({ ...historyFilters, fecha_desde: e.target.value || undefined, page: 1 })
                          }
                        />
                      </div>

                      <div className="space-y-2 xl:col-span-1">
                        <Label>Fecha hasta</Label>
                        <Input
                          type="date"
                          value={historyFilters.fecha_hasta || ''}
                          onChange={(e) =>
                            setHistoryFilters({ ...historyFilters, fecha_hasta: e.target.value || undefined, page: 1 })
                          }
                        />
                      </div>

                      <div className="space-y-2 sm:col-span-2 lg:col-span-3 xl:col-span-1">
                        <Label>Hospital / Convenio</Label>
                        <Input
                          placeholder="Coincide con sede o nombre de convenio"
                          value={historyFilters.sede || ''}
                          onChange={(e) =>
                            setHistoryFilters({ ...historyFilters, sede: e.target.value || undefined, page: 1 })
                          }
                        />
                      </div>
                    </div>

                    {canManageDocumentSigning && hasFailedEmails && (
                      <div className="flex flex-col gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">Reintentar envíos fallidos</p>
                          <p className="text-xs text-muted-foreground">
                            Hay {failedEmailTotal} {failedEmailTotal === 1 ? 'envío fallido' : 'envíos fallidos'} en{' '}
                            {failedEmailDays.length} {failedEmailDays.length === 1 ? 'día' : 'días'}.
                            Seleccione los días que desea reintentar.
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={openRetryFailedDialog}
                          disabled={isRetryingFailed}
                          className="gap-1.5 flex-shrink-0"
                        >
                          {isRetryingFailed ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <RefreshCw className="h-4 w-4" />
                          )}
                          Reintentar fallidos
                        </Button>
                      </div>
                    )}

                    {/* Tabla */}
                    {isLoadingHistory ? (
                      <div className="text-center py-8">
                        <Loader2 className="h-8 w-8 animate-spin mx-auto text-gray-400" />
                        <p className="text-gray-500 mt-2">Cargando historial...</p>
                      </div>
                    ) : historyData?.data.data.length === 0 ? (
                      <div className="text-center py-8">
                        <FileSignature className="h-12 w-12 mx-auto text-gray-400" />
                        <p className="text-gray-500 mt-2">No se encontraron registros</p>
                      </div>
                    ) : (
                      <>
                        {can('document_signing.manage') && selectedTrackingIds.size > 0 && (
                          <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-lg border bg-background/95 p-3 shadow-sm backdrop-blur">
                            <Badge variant="secondary" className="gap-1">
                              <CheckSquare className="h-3.5 w-3.5" />
                              {selectedTrackingIds.size} seleccionado{selectedTrackingIds.size !== 1 ? 's' : ''}
                            </Badge>
                            {resendEligibleSelectedIds.length > 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={handleBulkResend}
                                disabled={isBulkResending}
                                className="gap-1.5"
                              >
                                {isBulkResending ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <RefreshCw className="h-3.5 w-3.5" />
                                )}
                                Reenviar seleccionados ({resendEligibleSelectedIds.length})
                              </Button>
                            )}
                            {autoSignEnabled && presidentSignBulkEnabled && presidentSignEligibleSelectedIds.length > 0 && (
                              <Button
                                size="sm"
                                onClick={() => void handleBulkSignAsPresident()}
                                disabled={isBulkSigning}
                                className={cn('gap-1.5', presidentSignButtonClassName)}
                              >
                                {isBulkSigning ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <PenLine className="h-3.5 w-3.5" />
                                )}
                                Firmar como presidente ({presidentSignEligibleSelectedIds.length})
                              </Button>
                            )}
                            {reviewCompleteEligibleSelectedIds.length > 0 && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setConfirmBulkCompleteReviewOpen(true)}
                                disabled={isBulkCompletingReview}
                                className="gap-1.5"
                              >
                                {isBulkCompletingReview ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                )}
                                Completar revisión ({reviewCompleteEligibleSelectedIds.length})
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setSelectedTrackingIds(new Set())}
                            >
                              <X className="h-3.5 w-3.5" />
                              <span className="sr-only">Deseleccionar</span>
                            </Button>
                          </div>
                        )}

                        <div className="hidden lg:block border rounded-lg overflow-x-auto">
                          <Table className="table-fixed w-full min-w-[960px]">
                            <TableHeader>
                              <TableRow>
                                {can('document_signing.manage') && (
                                  <TableHead className="w-[36px] px-2">
                                    <Checkbox
                                      checked={
                                        selectableTrackingIds.length > 0 &&
                                        selectableTrackingIds.every((id) => selectedTrackingIds.has(id))
                                      }
                                      onCheckedChange={(checked) => {
                                        if (checked) {
                                          setSelectedTrackingIds(new Set(selectableTrackingIds));
                                        } else {
                                          setSelectedTrackingIds(new Set());
                                        }
                                      }}
                                      aria-label="Seleccionar todos los elegibles"
                                    />
                                  </TableHead>
                                )}
                                <TableHead className="w-[24%] min-w-0">Afiliado</TableHead>
                                <TableHead className="w-[19%] min-w-0">Convenio</TableHead>
                                <TableHead className="w-[23%] min-w-0">Estado envío y firma</TableHead>
                                <TableHead className="w-[16%] min-w-0">Sede y envío</TableHead>
                                <TableHead className="w-[14rem] text-right pl-2 pr-4">Acciones</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {historyData?.data.data.map((tracking) => {
                                const signedDownloadCfg = getSignedDownloadButtonConfig(tracking);
                                const canDownloadOriginal =
                                  can('document_signing.view') && canDownloadOriginalTracking(tracking);
                                const canDownloadSigned = canDownloadSignedTracking(tracking);
                                const hasDownloadOptions = canDownloadOriginal || canDownloadSigned;
                                return (
                                <TableRow
                                  key={tracking.id}
                                  data-president-sign-tracking-id={tracking.id}
                                  className={presidentSignHighlightClassName(tracking.id)}
                                >
                                  {can('document_signing.manage') && (
                                    <TableCell className="px-2 align-top py-3">
                                      {(canResendTracking(tracking) || isEligibleForPresidentSign(tracking)) ? (
                                        <Checkbox
                                          checked={selectedTrackingIds.has(tracking.id)}
                                          onCheckedChange={(checked) => {
                                            setSelectedTrackingIds((prev) => {
                                              const next = new Set(prev);
                                              if (checked) {
                                                next.add(tracking.id);
                                              } else {
                                                next.delete(tracking.id);
                                              }
                                              return next;
                                            });
                                          }}
                                          aria-label={`Seleccionar convenio de ${tracking.nombre_afiliado}`}
                                        />
                                      ) : null}
                                    </TableCell>
                                  )}
                                  <TableCell className="align-top min-w-0 py-3">
                                    <div className="space-y-1">
                                      <p className="font-mono text-sm font-medium leading-tight">{tracking.documento}</p>
                                      <p className="text-sm leading-snug break-words" title={tracking.nombre_afiliado}>
                                        {tracking.nombre_afiliado}
                                      </p>
                                      <p
                                        className="text-xs text-muted-foreground break-all line-clamp-2"
                                        title={tracking.email_afiliado}
                                      >
                                        {tracking.email_afiliado}
                                      </p>
                                    </div>
                                  </TableCell>
                                  <TableCell className="align-top min-w-0 py-3">
                                    <p className="text-sm leading-snug line-clamp-3" title={tracking.nombre_convenio}>
                                      {tracking.nombre_convenio}
                                    </p>
                                  </TableCell>
                                  <TableCell className="align-top min-w-0 py-3">
                                    {renderTrackingStatusCell(tracking)}
                                  </TableCell>
                                  <TableCell className="align-top min-w-0 py-3">
                                    <div className="space-y-1.5">
                                      <p
                                        className="text-sm font-medium text-foreground line-clamp-2 leading-snug"
                                        title={tracking.sede || ''}
                                      >
                                        {tracking.sede?.trim() ? tracking.sede : '—'}
                                      </p>
                                      <p className="text-sm tabular-nums text-slate-800 dark:text-slate-100">
                                        {formatDate(tracking.enviado_at)}
                                      </p>
                                      <p className="text-sm text-slate-700 dark:text-slate-200">
                                        <span className="font-medium text-slate-600 dark:text-slate-300">Reintentos:</span>{' '}
                                        <span className="tabular-nums font-semibold text-slate-900 dark:text-slate-50">
                                          {tracking.intentos}
                                        </span>
                                      </p>
                                    </div>
                                  </TableCell>
                                  <TableCell className="align-top w-[14rem] whitespace-nowrap py-3 pl-2 pr-4">
                                    <div className="flex flex-nowrap items-center justify-end gap-0.5">
                                      {autoSignEnabled && can('document_signing.manage') && isEligibleForReviewComplete(tracking) && (
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <Button
                                              variant="secondary"
                                              size="icon"
                                              className="h-8 w-8 shrink-0"
                                              onClick={() => handleOpenReviewForTracking(tracking)}
                                              aria-label="Revisar convenio"
                                            >
                                              <Eye className="h-4 w-4" />
                                            </Button>
                                          </TooltipTrigger>
                                          <TooltipContent side="bottom">
                                            <p>Revisar y completar</p>
                                          </TooltipContent>
                                        </Tooltip>
                                      )}
                                      {autoSignEnabled && can('document_signing.manage') && isEligibleForPresidentSign(tracking) && (
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <Button
                                              variant="default"
                                              size="icon"
                                              className={cn('h-8 w-8 shrink-0', presidentSignButtonClassName)}
                                              onClick={() => void handleSignAsPresident(tracking)}
                                              disabled={isPresidentSigningProcessing(tracking) || isBulkSigning}
                                              aria-label="Firmar como presidente"
                                            >
                                              {isPresidentSigningProcessing(tracking) ? (
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                              ) : (
                                                <PenLine className="h-4 w-4" />
                                              )}
                                              <span className="sr-only">
                                                {isPresidentSigningProcessing(tracking)
                                                  ? 'Procesando firma...'
                                                  : 'Firmar presidente'}
                                              </span>
                                            </Button>
                                          </TooltipTrigger>
                                          <TooltipContent side="bottom">
                                            <p>
                                              {isPresidentSigningProcessing(tracking)
                                                ? 'Procesando firma...'
                                                : 'Firmar presidente'}
                                            </p>
                                          </TooltipContent>
                                        </Tooltip>
                                      )}
                                      {can('document_signing.view') && (
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              className="h-8 w-8 shrink-0"
                                              onClick={() => void handleOpenTrackingDetail(tracking)}
                                              aria-label="Ver detalle del convenio"
                                            >
                                              <Eye className="h-4 w-4" />
                                              <span className="sr-only">Ver detalle</span>
                                            </Button>
                                          </TooltipTrigger>
                                          <TooltipContent side="bottom">
                                            <p>Ver datos usados para generar el convenio</p>
                                          </TooltipContent>
                                        </Tooltip>
                                      )}
                                      {canResendTracking(tracking) && (
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              className="h-8 w-8 shrink-0"
                                              onClick={() => handleOpenResendDialog(tracking)}
                                              aria-label="Reintento de envío"
                                            >
                                              <RefreshCw className="h-4 w-4" />
                                              <span className="sr-only">Reintento de envío</span>
                                            </Button>
                                          </TooltipTrigger>
                                          <TooltipContent side="bottom">
                                            <p>Reintento de envío</p>
                                          </TooltipContent>
                                        </Tooltip>
                                      )}
                                      {canRequestAffiliateResignTracking(tracking) && (
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              className="h-8 w-8 shrink-0"
                                              onClick={() => {
                                                setTrackingToAffiliateResign(tracking);
                                                setAffiliateResignDialogOpen(true);
                                              }}
                                              aria-label="Solicitar nueva firma del afiliado"
                                            >
                                              <FileSignature className="h-4 w-4" />
                                              <span className="sr-only">Solicitar nueva firma del afiliado</span>
                                            </Button>
                                          </TooltipTrigger>
                                          <TooltipContent side="bottom">
                                            <p>Solicitar nueva firma del afiliado</p>
                                          </TooltipContent>
                                        </Tooltip>
                                      )}
                                      {canInvalidateTracking(tracking) && (
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              className="h-8 w-8 shrink-0 text-destructive hover:text-destructive"
                                              onClick={() => {
                                                setTrackingToInvalidate(tracking);
                                                setInvalidateDialogOpen(true);
                                              }}
                                              aria-label="Invalidar convenio"
                                            >
                                              <Ban className="h-4 w-4" />
                                              <span className="sr-only">Invalidar convenio</span>
                                            </Button>
                                          </TooltipTrigger>
                                          <TooltipContent side="bottom">
                                            <p>Invalidar convenio</p>
                                          </TooltipContent>
                                        </Tooltip>
                                      )}
                                      {hasDownloadOptions && (
                                        <DropdownMenu>
                                          <DropdownMenuTrigger asChild>
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              className="h-8 w-8 shrink-0"
                                              aria-label="Ver archivos del convenio"
                                            >
                                              <ExternalLink className="h-4 w-4" />
                                              <span className="sr-only">Ver PDF</span>
                                            </Button>
                                          </DropdownMenuTrigger>
                                          <DropdownMenuContent align="end" className="w-52">
                                            {canDownloadOriginal && (
                                              <DropdownMenuItem
                                                onClick={() => void handleDownloadConvenioOriginal(tracking)}
                                              >
                                                <FileDown className="mr-2 h-4 w-4" />
                                                Convenio original
                                              </DropdownMenuItem>
                                            )}
                                            {canDownloadSigned && (
                                              <DropdownMenuItem
                                                onClick={() => void handleDownloadConvenioFinal(tracking)}
                                              >
                                                <Download className="mr-2 h-4 w-4" />
                                                {signedDownloadCfg.label === 'Final'
                                                  ? 'Convenio final'
                                                  : 'Firmado afiliado'}
                                              </DropdownMenuItem>
                                            )}
                                          </DropdownMenuContent>
                                        </DropdownMenu>
                                      )}
                                    </div>
                                  </TableCell>
                                </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </div>

                        <div className="lg:hidden space-y-3">
                          {historyData?.data.data.map((tracking) => {
                            const signedDownloadCfg = getSignedDownloadButtonConfig(tracking);
                            const canDownloadOriginal =
                              can('document_signing.view') && canDownloadOriginalTracking(tracking);
                            const canDownloadSigned = canDownloadSignedTracking(tracking);
                            const hasDownloadOptions = canDownloadOriginal || canDownloadSigned;

                            return (
                              <Card
                                key={tracking.id}
                                data-president-sign-tracking-id={tracking.id}
                                className={cn('border shadow-sm', presidentSignHighlightClassName(tracking.id))}
                              >
                                <CardContent className="p-4">
                                  <div className="space-y-3">
                                    <div className="flex items-start gap-3">
                                      {can('document_signing.manage') &&
                                        (canResendTracking(tracking) || isEligibleForPresidentSign(tracking)) && (
                                          <Checkbox
                                            checked={selectedTrackingIds.has(tracking.id)}
                                            onCheckedChange={(checked) => {
                                              setSelectedTrackingIds((prev) => {
                                                const next = new Set(prev);
                                                if (checked) {
                                                  next.add(tracking.id);
                                                } else {
                                                  next.delete(tracking.id);
                                                }
                                                return next;
                                              });
                                            }}
                                            aria-label={`Seleccionar convenio de ${tracking.nombre_afiliado}`}
                                            className="mt-1"
                                          />
                                        )}
                                      <div className="min-w-0 flex-1">
                                        <p className="font-mono text-sm font-medium">{tracking.documento}</p>
                                        <p className="text-sm font-medium leading-snug">{tracking.nombre_afiliado}</p>
                                        <p className="text-xs text-muted-foreground break-all">{tracking.email_afiliado}</p>
                                      </div>
                                    </div>

                                    <div className="border-t pt-2">
                                      <p className="text-xs font-medium text-muted-foreground mb-1">Convenio</p>
                                      <p className="text-sm leading-snug">{tracking.nombre_convenio}</p>
                                    </div>

                                    <div className="border-t pt-2">
                                      <p className="text-xs font-medium text-muted-foreground mb-1">Estado envío y firma</p>
                                      {renderTrackingStatusCell(tracking)}
                                    </div>

                                    <div className="border-t pt-2">
                                      <p className="text-xs font-medium text-muted-foreground mb-1">Sede y envío</p>
                                      <p className="text-sm font-medium">{tracking.sede?.trim() ? tracking.sede : '—'}</p>
                                      <p className="text-sm tabular-nums text-muted-foreground mt-1">
                                        {formatDate(tracking.enviado_at)}
                                      </p>
                                      <p className="text-sm text-muted-foreground">
                                        Reintentos:{' '}
                                        <span className="tabular-nums font-semibold">{tracking.intentos}</span>
                                      </p>
                                    </div>

                                    <div className="border-t pt-2 flex flex-wrap gap-2">
                                      {autoSignEnabled &&
                                        can('document_signing.manage') &&
                                        isEligibleForReviewComplete(tracking) && (
                                          <Button
                                            variant="secondary"
                                            size="sm"
                                            className="h-8 shrink-0 px-2"
                                            onClick={() => handleOpenReviewForTracking(tracking)}
                                            aria-label="Revisar convenio"
                                          >
                                            <Eye className="h-4 w-4" />
                                          </Button>
                                        )}
                                      {autoSignEnabled &&
                                        can('document_signing.manage') &&
                                        isEligibleForPresidentSign(tracking) && (
                                          <Button
                                            variant="default"
                                            size="sm"
                                            className={cn('h-8 shrink-0 px-2', presidentSignButtonClassName)}
                                            onClick={() => void handleSignAsPresident(tracking)}
                                            disabled={isPresidentSigningProcessing(tracking) || isBulkSigning}
                                            aria-label="Firmar como presidente"
                                          >
                                            {isPresidentSigningProcessing(tracking) ? (
                                              <Loader2 className="h-4 w-4 animate-spin" />
                                            ) : (
                                              <PenLine className="h-4 w-4" />
                                            )}
                                            <span className="sr-only">
                                              {isPresidentSigningProcessing(tracking)
                                                ? 'Procesando firma...'
                                                : 'Firmar presidente'}
                                            </span>
                                          </Button>
                                        )}
                                      {can('document_signing.view') && (
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          className="h-8 gap-1.5 px-2.5"
                                          onClick={() => void handleOpenTrackingDetail(tracking)}
                                        >
                                          <Eye className="h-3.5 w-3.5" />
                                          Ver detalle
                                        </Button>
                                      )}
                                      {canResendTracking(tracking) && (
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          className="h-8 gap-1.5 px-2.5"
                                          onClick={() => handleOpenResendDialog(tracking)}
                                        >
                                          <RefreshCw className="h-3.5 w-3.5" />
                                          Reenviar
                                        </Button>
                                      )}
                                      {canRequestAffiliateResignTracking(tracking) && (
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          className="h-8 gap-1.5 px-2.5"
                                          onClick={() => {
                                            setTrackingToAffiliateResign(tracking);
                                            setAffiliateResignDialogOpen(true);
                                          }}
                                        >
                                          <FileSignature className="h-3.5 w-3.5" />
                                          Nueva firma afiliado
                                        </Button>
                                      )}
                                      {canInvalidateTracking(tracking) && (
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          className="h-8 gap-1.5 px-2.5 text-destructive"
                                          onClick={() => {
                                            setTrackingToInvalidate(tracking);
                                            setInvalidateDialogOpen(true);
                                          }}
                                        >
                                          <Ban className="h-3.5 w-3.5" />
                                          Invalidar
                                        </Button>
                                      )}
                                      {hasDownloadOptions && (
                                        <DropdownMenu>
                                          <DropdownMenuTrigger asChild>
                                            <Button variant="outline" size="sm" className="h-8 gap-1.5 px-2.5">
                                              <ExternalLink className="h-3.5 w-3.5" />
                                              Ver PDF
                                            </Button>
                                          </DropdownMenuTrigger>
                                          <DropdownMenuContent align="end" className="w-52">
                                            {canDownloadOriginal && (
                                              <DropdownMenuItem
                                                onClick={() => void handleDownloadConvenioOriginal(tracking)}
                                              >
                                                <FileDown className="mr-2 h-4 w-4" />
                                                Convenio original
                                              </DropdownMenuItem>
                                            )}
                                            {canDownloadSigned && (
                                              <DropdownMenuItem
                                                onClick={() => void handleDownloadConvenioFinal(tracking)}
                                              >
                                                <Download className="mr-2 h-4 w-4" />
                                                {signedDownloadCfg.label === 'Final'
                                                  ? 'Convenio final'
                                                  : 'Firmado afiliado'}
                                              </DropdownMenuItem>
                                            )}
                                          </DropdownMenuContent>
                                        </DropdownMenu>
                                      )}
                                    </div>
                                  </div>
                                </CardContent>
                              </Card>
                            );
                          })}
                        </div>

                        {historyData?.data && (
                          <DataPagination
                            currentPage={historyData.data.current_page}
                            totalPages={historyData.data.last_page}
                            totalItems={historyData.data.total}
                            itemsPerPage={historyData.data.per_page}
                            onPageChange={(page) =>
                              setHistoryFilters({ ...historyFilters, page })
                            }
                            onItemsPerPageChange={(perPage) =>
                              setHistoryFilters({ ...historyFilters, per_page: perPage, page: 1 })
                            }
                          />
                        )}
                      </>
                    )}
                    </TooltipProvider>
                  </CardContent>
                </Card>
              </TabsContent>
            )}

            {/* Tab: Crear Convenio */}
            {can('document_signing.manage') && (
              <TabsContent value="create" className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg sm:text-xl">Crear Nuevo Convenio</CardTitle>
                    <CardDescription className="text-sm">
                      Crea un convenio completamente nuevo pasando todos los datos y valores necesarios.
                      El sistema generará automáticamente el documento Word, lo convertirá a PDF y opcionalmente lo enviará por correo electrónico.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {/* Sección de Consulta de Afiliado */}
                    <div className="mb-8 p-4 sm:p-6 border-2 border-blue-200 rounded-lg bg-blue-50/50">
                      <div className="flex items-start gap-3 mb-4">
                        <div className="flex-shrink-0 p-2 bg-blue-100 rounded-full">
                          <Search className="h-5 w-5 text-blue-600" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-blue-900 mb-1">Consultar Datos del Afiliado</h3>
                          <p className="text-sm text-blue-800 mb-4">
                            Consulta los datos del afiliado para prediligenciar el formulario automáticamente. 
                            Si el afiliado existe en el sistema, se cargarán sus datos y el convenio activo.
                          </p>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="consultTipoDocumento" className="text-sm font-medium">
                            <IdCard className="h-4 w-4 inline mr-1" />
                            Tipo de Documento
                          </Label>
                          <Select
                            value={consultTipoDocumento}
                            onValueChange={setConsultTipoDocumento}
                            disabled={isConsulting}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="CC">Cédula de Ciudadanía (CC)</SelectItem>
                              <SelectItem value="CE">Cédula de Extranjería (CE)</SelectItem>
                              <SelectItem value="TI">Tarjeta de Identidad (TI)</SelectItem>
                              <SelectItem value="PT">Permiso por Protección Temporal (PT)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="consultDocumento" className="text-sm font-medium">
                            <Hash className="h-4 w-4 inline mr-1" />
                            Número de Documento
                          </Label>
                          <Input
                            id="consultDocumento"
                            placeholder="1234567890"
                            value={consultDocumento}
                            onChange={(e) => setConsultDocumento(e.target.value)}
                            disabled={isConsulting}
                            className="font-mono"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !isConsulting) {
                                e.preventDefault();
                                handleConsultAffiliate();
                              }
                            }}
                          />
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="consultFechaExpedicion" className="text-sm font-medium">
                            <Calendar className="h-4 w-4 inline mr-1" />
                            Fecha de Expedición
                          </Label>
                          <Input
                            id="consultFechaExpedicion"
                            type="date"
                            value={consultFechaExpedicion}
                            onChange={(e) => setConsultFechaExpedicion(e.target.value)}
                            disabled={isConsulting}
                            max={new Date().toISOString().split('T')[0]}
                          />
                        </div>
                        
                        <div className="space-y-2">
                          <Label className="text-sm font-medium opacity-0">Acción</Label>
                          <Button
                            type="button"
                            onClick={handleConsultAffiliate}
                            disabled={isConsulting || !consultDocumento.trim() || !consultFechaExpedicion}
                            className="w-full"
                            variant="default"
                          >
                            {isConsulting ? (
                              <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Consultando...
                              </>
                            ) : (
                              <>
                                <Search className="mr-2 h-4 w-4" />
                                Consultar
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                      
                      {consultedData && (
                        <div className={`mt-4 p-4 border rounded-lg ${
                          consultedData.afiliado.estado?.toUpperCase() === 'RETIRADO' || 
                          consultedData.afiliado.estado?.toUpperCase() === 'RETIRO'
                            ? 'bg-yellow-50 border-yellow-300' 
                            : 'bg-green-50 border-green-200'
                        }`}>
                          <div className="flex items-start gap-2">
                            <CheckCircle2 className={`h-5 w-5 mt-0.5 ${
                              consultedData.afiliado.estado?.toUpperCase() === 'RETIRADO' || 
                              consultedData.afiliado.estado?.toUpperCase() === 'RETIRO'
                                ? 'text-yellow-600' 
                                : 'text-green-600'
                            }`} />
                            <div className="flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-sm font-semibold text-gray-900">
                                  Datos consultados: {consultedData.afiliado.nombres} {consultedData.afiliado.apellidos}
                                </p>
                                {consultedData.afiliado.estado && (
                                  <Badge 
                                    variant={
                                      consultedData.afiliado.estado.toUpperCase() === 'RETIRADO' || 
                                      consultedData.afiliado.estado.toUpperCase() === 'RETIRO'
                                        ? 'destructive'
                                        : consultedData.afiliado.estado.toUpperCase() === 'ACTIVO'
                                        ? 'default'
                                        : 'secondary'
                                    }
                                    className={
                                      consultedData.afiliado.estado.toUpperCase() === 'RETIRADO' || 
                                      consultedData.afiliado.estado.toUpperCase() === 'RETIRO'
                                        ? 'bg-red-500 hover:bg-red-600'
                                        : ''
                                    }
                                  >
                                    {consultedData.afiliado.estado.toUpperCase()}
                                  </Badge>
                                )}
                              </div>
                              <p className={`text-xs mt-1 ${
                                consultedData.afiliado.estado?.toUpperCase() === 'RETIRADO' || 
                                consultedData.afiliado.estado?.toUpperCase() === 'RETIRO'
                                  ? 'text-yellow-800' 
                                  : 'text-green-700'
                              }`}>
                                El formulario ha sido prediligenciado con los datos encontrados. 
                                {consultedData.convenios.length > 0 && (
                                  <span> Se encontró {consultedData.convenios.length} convenio(s).</span>
                                )}
                                {(consultedData.afiliado.estado?.toUpperCase() === 'RETIRADO' || 
                                  consultedData.afiliado.estado?.toUpperCase() === 'RETIRO') && (
                                  <span className="block mt-1 font-semibold">
                                    ⚠️ Atención: Este afiliado está RETIRADO.
                                  </span>
                                )}
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setConsultedData(null);
                                setConsultDocumento('');
                                setConsultFechaExpedicion('');
                                createConvenioForm.reset();
                              }}
                              className={
                                consultedData.afiliado.estado?.toUpperCase() === 'RETIRADO' || 
                                consultedData.afiliado.estado?.toUpperCase() === 'RETIRO'
                                  ? 'text-yellow-700 hover:text-yellow-900'
                                  : 'text-green-700 hover:text-green-900'
                              }
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                    
                    <Separator className="my-6" />
                    
                    <Form {...createConvenioForm}>
                      <form onSubmit={createConvenioForm.handleSubmit(handleCreateConvenio)} className="space-y-8">
                        {/* Sección 1: Datos del Afiliado (Requeridos) */}
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 pb-2 border-b">
                            <User className="h-5 w-5 text-primary-prosalud" />
                            <h3 className="text-lg font-semibold">Datos del Afiliado</h3>
                            <Badge variant="destructive" className="ml-auto">Requerido</Badge>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <FormField
                              control={createConvenioForm.control}
                              name="numero_documento"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Número de Documento *</FormLabel>
                                  <FormControl>
                                    <Input placeholder="1234567890" {...field} className="font-mono" />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={createConvenioForm.control}
                              name="apellidos"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Apellidos *</FormLabel>
                                  <FormControl>
                                    <Input
                                      placeholder="APELLIDOS DEL AFILIADO"
                                      {...field}
                                      onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={createConvenioForm.control}
                              name="nombres"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Nombres *</FormLabel>
                                  <FormControl>
                                    <Input
                                      placeholder="NOMBRES DEL AFILIADO"
                                      {...field}
                                      onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={createConvenioForm.control}
                              name="fecha_nacimiento"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Fecha de Nacimiento *</FormLabel>
                                  <FormControl>
                                    <Input type="date" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={createConvenioForm.control}
                              name="lugar_nacimiento"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Lugar de Nacimiento *</FormLabel>
                                  <FormControl>
                                    <Input
                                      placeholder="CIUDAD, DEPARTAMENTO"
                                      {...field}
                                      onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={createConvenioForm.control}
                              name="celular"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Celular *</FormLabel>
                                  <FormControl>
                                    <Input placeholder="3000000000" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={createConvenioForm.control}
                              name="direccion"
                              render={({ field }) => (
                                <FormItem className="md:col-span-2">
                                  <FormLabel>Dirección *</FormLabel>
                                  <FormControl>
                                    <Input placeholder="Dirección de residencia" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>
                        </div>

                        <Separator />

                        {/* Sección 2: Datos del Convenio (Requeridos) */}
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 pb-2 border-b">
                            <Building2 className="h-5 w-5 text-primary-prosalud" />
                            <h3 className="text-lg font-semibold">Datos del Convenio</h3>
                            <Badge variant="destructive" className="ml-auto">Requerido</Badge>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                            <FormField
                              control={createConvenioForm.control}
                              name="proceso"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Proceso/Cargo *</FormLabel>
                                  <FormControl>
                                    <Input
                                      placeholder="Cargo o proceso"
                                      {...field}
                                      onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={createConvenioForm.control}
                              name="ciudad"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Ciudad *</FormLabel>
                                  <FormControl>
                                    <Input placeholder="Ciudad" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={createConvenioForm.control}
                              name="sede"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Sede *</FormLabel>
                                  <FormControl>
                                    <Input
                                      placeholder="Nombre de la sede"
                                      {...field}
                                      onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={createConvenioForm.control}
                              name="fecha_inicio"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Fecha de Inicio *</FormLabel>
                                  <FormControl>
                                    <Input type="date" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={createConvenioForm.control}
                              name="fecha_finalizacion"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Fecha de Finalización</FormLabel>
                                  <FormControl>
                                    <Input type="date" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>
                        </div>

                        <Separator />

                        {/* Sección 3: Compensación (Requerida) */}
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 pb-2 border-b">
                            <DollarSign className="h-5 w-5 text-primary-prosalud" />
                            <h3 className="text-lg font-semibold">Compensación</h3>
                            <Badge variant="destructive" className="ml-auto">Requerido</Badge>
                          </div>
                          
                          {/* Selector de tipo de compensación */}
                          <FormField
                            control={createConvenioForm.control}
                            name="tipo_compensacion"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Tipo de Compensación *</FormLabel>
                                <FormControl>
                                  <RadioGroup
                                    onValueChange={field.onChange}
                                    value={field.value}
                                    className="flex gap-6"
                                  >
                                    <div className="flex items-center space-x-2">
                                      <RadioGroupItem value="valores" id="compensacion-valores" />
                                      <label htmlFor="compensacion-valores" className="text-sm font-normal cursor-pointer">
                                        Valores Individuales
                                      </label>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                      <RadioGroupItem value="redactada" id="compensacion-redactada" />
                                      <label htmlFor="compensacion-redactada" className="text-sm font-normal cursor-pointer">
                                        Compensación Redactada
                                      </label>
                                    </div>
                                  </RadioGroup>
                                </FormControl>
                                <FormDescription>
                                  Selecciona si deseas ingresar la compensación como texto redactado o mediante valores individuales.
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          {/* Compensación Redactada */}
                          {tipoCompensacion === 'redactada' && (
                            <FormField
                              control={createConvenioForm.control}
                              name="compensacion_basica_redactada"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Compensación Básica Redactada *</FormLabel>
                                  <FormControl>
                                    <Textarea
                                      placeholder="Ingrese el texto completo de la compensación básica..."
                                      className="min-h-[120px]"
                                      {...field}
                                    />
                                  </FormControl>
                                  <FormDescription>
                                    Ingresa el texto completo de la compensación básica. El backend puede generarlo automáticamente si no se proporciona.
                                  </FormDescription>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          )}

                          {/* Valores Individuales - Agrupados */}
                          {tipoCompensacion === 'valores' && (
                            <div className="space-y-6">
                              {/* Grupo 1: Salarios y Auxilios Básicos */}
                              <div className="space-y-4 p-4 border rounded-lg bg-slate-50">
                                <h4 className="font-semibold text-sm text-slate-700 flex items-center gap-2">
                                  <DollarSign className="h-4 w-4" />
                                  Salarios y Auxilios Básicos
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="basico"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Salario Básico</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="auxilios"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Auxilios de compensación básica</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="manutencion"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Manutención</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="provisiones"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Provisiones</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="auxilio_especial"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Auxilio Especial</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                </div>
                              </div>

                              {/* Grupo 2: Horas y Valores por Hora */}
                              <div className="space-y-4 p-4 border rounded-lg bg-slate-50">
                                <h4 className="font-semibold text-sm text-slate-700 flex items-center gap-2">
                                  <Clock className="h-4 w-4" />
                                  Horas y Valores por Hora
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="horas"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Horas</FormLabel>
                                        <FormControl>
                                          <Input
                                            type="number"
                                            placeholder="0"
                                            {...field}
                                            onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
                                            value={field.value || ''}
                                          />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="valor_hora_diurna"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Valor Hora Diurna</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="valor_hora_nocturna"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Valor Hora Nocturna</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="valor_hora_diurna_festiva"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Valor Hora Diurna Festiva</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="valor_hora_nocturna_festiva"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Valor Hora Nocturna Festiva</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                </div>
                              </div>

                              {/* Grupo 3: Auxilios Especiales */}
                              <div className="space-y-4 p-4 border rounded-lg bg-slate-50">
                                <h4 className="font-semibold text-sm text-slate-700 flex items-center gap-2">
                                  <Mail className="h-4 w-4" />
                                  Auxilios Especiales
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="auxilio_de_transporte"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Auxilio de Transporte</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="auxilio_de_manutencion"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Auxilio de Manutención</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="auxilio_de_encierro"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Auxilio de Encierro</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="auxilio_de_rodamiento"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Auxilio de Rodamiento</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                </div>
                              </div>

                              {/* Grupo 4: Auxilios con Recargos */}
                              <div className="space-y-4 p-4 border rounded-lg bg-slate-50">
                                <h4 className="font-semibold text-sm text-slate-700 flex items-center gap-2">
                                  <AlertCircle className="h-4 w-4" />
                                  Auxilios con Recargos
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="valor_auxilio_diurno"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Valor Auxilio Recargo Diurno</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="valor_auxilio_recargo_nocturno"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Valor Auxilio Recargo Nocturno</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="valor_auxilio_recargo_festivo"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Valor Auxilio Recargo Festivo</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                  <FormField
                                    control={createConvenioForm.control}
                                    name="valor_auxilio_recargo_festivo_nocturno"
                                    render={({ field }) => (
                                      <FormItem>
                                        <FormLabel>Valor Auxilio Recargo Festivo Nocturno</FormLabel>
                                        <FormControl>
                                          <MoneyInput field={field} placeholder="0" />
                                        </FormControl>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                </div>
                              </div>

                              {/* Grupo 5: Techo (TEMPORALMENTE COMENTADO) */}
                              {/* <div className="space-y-4 p-4 border rounded-lg bg-slate-50">
                                <h4 className="font-semibold text-sm text-slate-700 flex items-center gap-2">
                                  <AlertCircle className="h-4 w-4" />
                                  Techo del Convenio
                                </h4>
                                <FormField
                                  control={createConvenioForm.control}
                                  name="tiene_techo"
                                  render={({ field }) => (
                                    <FormItem className="flex flex-col sm:flex-row sm:items-center sm:justify-between rounded-lg border p-3 sm:p-4 bg-white gap-3 sm:gap-0">
                                      <div className="space-y-0.5 flex-1">
                                        <FormLabel className="text-sm sm:text-base">El convenio tiene techo</FormLabel>
                                        <FormDescription>
                                          Un convenio con techo limita el pago proporcional a un monto máximo cuando se superan las horas base definidas.
                                        </FormDescription>
                                      </div>
                                      <FormControl>
                                        <Switch
                                          checked={field.value}
                                          onCheckedChange={field.onChange}
                                        />
                                      </FormControl>
                                    </FormItem>
                                  )}
                                />
                              </div> */}
                            </div>
                          )}
                        </div>

                        <Separator />

                        {/* Sección 4: Opciones (Opcional) */}
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 pb-2 border-b">
                            <Settings className="h-5 w-5 text-primary-prosalud" />
                            <h3 className="text-lg font-semibold">Opciones de Procesamiento</h3>
                            <Badge variant="secondary" className="ml-auto">Opcional</Badge>
                          </div>
                          <div className="space-y-4">
                            <FormField
                              control={createConvenioForm.control}
                              name="send_email"
                              render={({ field }) => (
                                <FormItem className="flex flex-col sm:flex-row sm:items-center sm:justify-between rounded-lg border p-3 sm:p-4 gap-3 sm:gap-0">
                                  <div className="space-y-0.5 flex-1">
                                    <FormLabel className="text-sm sm:text-base">Enviar por correo electrónico</FormLabel>
                                    <FormDescription className="text-xs sm:text-sm">
                                      Si está activado, el sistema enviará el convenio generado por correo electrónico al afiliado.
                                    </FormDescription>
                                  </div>
                                  <FormControl>
                                    <Switch
                                      checked={field.value}
                                      onCheckedChange={field.onChange}
                                    />
                                  </FormControl>
                                </FormItem>
                              )}
                            />
                            {createConvenioForm.watch('send_email') && (
                              <FormField
                                control={createConvenioForm.control}
                                name="email"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Correo Electrónico *</FormLabel>
                                    <FormControl>
                                      <Input
                                        type="email"
                                        placeholder="correo@ejemplo.com"
                                        {...field}
                                      />
                                    </FormControl>
                                    <FormDescription>
                                      El correo electrónico es requerido cuando se activa el envío por correo.
                                    </FormDescription>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            )}
                            <FormField
                              control={createConvenioForm.control}
                              name="download"
                              render={({ field }) => (
                                <FormItem className="flex flex-col sm:flex-row sm:items-center sm:justify-between rounded-lg border p-3 sm:p-4 gap-3 sm:gap-0">
                                  <div className="space-y-0.5 flex-1">
                                    <FormLabel className="text-sm sm:text-base">Abrir convenio generado</FormLabel>
                                    <FormDescription className="text-xs sm:text-sm">
                                      Si está activado, el sistema abrirá el convenio en una pestaña nueva cuando esté listo. De lo contrario, solo se generará en segundo plano.
                                    </FormDescription>
                                  </div>
                                  <FormControl>
                                    <Switch
                                      checked={field.value}
                                      onCheckedChange={field.onChange}
                                      disabled={isDownloadingConvenio || createConvenioMutation.isPending}
                                    />
                                  </FormControl>
                                </FormItem>
                              )}
                            />
                          </div>
                        </div>

                        <Separator />

                        {/* Botones de acción */}
                        <div className="flex flex-col sm:flex-row justify-end gap-3 sm:gap-4">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => createConvenioForm.reset()}
                            disabled={createConvenioMutation.isPending}
                          >
                            Limpiar Formulario
                          </Button>
                          <Button
                            type="submit"
                            disabled={createConvenioMutation.isPending}
                            size="lg"
                          >
                            {createConvenioMutation.isPending ? (
                              <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Generando convenio...
                              </>
                            ) : (
                              <>
                                <FilePlus className="mr-2 h-4 w-4" />
                                Generar Convenio
                              </>
                            )}
                          </Button>
                        </div>
                      </form>
                    </Form>
                  </CardContent>
                </Card>
              </TabsContent>
            )}

            {/* Tab: Importación Masiva */}
            {can('document_signing.manage') && (
              <TabsContent value="bulk-import" className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg sm:text-xl">Importación Masiva de Convenios</CardTitle>
                    <CardDescription className="text-sm">
                      Genere convenios desde Excel o suba PDFs pregenerados en un ZIP.
                      Use el interruptor para decidir si se envían correos al procesar; el seguimiento se hace desde el historial.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-3">
                      <Label className="text-base font-medium">Origen de importación</Label>
                      <RadioGroup
                        value={bulkImportMode}
                        onValueChange={(value) => {
                          setBulkImportMode(value as 'excel' | 'zip');
                          setSelectedFile(null);
                          setImportResult(null);
                          setImportZipResult(null);
                          const fileInput = document.getElementById('bulk-import-file') as HTMLInputElement;
                          if (fileInput) {
                            fileInput.value = '';
                          }
                        }}
                        className="grid gap-3 sm:grid-cols-2"
                      >
                        <div className="flex items-start space-x-3 rounded-lg border p-4">
                          <RadioGroupItem value="excel" id="bulk-import-excel" className="mt-1" />
                          <Label htmlFor="bulk-import-excel" className="cursor-pointer space-y-1">
                            <span className="block font-medium">Excel (generación automática)</span>
                            <span className="block text-sm text-muted-foreground">
                              La plataforma genera los PDFs desde la plantilla Word.
                            </span>
                          </Label>
                        </div>
                        <div className="flex items-start space-x-3 rounded-lg border p-4">
                          <RadioGroupItem value="zip" id="bulk-import-zip" className="mt-1" />
                          <Label htmlFor="bulk-import-zip" className="cursor-pointer space-y-1">
                            <span className="block font-medium">ZIP de PDFs pregenerados</span>
                            <span className="block text-sm text-muted-foreground">
                              ProSalud genera los PDFs manualmente y la plataforma los almacena y envía.
                            </span>
                          </Label>
                        </div>
                      </RadioGroup>
                    </div>

                    {bulkImportMode === 'excel' && (
                    <>
                    {/* Paso 1: Descargar plantilla */}
                    <div className="p-4 sm:p-6 border-2 border-blue-200 rounded-lg bg-blue-50/50">
                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0 p-2 bg-blue-100 rounded-full">
                          <Download className="h-5 w-5 text-blue-600" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-blue-900 mb-2">Paso 1: Descargar Plantilla</h3>
                          <p className="text-sm text-blue-800 mb-4">
                            Descarga el archivo Excel con todas las columnas necesarias para crear convenios masivamente.
                            La plantilla incluye ejemplos y descripciones para cada campo.
                          </p>
                          <Button
                            type="button"
                            onClick={handleDownloadTemplate}
                            disabled={isDownloadingTemplate}
                            variant="default"
                          >
                            {isDownloadingTemplate ? (
                              <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Descargando...
                              </>
                            ) : (
                              <>
                                <Download className="mr-2 h-4 w-4" />
                                Descargar Plantilla Excel
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </div>

                    <Separator />
                    </>
                    )}

                    {bulkImportMode === 'zip' && (
                      <div className="p-4 sm:p-6 border-2 border-amber-200 rounded-lg bg-amber-50/50">
                        <div className="flex items-start gap-4">
                          <div className="flex-shrink-0 p-2 bg-amber-100 rounded-full">
                            <FileText className="h-5 w-5 text-amber-700" />
                          </div>
                          <div className="flex-1 space-y-2">
                            <h3 className="font-semibold text-amber-900">Formato de nombres en el ZIP</h3>
                            <p className="text-sm text-amber-800">
                              Cada PDF debe nombrarse así:
                              <code className="mx-1 rounded bg-amber-100 px-1.5 py-0.5 text-xs">
                                SEDE - APELLIDOS NOMBRES - DOCUMENTO.pdf
                              </code>
                            </p>
                            <p className="text-sm text-amber-800">
                              Ejemplo: <strong>BELLO - ACEVEDO MONTOYA LUISA FERNANDA - 1035228093.pdf</strong>
                            </p>
                            <p className="text-sm text-amber-800">
                              El correo del afiliado se consulta por número de documento (ProSanet). Máximo 50MB y 200 PDFs por ZIP.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Paso 2: Subir archivo */}
                    <div className="space-y-4">
                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0 p-2 bg-green-100 rounded-full">
                          <Upload className="h-5 w-5 text-green-600" />
                        </div>
                        <div className="flex-1 space-y-4">
                          <div>
                            <h3 className="font-semibold text-green-900 mb-2">
                              {bulkImportMode === 'excel' ? 'Paso 2: Importar Archivo Excel' : 'Subir ZIP de PDFs'}
                            </h3>
                            <p className="text-sm text-green-800 mb-4">
                              {bulkImportMode === 'excel'
                                ? 'Selecciona el archivo Excel completado (.xlsx o .xls, máx. 10MB).'
                                : 'Selecciona un archivo .zip con los PDFs pregenerados (máx. 50MB).'}
                            </p>
                          </div>
                          
                          <div className="space-y-4">
                            <div>
                              <Label htmlFor="bulk-import-file" className="text-base font-medium">
                                {bulkImportMode === 'excel' ? 'Archivo Excel *' : 'Archivo ZIP *'}
                              </Label>
                              <Input
                                id="bulk-import-file"
                                type="file"
                                accept={bulkImportMode === 'excel' ? '.xlsx,.xls' : '.zip'}
                                onChange={handleFileChange}
                                disabled={importBulkMutation.isPending || importZipMutation.isPending}
                                className="mt-2"
                              />
                              {selectedFile && (
                                <div className="mt-2 p-3 bg-slate-50 rounded-md border border-slate-200">
                                  <div className="flex items-center gap-2">
                                    <FileSpreadsheet className="h-4 w-4 text-slate-600" />
                                    <span className="text-sm font-medium text-slate-900">{selectedFile.name}</span>
                                    <span className="text-xs text-slate-500">
                                      ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                                    </span>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        setSelectedFile(null);
                                        const fileInput = document.getElementById('bulk-import-file') as HTMLInputElement;
                                        if (fileInput) {
                                          fileInput.value = '';
                                        }
                                      }}
                                      className="ml-auto h-6 w-6 p-0"
                                    >
                                      <X className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between rounded-lg border p-3 sm:p-4 bg-slate-50 gap-3 sm:gap-0">
                              <div className="space-y-0.5 flex-1">
                                <Label className="text-sm sm:text-base">Enviar correos al procesar</Label>
                                <p className="text-xs sm:text-sm text-muted-foreground">
                                  {isTestDeliveryMode
                                    ? 'Modo TEST habilitado: al importar se te preguntará si es una prueba (correos a tu usuario, marcados como TEST) o real (correos a cada afiliado).'
                                    : 'Si está activado, se generará el PDF y se enviará el correo a cada afiliado de forma asíncrona.'}
                                </p>
                              </div>
                              <Switch
                                checked={bulkSendEmail}
                                onCheckedChange={setBulkSendEmail}
                                disabled={importBulkMutation.isPending || importZipMutation.isPending}
                              />
                            </div>

                            <Button
                              type="button"
                              onClick={handleImportBulk}
                              disabled={!selectedFile || importBulkMutation.isPending || importZipMutation.isPending}
                              size="lg"
                              className="w-full"
                            >
                              {(importBulkMutation.isPending || importZipMutation.isPending) ? (
                                <>
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                  Procesando importación...
                                </>
                              ) : (
                                <>
                                  <Upload className="mr-2 h-4 w-4" />
                                  {bulkImportMode === 'zip'
                                    ? bulkSendEmail
                                      ? 'Importar PDFs y enviar'
                                      : 'Importar PDFs (sin enviar)'
                                    : bulkSendEmail
                                      ? 'Importar, generar y enviar'
                                      : 'Importar y generar PDFs'}
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Resultados de la importación */}
                    {importResult && (
                      <>
                        <Separator />
                        <div className="space-y-4">
                          <h3 className="font-semibold text-lg">Resultados de la Importación</h3>
                          
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                            <Card>
                              <CardContent className="pt-6">
                                <div className="text-center">
                                  <div className="text-2xl font-bold text-blue-600">
                                    {importResult.data.procesados}
                                  </div>
                                  <div className="text-sm text-muted-foreground mt-1">
                                    Filas Procesadas
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                            
                            <Card>
                              <CardContent className="pt-6">
                                <div className="text-center">
                                  <div className="text-2xl font-bold text-green-600">
                                    {importResult.data.exitosos}
                                  </div>
                                  <div className="text-sm text-muted-foreground mt-1">
                                    Exitosos
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                            
                            <Card>
                              <CardContent className="pt-6">
                                <div className="text-center">
                                  <div className="text-2xl font-bold text-red-600">
                                    {importResult.data.errores}
                                  </div>
                                  <div className="text-sm text-muted-foreground mt-1">
                                    Errores
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                            
                            <Card>
                              <CardContent className="pt-6">
                                <div className="text-center">
                                  <div className="text-2xl font-bold text-slate-600">
                                    {importResult.data.filas_vacias}
                                  </div>
                                  <div className="text-sm text-muted-foreground mt-1">
                                    Filas Vacías
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          </div>

                          {importResult.data.errors && importResult.data.errors.length > 0 && (
                            <Card className="border-red-200 bg-red-50">
                              <CardHeader>
                                <CardTitle className="text-red-900 flex items-center gap-2">
                                  <AlertCircle className="h-5 w-5" />
                                  Errores por Fila
                                </CardTitle>
                              </CardHeader>
                              <CardContent>
                                <ul className="space-y-2">
                                  {importResult.data.errors.map((error, index) => (
                                    <li key={index} className="text-sm text-red-800">
                                      • {error}
                                    </li>
                                  ))}
                                </ul>
                                <p className="text-sm text-red-700 mt-4">
                                  Corrige estos errores en el archivo Excel y vuelve a importar.
                                </p>
                              </CardContent>
                            </Card>
                          )}

                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-4 bg-blue-50 border border-blue-200 rounded-lg">
                            <p className="text-sm text-blue-900">
                              <strong>Nota:</strong> Los convenios se están generando de forma asíncrona en segundo plano.
                              Puedes consultar el historial para ver el estado de los convenios generados.
                            </p>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="shrink-0 border-blue-300 bg-white hover:bg-blue-100"
                              onClick={() => {
                                setActiveTab('history');
                                void refetchHistory();
                              }}
                            >
                              <History className="h-4 w-4 mr-2" />
                              Ver historial
                            </Button>
                          </div>
                        </div>
                      </>
                    )}

                    {importZipResult && (
                      <>
                        <Separator />
                        <div className="space-y-4">
                          <h3 className="font-semibold text-lg">Resultados del ZIP</h3>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                            <Card>
                              <CardContent className="pt-6">
                                <div className="text-center">
                                  <div className="text-2xl font-bold text-green-600">
                                    {importZipResult.data.validos}
                                  </div>
                                  <div className="text-sm text-muted-foreground mt-1">
                                    PDFs recibidos
                                  </div>
                                </div>
                              </CardContent>
                            </Card>

                            <Card>
                              <CardContent className="pt-6">
                                <div className="text-center">
                                  <div className="text-2xl font-bold text-red-600">
                                    {importZipResult.data.rechazados}
                                  </div>
                                  <div className="text-sm text-muted-foreground mt-1">
                                    Rechazados
                                  </div>
                                </div>
                              </CardContent>
                            </Card>

                            <Card>
                              <CardContent className="pt-6">
                                <div className="text-center">
                                  <div className="text-xs font-mono text-slate-600 break-all px-2">
                                    {importZipResult.data.batch_id}
                                  </div>
                                  <div className="text-sm text-muted-foreground mt-1">
                                    Lote
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          </div>

                          {importZipResult.data.rejected.length > 0 && (
                            <Card className="border-red-200 bg-red-50">
                              <CardHeader>
                                <CardTitle className="text-red-900 flex items-center gap-2">
                                  <AlertCircle className="h-5 w-5" />
                                  Archivos rechazados
                                </CardTitle>
                              </CardHeader>
                              <CardContent>
                                <ul className="space-y-2">
                                  {importZipResult.data.rejected.map((item, index) => (
                                    <li key={index} className="text-sm text-red-800">
                                      • <strong>{item.entry}</strong>: {item.reason}
                                    </li>
                                  ))}
                                </ul>
                              </CardContent>
                            </Card>
                          )}

                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-4 bg-blue-50 border border-blue-200 rounded-lg">
                            <p className="text-sm text-blue-900">
                              <strong>Nota:</strong>{' '}
                              {importZipResult.data.send_email
                                ? 'Los correos aún no se han enviado. Cada convenio aparece en el historial como «Pendiente» y pasa a «Enviado» cuando sale su correo. Si siguen en «Pendiente» después de unos minutos, avise a soporte.'
                                : 'Los convenios aparecen en el historial como «Pendiente» mientras se guardan; después podrá reenviarlos desde allí.'}
                            </p>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="shrink-0 border-blue-300 bg-white hover:bg-blue-100"
                              onClick={() => {
                                setActiveTab('history');
                                void refetchHistory();
                              }}
                            >
                              <History className="h-4 w-4 mr-2" />
                              Ver historial
                            </Button>
                          </div>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            )}

            {/* Tab: Estadísticas (Manual) */}
            {can('document_signing.view') && (
              <TabsContent value="statistics" className="min-w-0 space-y-6">
                <Card className="min-w-0 overflow-hidden">
                  <CardHeader className="p-4 sm:p-6">
                    <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 space-y-1">
                        <CardTitle className="text-lg sm:text-xl">Estadísticas de Envíos Manuales</CardTitle>
                        <CardDescription className="break-words">
                          Totales del {periodoFilter === CONVENIO_PERIODO_TODOS
                            ? 'historial completo'
                            : convenioPeriodoLabel(periodoFilter).toLowerCase()}
                          . El rango de fechas es opcional y se cruza con el semestre seleccionado.
                        </CardDescription>
                      </div>
                      <div className="flex min-w-0 w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
                        <Input
                          type="date"
                          aria-label="Fecha desde"
                          value={statsFilters.fecha_desde || ''}
                          onChange={(e) =>
                            setStatsFilters({ ...statsFilters, fecha_desde: e.target.value || undefined })
                          }
                          className="w-full sm:w-[11rem]"
                        />
                        <Input
                          type="date"
                          aria-label="Fecha hasta"
                          value={statsFilters.fecha_hasta || ''}
                          onChange={(e) =>
                            setStatsFilters({ ...statsFilters, fecha_hasta: e.target.value || undefined })
                          }
                          className="w-full sm:w-[11rem]"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void handleRefreshStats()}
                          disabled={isRefreshingStats}
                          className="gap-1.5"
                        >
                          {isRefreshingStats ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <RefreshCw className="h-4 w-4" />
                          )}
                          {isRefreshingStats ? 'Actualizando...' : 'Actualizar'}
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="min-w-0 p-4 sm:p-6 sm:pt-0">
                    {isLoadingStats ? (
                      <div className="text-center py-8">
                        <Loader2 className="h-8 w-8 animate-spin mx-auto text-gray-400" />
                        <p className="text-gray-500 mt-2">Cargando estadísticas...</p>
                      </div>
                    ) : statsData?.data ? (
                      <div className="min-w-0 space-y-6">
                        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                          <Card className="min-w-0 overflow-hidden border-slate-200">
                            <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-2">
                              <CardTitle className="text-base flex items-center gap-2">
                                <Mail className="h-4 w-4 shrink-0 text-slate-600" />
                                Estado del correo
                              </CardTitle>
                              <CardDescription className="break-words">
                                Indica si el sistema ya despachó el mensaje con el PDF. Los fallidos suelen requerir
                                corrección o reintento desde el historial.
                              </CardDescription>
                            </CardHeader>
                            <CardContent className="min-w-0 space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
                              {statsData.data.total > 0 && (
                                <div className="space-y-2">
                                  <div className="flex min-w-0 flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                                    <span className="min-w-0 break-words text-muted-foreground">Correos enviados con éxito</span>
                                    <span className="shrink-0 font-medium tabular-nums">
                                      {statsEmailSuccessPct.toFixed(1)}%
                                    </span>
                                  </div>
                                  <Progress value={statsEmailSuccessPct} className="h-2" />
                                  <p className="break-words text-xs text-muted-foreground">
                                    {statsData.data.sent} de {statsData.data.total} registros en el periodo tienen estado
                                    &quot;Enviado&quot;.
                                  </p>
                                </div>
                              )}
                              <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
                                <div className="min-w-0 rounded-lg border bg-slate-50/80 p-2.5 sm:p-3 dark:bg-slate-900/40">
                                  <p className="text-xs text-muted-foreground">Total registros</p>
                                  <p className="text-xl font-semibold tabular-nums">{statsData.data.total}</p>
                                </div>
                                <div className="min-w-0 rounded-lg border bg-blue-50/80 p-2.5 sm:p-3 dark:bg-blue-950/30">
                                  <p className="text-xs text-muted-foreground">Enviados hoy</p>
                                  <p className="text-xl font-semibold tabular-nums text-blue-700 dark:text-blue-300">
                                    {statsData.data.sent_today}
                                  </p>
                                </div>
                                <div className="min-w-0 rounded-lg border bg-amber-50/80 p-2.5 sm:p-3 dark:bg-amber-950/30">
                                  <p className="text-xs text-muted-foreground">Pendiente envío</p>
                                  <p className="text-xl font-semibold tabular-nums text-amber-800 dark:text-amber-200">
                                    {statsData.data.pending}
                                  </p>
                                </div>
                                <div className="min-w-0 rounded-lg border bg-red-50/80 p-2.5 sm:p-3 dark:bg-red-950/30">
                                  <p className="text-xs text-muted-foreground">Fallido</p>
                                  <p className="text-xl font-semibold tabular-nums text-red-700 dark:text-red-300">
                                    {statsData.data.failed}
                                  </p>
                                </div>
                              </div>
                            </CardContent>
                          </Card>

                          {digitalSigningEnabled && (
                            <Card className="min-w-0 overflow-hidden border-slate-200">
                              <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-2">
                                <CardTitle className="text-base flex items-center gap-2">
                                  <FileSignature className="h-4 w-4 shrink-0 text-slate-600" />
                                  Firma digital del afiliado
                                </CardTitle>
                                <CardDescription className="break-words">
                                  Solo aplica a envíos con enlace de firma. &quot;Firmado&quot; y &quot;Completado&quot; indican que el
                                  afiliado ya firmó o que el flujo quedó cerrado con PDF final.
                                </CardDescription>
                              </CardHeader>
                              <CardContent className="min-w-0 space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
                                {statsData.data.signing && (
                                  <>
                                    {statsData.data.signing_derived &&
                                      statsData.data.signing.pendiente_firma +
                                        statsData.data.signing.firmado_afiliado +
                                        statsData.data.signing.completado >
                                        0 && (
                                        <div className="space-y-2">
                                          <div className="flex min-w-0 flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                                            <span className="min-w-0 break-words text-muted-foreground">
                                              Firmados o finalizados frente a pendientes de firma
                                            </span>
                                            <span className="shrink-0 font-medium tabular-nums">
                                              {statsSigningProgressPct.toFixed(1)}%
                                            </span>
                                          </div>
                                          <Progress
                                            value={statsSigningProgressPct}
                                            className="h-2.5 bg-amber-100 dark:bg-amber-950/50"
                                            indicatorClassName="bg-emerald-600 dark:bg-emerald-500"
                                          />
                                          <p className="break-words text-xs text-muted-foreground">
                                            {statsData.data.signing_derived.firmados_afiliado_o_finalizados} con firma del
                                            afiliado o proceso cerrado; {statsData.data.signing_derived.pendientes_firma}{' '}
                                            aún esperan la firma en el visor.
                                          </p>
                                        </div>
                                      )}
                                    <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
                                      <div className="min-w-0 rounded-lg border bg-amber-50/80 p-2.5 sm:p-3 dark:bg-amber-950/30">
                                        <p className="text-xs text-muted-foreground">Pendiente firma</p>
                                        <p className="text-xl font-semibold tabular-nums text-amber-800 dark:text-amber-200">
                                          {statsData.data.signing.pendiente_firma}
                                        </p>
                                      </div>
                                      <div className="min-w-0 rounded-lg border bg-sky-50/80 p-2.5 sm:p-3 dark:bg-sky-950/30">
                                        <p className="text-xs text-muted-foreground">Firmado afiliado</p>
                                        <p className="text-xl font-semibold tabular-nums text-sky-800 dark:text-sky-200">
                                          {statsData.data.signing.firmado_afiliado}
                                        </p>
                                      </div>
                                      <div className="min-w-0 rounded-lg border bg-emerald-50/80 p-2.5 sm:p-3 dark:bg-emerald-950/30 sm:col-span-2 lg:col-span-1">
                                        <p className="text-xs text-muted-foreground">Completado</p>
                                        <p className="text-xl font-semibold tabular-nums text-emerald-800 dark:text-emerald-200">
                                          {statsData.data.signing.completado}
                                        </p>
                                      </div>
                                    </div>
                                  </>
                                )}
                                {!statsData.data.signing && (
                                  <p className="text-sm text-muted-foreground">
                                    No hay datos de firma digital en este periodo.
                                  </p>
                                )}
                              </CardContent>
                            </Card>
                          )}
                        </div>

                        {digitalSigningEnabled && statsData.data.satisfaction && (
                          <Card className="min-w-0 overflow-hidden border-slate-200">
                            <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-2">
                              <CardTitle className="text-base flex items-center gap-2">
                                <Star className="h-4 w-4 shrink-0 text-amber-500" />
                                Satisfacción del proceso de firma
                              </CardTitle>
                              <CardDescription className="break-words">
                                Puntuación de 1 a 5 que el afiliado deja después de enviar el convenio. Pulse una
                                calificación para ver quiénes la dieron en el historial.
                              </CardDescription>
                            </CardHeader>
                            <CardContent className="min-w-0 space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
                              <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
                                <div className="min-w-0 rounded-lg border bg-amber-50/80 p-2.5 sm:p-3 dark:bg-amber-950/30">
                                  <p className="text-xs text-muted-foreground">Promedio</p>
                                  <p className="text-xl font-semibold tabular-nums text-amber-800 dark:text-amber-200">
                                    {statsData.data.satisfaction.average != null
                                      ? statsData.data.satisfaction.average.toFixed(1)
                                      : '—'}
                                  </p>
                                  <p className="text-xs text-muted-foreground">sobre 5</p>
                                </div>
                                <div className="min-w-0 rounded-lg border bg-slate-50/80 p-2.5 sm:p-3 dark:bg-slate-900/40">
                                  <p className="text-xs text-muted-foreground">Calificaciones</p>
                                  <p className="text-xl font-semibold tabular-nums">
                                    {statsData.data.satisfaction.ratings_count}
                                  </p>
                                </div>
                                <div className="min-w-0 rounded-lg border bg-sky-50/80 p-2.5 sm:p-3 dark:bg-sky-950/30">
                                  <p className="text-xs text-muted-foreground">Elegibles (ya firmaron)</p>
                                  <p className="text-xl font-semibold tabular-nums text-sky-800 dark:text-sky-200">
                                    {statsData.data.satisfaction.eligible_count}
                                  </p>
                                </div>
                                <div className="min-w-0 rounded-lg border bg-emerald-50/80 p-2.5 sm:p-3 dark:bg-emerald-950/30">
                                  <p className="text-xs text-muted-foreground">Tasa de respuesta</p>
                                  <p className="text-xl font-semibold tabular-nums text-emerald-800 dark:text-emerald-200">
                                    {statsData.data.satisfaction.response_rate != null
                                      ? `${statsData.data.satisfaction.response_rate.toFixed(1)}%`
                                      : '—'}
                                  </p>
                                </div>
                              </div>
                              {statsData.data.satisfaction.ratings_count > 0 && (
                                <div className="space-y-2">
                                  {([5, 4, 3, 2, 1] as const).map((score) => {
                                    const count = statsData.data.satisfaction?.distribution[score] ?? 0;
                                    const total = statsData.data.satisfaction?.ratings_count ?? 0;
                                    const pct = total > 0 ? (count / total) * 100 : 0;
                                    return (
                                      <button
                                        key={score}
                                        type="button"
                                        className="flex w-full min-w-0 flex-col gap-2 rounded-md px-1 py-2 text-left hover:bg-muted/60 sm:grid sm:grid-cols-[minmax(0,7.5rem)_1fr_2.5rem] sm:items-center sm:gap-3"
                                        aria-label={`Ver convenios calificados con ${score}`}
                                        onClick={() => {
                                          setHistoryFilters((previous) => ({
                                            ...previous,
                                            calificacion: String(score) as EmailHistoryCalificacionFiltro,
                                            page: 1,
                                          }));
                                          setActiveTab('history');
                                        }}
                                      >
                                        <span className="text-xs text-muted-foreground">
                                          {score} · {SATISFACTION_SCORE_LABELS[score]}
                                        </span>
                                        <Progress value={pct} className="h-2" />
                                        <span className="text-right text-xs tabular-nums text-muted-foreground">
                                          {count}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                              {statsData.data.satisfaction.ratings_count === 0 && (
                                <p className="text-sm text-muted-foreground">
                                  Aún no hay calificaciones en este periodo.
                                </p>
                              )}
                            </CardContent>
                          </Card>
                        )}

                        {/* Firma automática del presidente */}
                        {autoSignEnabled && statsData.data.signing && (
                          <Card className="min-w-0 overflow-hidden border-slate-200">
                            <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-2">
                              <CardTitle className="text-base flex items-center gap-2">
                                <PenLine className="h-4 w-4 shrink-0 text-slate-600" />
                                Firma automática del presidente
                              </CardTitle>
                              <CardDescription className="break-words">
                                Estado de la segunda etapa de firma. &quot;Completado&quot; indica que el documento tiene ambas firmas
                                y el proceso está cerrado.
                              </CardDescription>
                            </CardHeader>
                            <CardContent className="min-w-0 p-4 pt-0 sm:p-6 sm:pt-0">
                              <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
                                <div className="rounded-lg border bg-sky-50/80 p-3 dark:bg-sky-950/30">
                                  <p className="text-xs text-muted-foreground">Pend. firma presidente</p>
                                  <p className="text-xl font-semibold tabular-nums text-sky-800 dark:text-sky-200">
                                    {statsData.data.signing_derived?.por_firmar_presidente ?? 0}
                                  </p>
                                </div>
                                <div className="rounded-lg border bg-violet-50/80 p-3 dark:bg-violet-950/30">
                                  <p className="text-xs text-muted-foreground">Firmando presidente</p>
                                  <p className="text-xl font-semibold tabular-nums text-violet-800 dark:text-violet-200">
                                    {statsData.data.signing?.firmando_presidente ?? 0}
                                  </p>
                                </div>
                                <div className="rounded-lg border bg-red-50/80 p-3 dark:bg-red-950/30">
                                  <p className="text-xs text-muted-foreground">Error firma presidente</p>
                                  <p className="text-xl font-semibold tabular-nums text-red-700 dark:text-red-300">
                                    {statsData.data.signing?.error_firma_presidente ?? 0}
                                  </p>
                                </div>
                                <div className="rounded-lg border bg-emerald-50/80 p-3 dark:bg-emerald-950/30">
                                  <p className="text-xs text-muted-foreground">Completado (ambas firmas)</p>
                                  <p className="text-xl font-semibold tabular-nums text-emerald-800 dark:text-emerald-200">
                                    {statsData.data.signing?.completado ?? 0}
                                  </p>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        )}

                        {statsData.data.by_sede && statsData.data.by_sede.length > 0 && (
                          <Card className="min-w-0 overflow-hidden">
                            <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-2">
                              <CardTitle className="text-base flex items-center gap-2">
                                <Building2 className="h-4 w-4 shrink-0 text-slate-600" />
                                Por sede u hospital
                              </CardTitle>
                              <CardDescription className="break-words">
                                Agrupa los mismos registros del periodo según el campo sede guardado en el tracking (hasta
                                50 sedes con más volumen).
                              </CardDescription>
                            </CardHeader>
                            <CardContent className="min-w-0 overflow-x-auto p-4 pt-0 sm:p-6 sm:pt-0">
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Sede / hospital</TableHead>
                                    <TableHead className="text-right w-24">Total</TableHead>
                                    {digitalSigningEnabled && (
                                      <>
                                        <TableHead className="text-right w-28">Pend. firma</TableHead>
                                        <TableHead className="text-right w-28">Firmado</TableHead>
                                        <TableHead className="text-right min-w-[5.5rem] whitespace-nowrap">% Firmado</TableHead>
                                        <TableHead className="text-right w-28">Completado</TableHead>
                                        <TableHead className="text-right w-28">Satisfacción</TableHead>
                                      </>
                                    )}
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {statsData.data.by_sede.map((row) => (
                                    <TableRow key={row.sede}>
                                      <TableCell className="max-w-[220px] truncate font-medium" title={row.sede}>
                                        {row.sede}
                                      </TableCell>
                                      <TableCell className="text-right tabular-nums">{row.total}</TableCell>
                                      {digitalSigningEnabled && (
                                        <>
                                          <TableCell className="text-right tabular-nums text-amber-700 dark:text-amber-300">
                                            {row.pendiente_firma ?? 0}
                                          </TableCell>
                                          <TableCell className="text-right tabular-nums text-sky-700 dark:text-sky-300">
                                            {row.firmado_afiliado ?? 0}
                                          </TableCell>
                                          <TableCell className="text-right tabular-nums text-muted-foreground">
                                            {row.total > 0
                                              ? `${(((row.firmado_afiliado ?? 0) / row.total) * 100).toFixed(1)}%`
                                              : '—'}
                                          </TableCell>
                                          <TableCell className="text-right tabular-nums text-emerald-700 dark:text-emerald-300">
                                            {row.completado ?? 0}
                                          </TableCell>
                                          <TableCell className="text-right tabular-nums">
                                            {row.satisfaction_count
                                              ? `${(row.satisfaction_average ?? 0).toFixed(1)} (${row.satisfaction_count})`
                                              : '—'}
                                          </TableCell>
                                        </>
                                      )}
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </CardContent>
                          </Card>
                        )}

                        {chartData && chartData.statusData.length > 0 && (
                          <div className={`grid min-w-0 grid-cols-1 gap-4 sm:gap-6 ${digitalSigningEnabled ? 'lg:grid-cols-2' : ''}`}>
                            <Card className="min-w-0 overflow-hidden">
                              <CardHeader>
                                <CardTitle className="text-lg">Correo: proporción por estado</CardTitle>
                                <CardDescription>Distribución de pendiente, enviado y fallido.</CardDescription>
                              </CardHeader>
                              <CardContent>
                                <ChartContainer config={chartConfig} className="h-[280px] w-full">
                                  <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                      <Pie
                                        data={chartData.statusData}
                                        cx="50%"
                                        cy="50%"
                                        labelLine={false}
                                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
                                        outerRadius={88}
                                        fill="#8884d8"
                                        dataKey="cantidad"
                                      >
                                        {chartData.statusData.map((entry, index) => (
                                          <Cell key={`cell-mail-${index}`} fill={entry.color} />
                                        ))}
                                      </Pie>
                                      <ChartTooltip content={<ChartTooltipContent />} />
                                      <Legend />
                                    </PieChart>
                                  </ResponsiveContainer>
                                </ChartContainer>
                              </CardContent>
                            </Card>

                            {digitalSigningEnabled && (
                              signingChartData ? (
                                <Card className="min-w-0 overflow-hidden">
                                  <CardHeader>
                                    <CardTitle className="text-lg">Firma digital: proporción por estado</CardTitle>
                                    <CardDescription>
                                      Pendiente de firma, firmado por afiliado y completado entre registros con flujo de
                                      firma.
                                    </CardDescription>
                                  </CardHeader>
                                  <CardContent>
                                    <ChartContainer config={chartConfig} className="h-[280px] w-full">
                                      <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                          <Pie
                                            data={signingChartData}
                                            cx="50%"
                                            cy="50%"
                                            labelLine={false}
                                            label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
                                            outerRadius={88}
                                            fill="#8884d8"
                                            dataKey="cantidad"
                                          >
                                            {signingChartData.map((entry, index) => (
                                              <Cell key={`cell-sign-${index}`} fill={entry.color} />
                                            ))}
                                          </Pie>
                                          <ChartTooltip content={<ChartTooltipContent />} />
                                          <Legend />
                                        </PieChart>
                                      </ResponsiveContainer>
                                    </ChartContainer>
                                  </CardContent>
                                </Card>
                              ) : (
                                <Card className="flex items-center justify-center min-h-[200px]">
                                  <CardContent className="text-center text-sm text-muted-foreground py-8">
                                    No hay conteos de firma digital distintos de cero en este periodo.
                                  </CardContent>
                                </Card>
                              )
                            )}
                          </div>
                        )}

                        <ConvenioManagementStatistics
                          processTimes={statsData.data.process_times}
                          management={statsData.data.management}
                        />
                      </div>
                    ) : (
                      <div className="text-center py-8">
                        <BarChart3 className="h-12 w-12 mx-auto text-gray-400" />
                        <p className="text-gray-500 mt-2">No hay estadísticas disponibles</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            )}
          </Tabs>

          <Dialog open={trackingDetailOpen} onOpenChange={setTrackingDetailOpen}>
            <DialogContent className="w-[95vw] max-w-5xl lg:max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
              <DialogHeader>
                <DialogTitle>Detalle del convenio</DialogTitle>
                <DialogDescription>
                  Datos registrados al generar el convenio. Útil para confirmar si hubo un error de captura o del sistema.
                </DialogDescription>
              </DialogHeader>

              {isLoadingTrackingDetail ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Cargando detalle...</p>
                </div>
              ) : trackingDetail ? (
                <div className="space-y-4 overflow-y-auto pr-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
                    <div>
                      <span className="font-semibold text-muted-foreground">ID de registro</span>
                      <p className="font-mono">{trackingDetail.tracking.id}</p>
                    </div>
                    <div>
                      <span className="font-semibold text-muted-foreground">Documento</span>
                      <p className="font-mono">{trackingDetail.tracking.documento}</p>
                    </div>
                      <div>
                        <span className="font-semibold text-muted-foreground">Estado envío y firma</span>
                        <div className="mt-1">
                          <TooltipProvider delayDuration={300}>
                            {renderTrackingStatusCell(trackingDetail.tracking)}
                          </TooltipProvider>
                        </div>
                        {trackingDetail.tracking.signing_estado === 'rechazado' && trackingDetail.tracking.motivo_rechazo && (
                          <p className="mt-2 text-sm text-destructive">{trackingDetail.tracking.motivo_rechazo}</p>
                        )}
                      </div>
                    <div>
                      <span className="font-semibold text-muted-foreground">Afiliado</span>
                      <p>{trackingDetail.tracking.nombre_afiliado}</p>
                    </div>
                    <div>
                      <span className="font-semibold text-muted-foreground">Convenio</span>
                      <p>{trackingDetail.tracking.nombre_convenio}</p>
                    </div>
                    <div>
                      <span className="font-semibold text-muted-foreground">Archivo</span>
                      <p className="break-all text-xs">{trackingDetail.tracking.nombre_archivo}</p>
                    </div>
                    <div className="col-span-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <span className="font-semibold text-muted-foreground">Creado</span>
                        <p>{formatDate(trackingDetail.tracking.created_at)}</p>
                      </div>
                      <div>
                        <span className="font-semibold text-muted-foreground">Generado por</span>
                        {trackingDetail.generated_by ? (
                          <p>
                            {trackingDetail.generated_by.name}{' '}
                            <span className="text-muted-foreground">({trackingDetail.generated_by.email})</span>
                          </p>
                        ) : (
                          <p className="text-muted-foreground">—</p>
                        )}
                      </div>
                      <div className="rounded-md border bg-amber-50/60 px-3 py-3 dark:bg-amber-950/20 sm:col-span-2 lg:col-span-1">
                        <span className="font-semibold text-muted-foreground">Satisfacción del proceso de firma</span>
                        {trackingDetail.tracking.signing_satisfaction_score != null ? (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <SatisfactionStars score={trackingDetail.tracking.signing_satisfaction_score} />
                            <p>
                              {trackingDetail.tracking.signing_satisfaction_score}/5
                              {' · '}
                              {SATISFACTION_SCORE_LABELS[trackingDetail.tracking.signing_satisfaction_score] ?? 'Calificación'}
                            </p>
                            {trackingDetail.tracking.signing_satisfaction_rated_at && (
                              <p className="text-muted-foreground">
                                {formatDate(trackingDetail.tracking.signing_satisfaction_rated_at)}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="mt-1 text-muted-foreground">El afiliado aún no calificó este proceso.</p>
                        )}
                      </div>
                    </div>
                    {trackingDetailSendError && (
                      <div className="col-span-full rounded-md border border-red-200 bg-red-50 p-3">
                        <span className="font-semibold text-red-800">Error del sistema</span>
                        <p className="text-sm text-red-700 mt-1 whitespace-pre-wrap">{trackingDetailSendError}</p>
                      </div>
                    )}
                    {(trackingDetail.president_sign_requested_by ||
                      trackingDetail.completed_by ||
                      (trackingDetail.activities?.length ?? 0) > 0) && (
                      <ConvenioActivityTimeline
                        presidentSignRequestedBy={trackingDetail.president_sign_requested_by}
                        completedBy={trackingDetail.completed_by}
                        completedAt={trackingDetail.tracking.completed_at ?? null}
                        activities={trackingDetail.activities}
                      />
                    )}
                  </div>

                  <Separator />

                  <div>
                    <h3 className="text-sm font-semibold mb-3">Datos de generación</h3>
                    {trackingDetail.convenio_data_fields.length > 0 ? (
                      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
                        {trackingDetail.convenio_data_fields.map((field) => (
                          <div key={field.key} className="min-w-0 rounded-md border bg-slate-50 px-2.5 py-2 sm:px-3">
                            <p className="text-xs font-medium text-muted-foreground">{field.label}</p>
                            <p className="text-sm break-words whitespace-pre-wrap">{String(field.value)}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No hay datos de generación guardados para este registro (puede ser un envío anterior a esta funcionalidad).
                      </p>
                    )}
                  </div>

                  {trackingDetail.integrity && (
                    <>
                      <Separator />
                      <div>
                        <h3 className="text-sm font-semibold mb-3">Integridad y trazabilidad</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
                          <div>
                            <span className="font-semibold text-muted-foreground">Estado de integridad</span>
                            <p>{trackingDetail.integrity.text_integrity_label ?? '—'}</p>
                          </div>
                          <div>
                            <span className="font-semibold text-muted-foreground">Firmado afiliado</span>
                            <p>{trackingDetail.integrity.firmado_afiliado_at ? formatDate(trackingDetail.integrity.firmado_afiliado_at) : '—'}</p>
                          </div>
                          <div>
                            <span className="font-semibold text-muted-foreground">IP de firma</span>
                            <p className="font-mono text-xs break-all">{trackingDetail.integrity.signed_ip ?? '—'}</p>
                          </div>
                          <div className="col-span-full">
                            <span className="font-semibold text-muted-foreground">User-Agent</span>
                            <p className="text-xs break-all text-muted-foreground">{trackingDetail.integrity.signed_user_agent ?? '—'}</p>
                          </div>
                          <div className="col-span-full">
                            <span className="font-semibold text-muted-foreground">SHA-256 original</span>
                            <p className="font-mono text-xs break-all">{trackingDetail.integrity.pdf_original_sha256 ?? '—'}</p>
                          </div>
                          <div className="col-span-full">
                            <span className="font-semibold text-muted-foreground">SHA-256 firmado afiliado</span>
                            <p className="font-mono text-xs break-all">{trackingDetail.integrity.pdf_firmado_afiliado_sha256 ?? '—'}</p>
                          </div>
                          <div>
                            <span className="font-semibold text-muted-foreground">Términos y condiciones</span>
                            {trackingDetail.integrity.terms_accepted_at ? (
                              <p className="text-green-700">Aceptados el {formatDate(trackingDetail.integrity.terms_accepted_at)}</p>
                            ) : (
                              <p className="text-muted-foreground">—</p>
                            )}
                          </div>
                        </div>

                        {trackingDetail.integrity.signing_audit_log && (
                          <div className="mt-4 space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                              <div>
                                <span className="font-semibold text-muted-foreground">Método de firma</span>
                                <p>
                                  {trackingDetail.integrity.signing_audit_log.summary.signatureMethodLabel
                                    ?? (trackingDetail.integrity.signing_audit_log.summary.signatureMethod === 'draw'
                                      ? 'Dibujada'
                                      : trackingDetail.integrity.signing_audit_log.summary.signatureMethod === 'upload'
                                        ? 'Imagen subida'
                                        : 'No registrado')}
                                </p>
                              </div>
                              <div>
                                <span className="font-semibold text-muted-foreground">Página de firma</span>
                                <p>
                                  {trackingDetail.integrity.signing_audit_log.summary.signaturePage != null
                                    ? `Página ${trackingDetail.integrity.signing_audit_log.summary.signaturePage}`
                                    : 'No registrada'}
                                </p>
                              </div>
                              <div>
                                <span className="font-semibold text-muted-foreground">Sesión</span>
                                <p className="font-mono text-xs break-all">{trackingDetail.integrity.signing_audit_log.sessionId}</p>
                              </div>
                              <div>
                                <span className="font-semibold text-muted-foreground">Inicio sesión</span>
                                <p>{formatDate(trackingDetail.integrity.signing_audit_log.startedAt)}</p>
                              </div>
                            </div>

                            <div>
                              <span className="text-sm font-semibold">Bitácora del visor</span>
                              <div className="mt-2 max-h-48 overflow-y-auto rounded-md border">
                                {trackingDetail.integrity.signing_audit_log.events.length === 0 ? (
                                  <p className="px-3 py-2 text-xs text-muted-foreground">
                                    No hay eventos registrados para esta firma.
                                  </p>
                                ) : (
                                  <ul className="divide-y text-xs">
                                    {trackingDetail.integrity.signing_audit_log.events.map((event) => (
                                      <li key={event.id} className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                                        <span>
                                          <span className="font-medium">{auditEventLabel(event)}</span>
                                          {event.detail ? (
                                            <span className="ml-1 text-muted-foreground">· {event.detail}</span>
                                          ) : null}
                                        </span>
                                        <span className="text-muted-foreground tabular-nums">{formatDate(event.timestamp)}</span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ) : null}

              <DialogFooter>
                <Button variant="outline" onClick={() => setTrackingDetailOpen(false)}>
                  Cerrar
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={retryFailedDialogOpen} onOpenChange={setRetryFailedDialogOpen}>
            <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Reintentar convenios fallidos</DialogTitle>
                <DialogDescription>
                  Seleccione uno o más días con envíos fallidos. Solo se reintentarán los registros de esos días.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                {isTestDeliveryMode && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900 break-words">
                    Cada registro conserva su tipo: los fallidos de <strong>prueba (TEST)</strong> se reintentan hacia tu usuario y los <strong>reales</strong> hacia los afiliados.
                  </div>
                )}
                {failedEmailDays.length === 0 ? (
                  <p className="text-muted-foreground">No hay envíos fallidos para reintentar.</p>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <Label className="text-sm font-medium">Días con envíos fallidos</Label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-auto px-2 py-1 text-xs"
                        onClick={() =>
                          setSelectedRetryDates(
                            selectedRetryDates.length === failedEmailDays.length
                              ? []
                              : failedEmailDays.map((day) => day.fecha),
                          )
                        }
                      >
                        {selectedRetryDates.length === failedEmailDays.length
                          ? 'Quitar selección'
                          : 'Seleccionar todos'}
                      </Button>
                    </div>
                    <div className="max-h-64 space-y-1 overflow-y-auto rounded-md border p-2">
                      {failedEmailDays.map((day) => {
                        const checkboxId = `retry-failed-day-${day.fecha}`;
                        const isSelected = selectedRetryDates.includes(day.fecha);

                        return (
                          <label
                            key={day.fecha}
                            htmlFor={checkboxId}
                            className="group flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-accent hover:text-accent-foreground"
                          >
                            <Checkbox
                              id={checkboxId}
                              checked={isSelected}
                              onCheckedChange={() => toggleRetryDate(day.fecha)}
                            />
                            <span className="flex min-w-0 flex-1 flex-col">
                              <span className="font-medium capitalize">
                                {formatFailedEmailDayLabel(day.fecha)}
                              </span>
                              <span className="text-xs text-muted-foreground group-hover:text-accent-foreground/80">
                                {day.total} {day.total === 1 ? 'envío fallido' : 'envíos fallidos'}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    <p className="text-muted-foreground">
                      {selectedRetryDates.length === 0
                        ? 'Seleccione al menos un día para continuar.'
                        : `Se encolarán ${selectedRetryFailedCount} ${selectedRetryFailedCount === 1 ? 'convenio' : 'convenios'} de ${selectedRetryDates.length} ${selectedRetryDates.length === 1 ? 'día' : 'días'}.`}
                    </p>
                  </>
                )}
                <p className="text-muted-foreground">
                  Los envíos respetan el límite por minuto. Los registros pasan a pendiente y se
                  actualizan en el historial a medida que se envían.
                </p>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setRetryFailedDialogOpen(false)}
                  disabled={isRetryingFailed}
                >
                  Cancelar
                </Button>
                <Button
                  className="gap-1.5"
                  onClick={() => void handleRetryFailedEmails()}
                  disabled={isRetryingFailed || selectedRetryDates.length === 0}
                >
                  {isRetryingFailed ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Encolar reintentos
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Modal de confirmación para reenvío */}
          <Dialog open={resendDialogOpen} onOpenChange={setResendDialogOpen}>
            <DialogContent className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Confirmar Reenvío de Correo</DialogTitle>
                <DialogDescription>
                  ¿Estás seguro de que deseas reenviar el correo de convenio?
                </DialogDescription>
              </DialogHeader>
              {selectedTrackingInfo && (
                <div className="space-y-4 py-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="font-semibold">Documento:</span>
                      <p className="font-mono">{selectedTrackingInfo.documento}</p>
                    </div>
                    <div>
                      <span className="font-semibold">Afiliado:</span>
                      <p>{selectedTrackingInfo.nombre_afiliado}</p>
                    </div>
                    <div>
                      <span className="font-semibold">Correo actual:</span>
                      <p className="break-all">{selectedTrackingInfo.email_afiliado}</p>
                    </div>
                    <div>
                      <span className="font-semibold">Convenio:</span>
                      <p className="truncate" title={selectedTrackingInfo.nombre_convenio}>
                        {selectedTrackingInfo.nombre_convenio}
                      </p>
                    </div>
                    <div>
                      <span className="font-semibold">Estado actual:</span>
                      <div className="flex flex-wrap gap-1">
                        {getManualStatusBadge(selectedTrackingInfo.estado)}
                        {(selectedTrackingInfo.is_test || selectedTrackingInfo.estado === 'verificacion') && getTestBadge()}
                      </div>
                    </div>
                    <div>
                      <span className="font-semibold">Reintentos:</span>
                      <p>{selectedTrackingInfo.intentos}</p>
                    </div>
                  </div>

                  {(selectedTrackingInfo.is_test || selectedTrackingInfo.estado === 'verificacion') ? (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 break-words">
                      Registro de <strong>prueba (TEST)</strong>: el correo llegará a tu usuario, nunca al afiliado. El correo indicado abajo no se usa.
                    </div>
                  ) : isTestDeliveryMode ? (
                    <div className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm break-words">
                      Registro <strong>real</strong>: el correo llegará al afiliado (o al correo indicado abajo), igual que en producción.
                    </div>
                  ) : null}

                  <div className="border-t pt-4 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="resendEmail">Correo Electrónico (Opcional)</Label>
                      <Input
                        id="resendEmail"
                        type="email"
                        placeholder="email@ejemplo.com"
                        value={resendEmail}
                        onChange={(e) => setResendEmail(e.target.value)}
                        className="font-mono text-sm"
                      />
                      <p className="text-xs text-gray-500">
                        {selectedTrackingInfo.email_afiliado 
                          ? `Correo actual: ${selectedTrackingInfo.email_afiliado}. Puedes cambiarlo si lo deseas.`
                          : 'Si no proporcionas un correo, se usará el email del afiliado en la base de datos o el del registro original.'}
                      </p>
                    </div>
                    <p className="text-xs text-gray-500">
                      El asunto del correo se genera automáticamente con la fecha y hora de envío para que no se agrupe con envíos anteriores.
                    </p>
                  </div>
                </div>
              )}
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setResendDialogOpen(false);
                    setSelectedTrackingId(null);
                    setSelectedTrackingInfo(null);
                    setResendEmail('');
                  }}
                  disabled={isResending}
                >
                  Cancelar
                </Button>
                <Button
                  onClick={handleConfirmResend}
                  disabled={isResending}
                >
                  {isResending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Reenviando...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Confirmar Reenvío
                    </>
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <ConvenioTestOrRealDialog
            open={pendingDeliveryChoice !== null && pendingDeliveryChoice.kind !== 'bulk_resend'}
            actionLabel={
              pendingDeliveryChoice?.kind === 'create'
                ? `Vas a generar y enviar el convenio de ${pendingDeliveryChoice.data.numero_documento} - ${pendingDeliveryChoice.data.nombres} ${pendingDeliveryChoice.data.apellidos}`.trim()
                : bulkImportMode === 'zip'
                  ? `Vas a importar los PDFs del ZIP${bulkSendEmail ? ' y enviarlos' : ''}`
                  : 'Vas a importar, generar y enviar los convenios del Excel'
            }
            realRecipientLabel={
              pendingDeliveryChoice?.kind === 'create' && pendingDeliveryChoice.data.email
                ? pendingDeliveryChoice.data.email
                : 'cada afiliado'
            }
            sendsEmail={pendingDeliveryChoice?.kind === 'create' ? true : bulkSendEmail}
            onOpenChange={(open) => {
              if (!open) {
                setPendingDeliveryChoice(null);
              }
            }}
            onConfirm={(isTest) => {
              const pending = pendingDeliveryChoice;
              setPendingDeliveryChoice(null);
              if (pending?.kind === 'create') {
                submitCreateConvenio(pending.data, isTest);
              } else if (pending?.kind === 'import') {
                submitImportBulk(isTest);
              }
            }}
          />
          <Dialog
            open={pendingDeliveryChoice?.kind === 'bulk_resend'}
            onOpenChange={(open) => {
              if (!open) {
                setPendingDeliveryChoice(null);
              }
            }}
          >
            <DialogContent className="w-[95vw] max-w-md">
              <DialogHeader>
                <DialogTitle>Confirmar reenvío</DialogTitle>
                <DialogDescription>
                  El modo TEST está habilitado, pero los reenvíos respetan el tipo de cada registro.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2 text-sm">
                <p>
                  <strong>{resendSelectedRealCount}</strong> registro{resendSelectedRealCount !== 1 ? 's' : ''}{' '}
                  <strong>real{resendSelectedRealCount !== 1 ? 'es' : ''}</strong>: el correo llegará al afiliado.
                </p>
                {resendEligibleSelectedIds.length - resendSelectedRealCount > 0 && (
                  <p>
                    <strong>{resendEligibleSelectedIds.length - resendSelectedRealCount}</strong> de prueba (TEST): el correo llegará a tu usuario.
                  </p>
                )}
              </div>
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={() => setPendingDeliveryChoice(null)}>
                  Cancelar
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setPendingDeliveryChoice(null);
                    void submitBulkResend();
                  }}
                >
                  Reenviar ({resendEligibleSelectedIds.length})
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <ExportConvenioHistoryDialog
            open={exportDialogOpen}
            onOpenChange={setExportDialogOpen}
            digitalSigningEnabled={digitalSigningEnabled}
            initialFilters={{ ...historyFilters, periodo: periodoFilter }}
            availablePeriodos={availablePeriodos}
          />
          <PresidentSignCampaignDialog
            open={campaignDialogOpen}
            onOpenChange={setCampaignDialogOpen}
            onStarted={handleCampaignStarted}
          />
          <AlertDialog
            open={confirmBulkCompleteReviewOpen}
            onOpenChange={(open) => {
              if (!isBulkCompletingReview) {
                setConfirmBulkCompleteReviewOpen(open);
              }
            }}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Completar revisión de los seleccionados</AlertDialogTitle>
                <AlertDialogDescription>
                  Se marcarán {reviewCompleteEligibleSelectedIds.length} convenio(s) como completados y se enviará
                  el correo del convenio firmado a cada afiliado, sin revisarlos uno a uno. Esta acción no se puede
                  deshacer. ¿Desea continuar?
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={isBulkCompletingReview}>Cancelar</AlertDialogCancel>
                <Button
                  disabled={isBulkCompletingReview || reviewCompleteEligibleSelectedIds.length === 0}
                  onClick={() => void handleBulkCompleteReview()}
                  className="gap-1.5"
                >
                  {isBulkCompletingReview && <Loader2 className="h-4 w-4 animate-spin" />}
                  Completar {reviewCompleteEligibleSelectedIds.length} convenio(s)
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <ConvenioReviewDialog
            open={reviewDialogOpen}
            onOpenChange={setReviewDialogOpen}
            batchId={reviewBatchId}
            initialTrackings={reviewInitialTrackings}
            onUpdated={() => void refetchHistory()}
          />
          {CONVENIO_DUPLICATE_IMPORT_CHECK_ENABLED && (
            <ImportDuplicateConfirmDialog
              open={duplicateImportOpen}
              conflicts={duplicateConflicts}
              isSubmitting={importBulkMutation.isPending || importZipMutation.isPending}
              onOpenChange={setDuplicateImportOpen}
              onConfirm={handleConfirmDuplicateImport}
            />
          )}
          <InvalidateConvenioDialog
            open={invalidateDialogOpen}
            tracking={trackingToInvalidate}
            isSubmitting={invalidateMutation.isPending}
            onOpenChange={(open) => {
              setInvalidateDialogOpen(open);
              if (!open) {
                setTrackingToInvalidate(null);
              }
            }}
            onConfirm={(reason) => {
              if (!trackingToInvalidate) {
                return;
              }
              invalidateMutation.mutate({ trackingId: trackingToInvalidate.id, reason });
            }}
          />
          <RequestAffiliateResignDialog
            open={affiliateResignDialogOpen}
            tracking={trackingToAffiliateResign}
            isSubmitting={affiliateResignMutation.isPending}
            onOpenChange={(open) => {
              setAffiliateResignDialogOpen(open);
              if (!open) {
                setTrackingToAffiliateResign(null);
              }
            }}
            onConfirm={() => {
              if (!trackingToAffiliateResign) {
                return;
              }
              affiliateResignMutation.mutate(trackingToAffiliateResign.id);
            }}
          />
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminDocumentSigningPage;
