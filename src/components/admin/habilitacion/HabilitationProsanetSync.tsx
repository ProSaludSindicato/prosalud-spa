import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import { getHabilitationErrorMessage, habilitationAdminApi } from '@/services/habilitationApi';
import { formatDateTime } from '@/components/habilitacion/habilitationLabels';
import type { HabilitationProsanetLookup, HabilitationSyncStatus } from '@/types/habilitation';

const POLL_INTERVAL_MS = 5000;

const isInProgress = (status: HabilitationSyncStatus | null) => status?.status === 'queued' || status?.status === 'running';

const lastRunLabel = (status: HabilitationSyncStatus): string => {
  const origin = status.trigger === 'manual' ? `manual${status.requested_by ? ` por ${status.requested_by}` : ''}` : 'programada';
  return `Última sincronización: ${formatDateTime(status.finished_at ?? status.started_at)} (${origin})`;
};

interface HabilitationSyncControlProps {
  /** Se llama cuando termina una sincronización iniciada o vista desde aquí, para recargar la lista. */
  onSynced: () => void;
}

/**
 * Estado de la sincronización con ProSanet y botón discreto para lanzarla a mano
 * (cuando falló la programada o se necesita actualizar antes de la siguiente).
 */
export const HabilitationSyncControl: React.FC<HabilitationSyncControlProps> = ({ onSynced }) => {
  const { can } = useAuth();
  const [status, setStatus] = useState<HabilitationSyncStatus | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const wasInProgress = useRef(false);
  const onSyncedRef = useRef(onSynced);
  onSyncedRef.current = onSynced;

  const refresh = useCallback(async () => {
    try {
      setStatus(await habilitationAdminApi.getSyncStatus());
    } catch {
      setStatus(null);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (isInProgress(status)) {
      wasInProgress.current = true;
      const timer = setTimeout(refresh, POLL_INTERVAL_MS);
      return () => clearTimeout(timer);
    }
    if (wasInProgress.current && status) {
      wasInProgress.current = false;
      if (status.status === 'completed') {
        toast.success(`Sincronización terminada: ${status.affiliates ?? 0} afiliados, ${status.expirations ?? 0} vencimientos.`);
        onSyncedRef.current();
      } else if (status.status === 'failed') {
        toast.error('La sincronización con ProSanet falló. Intenta nuevamente más tarde.');
      }
    }
    return undefined;
  }, [status, refresh]);

  const start = async () => {
    if (!window.confirm('Se consultarán en ProSanet todos los afiliados con sus cursos y pólizas. Puede tardar unos minutos. ¿Continuar?')) return;
    setIsStarting(true);
    try {
      setStatus(await habilitationAdminApi.startSync());
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible iniciar la sincronización.'));
      refresh();
    } finally {
      setIsStarting(false);
    }
  };

  if (!status) return null;

  const inProgress = isInProgress(status);

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
      {inProgress ? (
        <span className="inline-flex items-center gap-1.5 text-primary-prosalud">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Sincronizando con ProSanet…
        </span>
      ) : status.status === 'failed' ? (
        <span className="inline-flex items-center gap-1.5 text-red-700" title={status.error ?? undefined}>
          <AlertTriangle className="h-3.5 w-3.5" />
          La última sincronización falló el {formatDateTime(status.finished_at)}
        </span>
      ) : status.status === 'completed' ? (
        <span>{lastRunLabel(status)}</span>
      ) : (
        <span>Aún no se ha hecho una sincronización completa.</span>
      )}
      {can('habilitation.manage') && !inProgress && (
        <button
          type="button"
          onClick={start}
          disabled={isStarting}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-slate-500 underline-offset-2 hover:bg-slate-100 hover:text-slate-800 hover:underline disabled:opacity-50"
        >
          <RefreshCw className={cn('h-3 w-3', isStarting && 'animate-spin')} />
          Sincronizar ahora
        </button>
      )}
    </div>
  );
};

/** Aviso del resultado de consultar en ProSanet un documento buscado que no estaba en la copia local. */
export const ProsanetLookupNotice: React.FC<{ lookup: HabilitationProsanetLookup | null }> = ({ lookup }) => {
  if (!lookup) return null;

  const variants = {
    synced: { icon: CheckCircle2, className: 'text-emerald-700', text: 'No estaba en la copia local; se consultó en ProSanet y se agregó.' },
    not_found: { icon: Info, className: 'text-slate-600', text: 'Ese documento no está registrado en ProSanet.' },
    unavailable: { icon: AlertTriangle, className: 'text-amber-700', text: 'No se pudo consultar ProSanet en este momento. Intenta nuevamente más tarde.' },
    inactive: { icon: Info, className: 'text-slate-600', text: 'Ese afiliado no tiene convenio activo en ProSanet; no se incluye en cumplimiento, vencimientos ni recordatorios.' },
  } as const;
  const { icon: Icon, className, text } = variants[lookup.status];

  return (
    <p className={cn('flex items-center gap-1.5 text-xs', className)}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {text}
    </p>
  );
};
