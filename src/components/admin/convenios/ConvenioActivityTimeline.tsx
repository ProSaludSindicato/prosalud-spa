import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Badge } from '@/components/ui/badge';
import type {
  ConvenioActivityUser,
  ConvenioTrackingActivity,
} from '@/services/conveniosManualService';

interface ConvenioActivityTimelineProps {
  presidentSignRequestedBy?: ConvenioActivityUser | null;
  completedBy?: ConvenioActivityUser | null;
  completedAt?: string | null;
  activities?: ConvenioTrackingActivity[];
}

const ACTION_DOT_CLASS: Record<string, string> = {
  completed: 'bg-emerald-500',
  auto_completed: 'bg-amber-500',
  completed_by_command: 'bg-amber-500',
  review_rejected: 'bg-red-500',
  president_sign_failed: 'bg-red-500',
  complete_failed: 'bg-red-500',
  president_signed: 'bg-sky-500',
  president_sign_requested: 'bg-slate-400',
};

function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }

  try {
    return format(new Date(value), "d MMM yyyy, h:mm:ss a", { locale: es });
  } catch {
    return value;
  }
}

function UserLine({ user }: { user: ConvenioActivityUser | null | undefined }) {
  if (!user) {
    return <p className="text-muted-foreground">—</p>;
  }

  return (
    <p>
      {user.name} <span className="text-muted-foreground">({user.email})</span>
    </p>
  );
}

function activityActor(activity: ConvenioTrackingActivity): string {
  if (activity.user) {
    return activity.user.name;
  }

  if (activity.source === 'console') {
    return 'Consola del servidor';
  }

  return 'Sistema';
}

export default function ConvenioActivityTimeline({
  presidentSignRequestedBy,
  completedBy,
  completedAt,
  activities = [],
}: ConvenioActivityTimelineProps) {
  return (
    <div className="col-span-full space-y-3 rounded-md border p-3">
      <span className="font-semibold text-muted-foreground">Trazabilidad de la firma del presidente</span>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <span className="text-xs font-medium text-muted-foreground">Firma del presidente solicitada por</span>
          <UserLine user={presidentSignRequestedBy} />
        </div>
        <div>
          <span className="text-xs font-medium text-muted-foreground">Completado por</span>
          <UserLine user={completedBy} />
        </div>
        <div>
          <span className="text-xs font-medium text-muted-foreground">Completado el</span>
          <p>{formatDateTime(completedAt)}</p>
        </div>
      </div>

      {activities.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Sin actividad registrada. El registro detallado aplica a las acciones hechas desde la activación de la
          trazabilidad.
        </p>
      ) : (
        <ol className="flex flex-col gap-3 border-l pl-4">
          {activities.map((activity) => (
            <li key={activity.id} className="relative flex flex-col gap-0.5">
              <span
                className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ${
                  ACTION_DOT_CLASS[activity.action] ?? 'bg-slate-400'
                }`}
              />
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{activity.label}</span>
                <Badge variant="outline" className="text-[10px] font-normal">
                  {activity.source_label}
                </Badge>
                {activity.president_sign_batch_id != null && (
                  <Badge variant="secondary" className="text-[10px] font-normal">
                    Lote #{activity.president_sign_batch_id}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {formatDateTime(activity.created_at)} · {activityActor(activity)}
                {activity.user?.email ? ` (${activity.user.email})` : ''}
              </p>
              {(activity.ip_address || activity.user_agent) && (
                <p className="break-all text-[11px] text-muted-foreground/80">
                  {activity.ip_address ? `IP ${activity.ip_address}` : ''}
                  {activity.ip_address && activity.user_agent ? ' · ' : ''}
                  {activity.user_agent ?? ''}
                </p>
              )}
              {typeof activity.metadata?.reason === 'string' && (
                <p className="text-xs">Motivo: {activity.metadata.reason}</p>
              )}
              {typeof activity.metadata?.error === 'string' && (
                <p className="text-xs text-destructive">{activity.metadata.error}</p>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
