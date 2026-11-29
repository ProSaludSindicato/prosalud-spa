import React, { Fragment, useCallback, useEffect, useState } from 'react';
import { BookOpenCheck, ChevronDown, ChevronRight, Loader2, Search, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import DataPagination from '@/components/ui/data-pagination';
import { cn } from '@/lib/utils';
import { getHabilitationErrorMessage, habilitationAdminApi } from '@/services/habilitationApi';
import { formatDate, formatDateTime } from '@/components/habilitacion/habilitationLabels';
import type { HabilitationExpiration, HabilitationExpirationGroup, HabilitationProsanetLookup, HabilitationReminderLog } from '@/types/habilitation';
import { HabilitationSyncControl, ProsanetLookupNotice } from '@/components/admin/habilitacion/HabilitationProsanetSync';

const daysLeftBadge = (expiration: Pick<HabilitationExpiration, 'days_left' | 'has_registered_expiration'>) => {
  const daysLeft = expiration.days_left;
  if (!expiration.has_registered_expiration) return { label: 'Sin vencimiento', className: 'bg-slate-50 text-slate-500 border-slate-200' };
  if (daysLeft < 0) return { label: `Vencido hace ${Math.abs(daysLeft)} d`, className: 'bg-red-100 text-red-800 border-red-200' };
  if (daysLeft === 0) return { label: 'Vence hoy', className: 'bg-red-100 text-red-800 border-red-200' };
  if (daysLeft <= 7) return { label: `${daysLeft} d`, className: 'bg-amber-100 text-amber-800 border-amber-200' };
  return { label: `${daysLeft} d`, className: 'bg-slate-100 text-slate-700 border-slate-200' };
};

const stageLabel = (stage: string) => {
  if (stage === 'weekly_digest') return 'Resumen semanal';
  if (stage === '0') return 'Día del vencimiento';
  return `${stage} ${stage === '1' ? 'día' : 'días'} antes`;
};

interface HabilitationExpirationsTabProps {
  /** Cambia cada vez que se vuelve a la pestaña, para refrescar en segundo plano sin vaciar la tabla. */
  reloadKey?: number;
}

const HabilitationExpirationsTab: React.FC<HabilitationExpirationsTabProps> = ({ reloadKey = 0 }) => {
  const [windowFilter, setWindowFilter] = useState('30');
  const [kind, setKind] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [groups, setGroups] = useState<HabilitationExpirationGroup[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [perPage, setPerPage] = useState(20);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0 });
  const [logs, setLogs] = useState<HabilitationReminderLog[]>([]);
  const [logsPerPage, setLogsPerPage] = useState(20);
  const [logsMeta, setLogsMeta] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0 });
  const [logsPage, setLogsPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [prosanetLookup, setProsanetLookup] = useState<HabilitationProsanetLookup | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const loadExpirations = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await habilitationAdminApi.listExpirationGroups({
        window: windowFilter,
        kind: kind === 'all' ? undefined : kind,
        search: debouncedSearch,
        page,
        per_page: perPage,
      });
      setGroups(response.data);
      setMeta(response.meta);
      // Al buscar un afiliado puntual se muestra directamente su detalle.
      const documentNumbers = response.data.map((group) => group.document_number);
      setExpanded((current) =>
        new Set(documentNumbers.length === 1 ? documentNumbers : [...current].filter((documentNumber) => documentNumbers.includes(documentNumber)))
      );
      setProsanetLookup(response.prosanet_lookup ?? null);
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible cargar los vencimientos.'));
    } finally {
      setIsLoading(false);
    }
  }, [windowFilter, kind, debouncedSearch, page, perPage]);

  useEffect(() => {
    loadExpirations();
  }, [loadExpirations, reloadKey]);

  const toggleExpanded = (documentNumber: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(documentNumber)) next.delete(documentNumber);
      else next.add(documentNumber);
      return next;
    });

  useEffect(() => {
    habilitationAdminApi
      .listReminderLogs(logsPage, logsPerPage)
      .then((response) => {
        setLogs(response.data);
        setLogsMeta(response.meta);
      })
      .catch((error) => toast.error(getHabilitationErrorMessage(error, 'No fue posible cargar los recordatorios.')));
  }, [logsPage, logsPerPage]);

  return (
    <div className="space-y-6">
      <Card className="border-none shadow-sm">
        <CardHeader className="space-y-1.5">
          <CardTitle className="text-lg">Vencimientos registrados en ProSanet</CardTitle>
          <CardDescription>
            Afiliados con convenio activo. Se sincronizan cada día y reciben recordatorios 30, 15, 7 y 1 días antes y el día del vencimiento.
            Si buscas un documento que no aparece, se consulta en ProSanet.
          </CardDescription>
          <HabilitationSyncControl onSynced={loadExpirations} />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por documento o nombre" className="pl-9" />
            </div>
            <Select value={windowFilter} onValueChange={(value) => { setWindowFilter(value); setPage(1); }}>
              <SelectTrigger className="md:w-52"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="expired">Vencidos</SelectItem>
                <SelectItem value="30">Próximos 30 días</SelectItem>
                <SelectItem value="60">Próximos 60 días</SelectItem>
                <SelectItem value="90">Próximos 90 días</SelectItem>
                <SelectItem value="all">Todos</SelectItem>
              </SelectContent>
            </Select>
            <Select value={kind} onValueChange={(value) => { setKind(value); setPage(1); }}>
              <SelectTrigger className="md:w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Cursos y pólizas</SelectItem>
                <SelectItem value="course">Cursos</SelectItem>
                <SelectItem value="policy">Pólizas</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <ProsanetLookupNotice lookup={prosanetLookup} />

          <div className={cn('relative overflow-x-auto rounded-lg border transition-opacity', isLoading && groups.length > 0 && 'opacity-60')} aria-busy={isLoading}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10" />
                  <TableHead>Afiliado</TableHead>
                  <TableHead>Resumen</TableHead>
                  <TableHead>Más urgente</TableHead>
                  <TableHead className="text-right">Recordatorios</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading && groups.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="py-8 text-center text-slate-500"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Cargando…</TableCell></TableRow>
                ) : groups.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="py-8 text-center text-slate-500">No hay vencimientos en este rango.</TableCell></TableRow>
                ) : (
                  groups.map((group) => {
                    const isExpanded = expanded.has(group.document_number);
                    const upcoming = group.items.filter((item) => item.has_registered_expiration && item.days_left >= 0);
                    const expired = group.items.filter((item) => item.has_registered_expiration && item.days_left < 0);
                    // Lo más urgente: el próximo en vencer o, si ya todo venció, el vencido más reciente.
                    const nextItem = upcoming[0] ?? expired[expired.length - 1];
                    const withoutExpiration = group.items.filter((item) => !item.has_registered_expiration).length;
                    return (
                      <Fragment key={group.document_number}>
                        <TableRow className="cursor-pointer" onClick={() => toggleExpanded(group.document_number)}>
                          <TableCell className="pr-0">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              aria-label={isExpanded ? 'Ocultar vencimientos' : 'Ver vencimientos'}
                              aria-expanded={isExpanded}
                              onClick={(event) => { event.stopPropagation(); toggleExpanded(group.document_number); }}
                            >
                              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            </Button>
                          </TableCell>
                          <TableCell>
                            <p className="font-medium text-slate-900">{group.full_name ?? '—'}</p>
                            <p className="whitespace-normal text-xs text-slate-500">
                              {group.document_number} · {group.email ?? 'Sin correo'}
                            </p>
                            {(group.hospital || group.process) && (
                              <p className="whitespace-normal text-xs text-slate-400">{[group.hospital, group.process].filter(Boolean).join(' · ')}</p>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {group.expired_count > 0 && (
                                <Badge variant="outline" className="whitespace-nowrap border-red-200 bg-red-100 text-red-800">
                                  {group.expired_count} {group.expired_count === 1 ? 'vencido' : 'vencidos'}
                                </Badge>
                              )}
                              {upcoming.length > 0 && (
                                <Badge variant="outline" className="whitespace-nowrap border-slate-200 bg-slate-100 text-slate-700">
                                  {upcoming.length} por vencer
                                </Badge>
                              )}
                              {withoutExpiration > 0 && (
                                <Badge variant="outline" className="whitespace-nowrap border-slate-200 bg-slate-50 text-slate-500">
                                  {withoutExpiration} sin vencimiento
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            {nextItem ? (
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className={cn('shrink-0 whitespace-nowrap', daysLeftBadge(nextItem).className)}>{daysLeftBadge(nextItem).label}</Badge>
                                <div className="min-w-0">
                                  <p className="whitespace-normal text-sm text-slate-800">{nextItem.item_name}</p>
                                  <p className="text-xs text-slate-500">{formatDate(nextItem.expires_at)}</p>
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right text-sm text-slate-700">{group.reminders_sent}</TableCell>
                        </TableRow>
                        {isExpanded &&
                          group.items.map((expiration) => {
                            const badge = daysLeftBadge(expiration);
                            const Icon = expiration.kind === 'policy' ? ShieldCheck : BookOpenCheck;
                            return (
                              <TableRow key={expiration.id} className="bg-slate-50/60 hover:bg-slate-100/70">
                                <TableCell />
                                <TableCell colSpan={2}>
                                  <div className="flex items-start gap-2">
                                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                                    <div className="min-w-0">
                                      <p className="whitespace-normal text-sm text-slate-800">{expiration.item_name}</p>
                                      <p className="text-[11px] text-slate-500">{expiration.kind_label}</p>
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <Badge variant="outline" className={cn('shrink-0 whitespace-nowrap', badge.className)}>{badge.label}</Badge>
                                    {expiration.has_registered_expiration && <span className="whitespace-nowrap text-xs text-slate-600">{formatDate(expiration.expires_at)}</span>}
                                  </div>
                                </TableCell>
                                <TableCell className="text-right text-sm text-slate-600">{expiration.reminders_sent ?? 0}</TableCell>
                              </TableRow>
                            );
                          })}
                      </Fragment>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {meta.total > 0 && (
            <DataPagination
              currentPage={meta.current_page}
              totalPages={meta.last_page}
              totalItems={meta.total}
              itemsPerPage={meta.per_page}
              onPageChange={setPage}
              onItemsPerPageChange={(value) => { setPerPage(value); setPage(1); }}
            />
          )}
        </CardContent>
      </Card>

      <Card className="border-none shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Historial de recordatorios enviados</CardTitle>
          <CardDescription>Evidencia de cada correo enviado a afiliados y del resumen semanal a Talento Humano.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Etapa</TableHead>
                  <TableHead>Destinatario</TableHead>
                  <TableHead>Documento</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="py-8 text-center text-slate-500">Aún no se han enviado recordatorios.</TableCell></TableRow>
                ) : (
                  logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="whitespace-nowrap text-xs text-slate-600">{formatDateTime(log.sent_at ?? log.created_at)}</TableCell>
                      <TableCell>{stageLabel(log.stage)}</TableCell>
                      <TableCell className="text-sm">{log.recipient}</TableCell>
                      <TableCell className="text-sm">
                        {log.expiration ? `${log.expiration.kind_label} ${log.expiration.item_name} · ${log.expiration.document_number}` : '—'}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={log.status === 'sent' ? 'bg-green-100 text-green-800 border-green-200' : 'bg-red-100 text-red-800 border-red-200'}>
                          {log.status === 'sent' ? 'Enviado' : 'Fallido'}
                        </Badge>
                        {log.error && <p className="mt-1 max-w-[220px] truncate text-xs text-red-600" title={log.error}>{log.error}</p>}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          {logsMeta.total > 0 && (
            <DataPagination
              currentPage={logsMeta.current_page}
              totalPages={logsMeta.last_page}
              totalItems={logsMeta.total}
              itemsPerPage={logsMeta.per_page}
              onPageChange={setLogsPage}
              onItemsPerPageChange={(value) => { setLogsPerPage(value); setLogsPage(1); }}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default HabilitationExpirationsTab;
