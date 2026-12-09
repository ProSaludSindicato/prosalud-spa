import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Clock, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type {
  ConvenioManagementMetrics,
  ConvenioProcessTimeMetric,
  ConvenioProcessTimes,
} from '@/services/conveniosManualService';

interface ConvenioManagementStatisticsProps {
  processTimes?: ConvenioProcessTimes | null;
  management?: ConvenioManagementMetrics;
}

const PROCESS_STEPS: Array<{ key: keyof ConvenioProcessTimes; label: string; hint: string }> = [
  { key: 'envio_a_firma_afiliado', label: 'Envío → firma del afiliado', hint: 'Cuánto tarda el afiliado en firmar' },
  {
    key: 'firma_afiliado_a_firma_presidente',
    label: 'Firma afiliado → firma presidente',
    hint: 'Cuánto tarda la gestión en lanzar la firma del presidente',
  },
  {
    key: 'firma_presidente_a_completado',
    label: 'Firma presidente → completado',
    hint: 'Cuánto tarda la revisión final',
  },
  { key: 'envio_a_completado', label: 'Envío → completado', hint: 'Duración total del proceso' },
];

function formatDuration(hours: number | null): string {
  if (hours === null) {
    return '—';
  }

  if (hours < 1) {
    return `${Math.round(hours * 60)} min`;
  }

  if (hours < 48) {
    return `${hours.toFixed(1)} h`;
  }

  return `${(hours / 24).toFixed(1)} días`;
}

function formatDateTime(value: string | null): string {
  if (!value) {
    return '—';
  }

  try {
    return format(new Date(value), 'd MMM yyyy, h:mm a', { locale: es });
  } catch {
    return value;
  }
}

function ProcessStep({ label, hint, metric }: { label: string; hint: string; metric: ConvenioProcessTimeMetric }) {
  return (
    <div className="rounded-md border p-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{formatDuration(metric.average_hours)}</p>
      <p className="text-xs text-muted-foreground">
        {hint} · {metric.count} convenio(s)
      </p>
    </div>
  );
}

export default function ConvenioManagementStatistics({ processTimes, management }: ConvenioManagementStatisticsProps) {
  const users = management?.users ?? [];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {processTimes && (
        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-slate-600" />
              Tiempos del proceso
            </CardTitle>
            <CardDescription>
              Promedio entre etapas para los convenios del periodo que ya pasaron por ambas etapas.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 p-4 pt-0 sm:grid-cols-2 sm:p-6 sm:pt-0 xl:grid-cols-4">
            {PROCESS_STEPS.map((step) => (
              <ProcessStep key={step.key} label={step.label} hint={step.hint} metric={processTimes[step.key]} />
            ))}
          </CardContent>
        </Card>
      )}

      {management && (
        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 shrink-0 text-slate-600" />
              Gestión por usuario
            </CardTitle>
            <CardDescription className="break-words">
              Trabajo de cada usuario sobre los convenios del periodo: {management.president_sign_batches} lote(s) de
              firma del presidente
              {management.average_batch_size !== null
                ? `, con ${management.average_batch_size} convenios en promedio`
                : ''}
              . El detalle individual / en bloque y los rechazos se registran desde{' '}
              {management.activity_tracking_since
                ? formatDateTime(management.activity_tracking_since)
                : 'la activación de la trazabilidad'}
              .
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0 overflow-x-auto p-4 pt-0 sm:p-6 sm:pt-0">
            {users.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">No hay actividad de usuarios en este periodo.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Usuario</TableHead>
                    <TableHead className="text-right whitespace-nowrap">Generados</TableHead>
                    <TableHead className="text-right whitespace-nowrap">Firma presidente</TableHead>
                    <TableHead className="text-right whitespace-nowrap">Completados</TableHead>
                    <TableHead className="text-right whitespace-nowrap">Individual / bloque</TableHead>
                    <TableHead className="text-right whitespace-nowrap">Rechazados</TableHead>
                    <TableHead className="text-right whitespace-nowrap">Revisión promedio</TableHead>
                    <TableHead className="whitespace-nowrap">Última actividad</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((row) => (
                    <TableRow key={row.user.id}>
                      <TableCell className="max-w-[240px]">
                        <p className="truncate font-medium" title={row.user.name}>
                          {row.user.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground" title={row.user.email}>
                          {row.user.email}
                        </p>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{row.generated}</TableCell>
                      <TableCell className="text-right tabular-nums">{row.president_sign_requested}</TableCell>
                      <TableCell className="text-right tabular-nums text-emerald-700 dark:text-emerald-300">
                        {row.completed}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {row.completed_individual} / {row.completed_bulk}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-red-700 dark:text-red-300">
                        {row.review_rejected}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatDuration(row.average_review_hours)}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatDateTime(row.last_activity_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
