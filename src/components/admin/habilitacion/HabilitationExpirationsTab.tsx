import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import DataPagination from '@/components/ui/data-pagination';
import { getHabilitationErrorMessage, habilitationAdminApi } from '@/services/habilitationApi';
import { formatDate, formatDateTime } from '@/components/habilitacion/habilitationLabels';
import type { HabilitationExpiration, HabilitationReminderLog } from '@/types/habilitation';

const daysLeftBadge = (daysLeft: number) => {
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

const HabilitationExpirationsTab: React.FC = () => {
  const [windowFilter, setWindowFilter] = useState('30');
  const [kind, setKind] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [expirations, setExpirations] = useState<HabilitationExpiration[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 25, total: 0 });
  const [logs, setLogs] = useState<HabilitationReminderLog[]>([]);
  const [logsMeta, setLogsMeta] = useState({ current_page: 1, last_page: 1, per_page: 25, total: 0 });
  const [logsPage, setLogsPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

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
      const response = await habilitationAdminApi.listExpirations({
        window: windowFilter,
        kind: kind === 'all' ? undefined : kind,
        search: debouncedSearch,
        page,
      });
      setExpirations(response.data);
      setMeta(response.meta);
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible cargar los vencimientos.'));
    } finally {
      setIsLoading(false);
    }
  }, [windowFilter, kind, debouncedSearch, page]);

  useEffect(() => {
    loadExpirations();
  }, [loadExpirations]);

  useEffect(() => {
    habilitationAdminApi
      .listReminderLogs(logsPage)
      .then((response) => {
        setLogs(response.data);
        setLogsMeta(response.meta);
      })
      .catch((error) => toast.error(getHabilitationErrorMessage(error, 'No fue posible cargar los recordatorios.')));
  }, [logsPage]);

  return (
    <div className="space-y-6">
      <Card className="border-none shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Vencimientos registrados en ProSanet</CardTitle>
          <CardDescription>
            Se sincronizan cada día. Los afiliados reciben recordatorios 30, 15, 7 y 1 días antes y el día del vencimiento.
          </CardDescription>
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

          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Afiliado</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Curso / Aseguradora</TableHead>
                  <TableHead>Vence</TableHead>
                  <TableHead>Días</TableHead>
                  <TableHead>Recordatorios</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={6} className="py-8 text-center text-slate-500"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Cargando…</TableCell></TableRow>
                ) : expirations.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="py-8 text-center text-slate-500">No hay vencimientos en este rango.</TableCell></TableRow>
                ) : (
                  expirations.map((expiration) => {
                    const badge = daysLeftBadge(expiration.days_left);
                    return (
                      <TableRow key={expiration.id}>
                        <TableCell>
                          <p className="font-medium text-slate-900">{expiration.full_name ?? '—'}</p>
                          <p className="text-xs text-slate-500">{expiration.document_number} · {expiration.email ?? 'Sin correo'}</p>
                        </TableCell>
                        <TableCell>{expiration.kind_label}</TableCell>
                        <TableCell>{expiration.item_name}</TableCell>
                        <TableCell className="whitespace-nowrap">{formatDate(expiration.expires_at)}</TableCell>
                        <TableCell><Badge variant="outline" className={badge.className}>{badge.label}</Badge></TableCell>
                        <TableCell>{expiration.reminders_sent ?? 0}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {meta.total > meta.per_page && (
            <DataPagination
              currentPage={meta.current_page}
              totalPages={meta.last_page}
              totalItems={meta.total}
              itemsPerPage={meta.per_page}
              onPageChange={setPage}
              onItemsPerPageChange={() => undefined}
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
          {logsMeta.total > logsMeta.per_page && (
            <DataPagination
              currentPage={logsMeta.current_page}
              totalPages={logsMeta.last_page}
              totalItems={logsMeta.total}
              itemsPerPage={logsMeta.per_page}
              onPageChange={setLogsPage}
              onItemsPerPageChange={() => undefined}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default HabilitationExpirationsTab;
