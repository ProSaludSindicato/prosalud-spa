import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import DataPagination from '@/components/ui/data-pagination';
import { cn } from '@/lib/utils';
import { getHabilitationErrorMessage, habilitationAdminApi } from '@/services/habilitationApi';
import { REQUIREMENT_STATUS, formatCourseName, formatDate } from '@/components/habilitacion/habilitationLabels';
import type { HabilitationComplianceRow, HabilitationHospital, HabilitationProsanetLookup } from '@/types/habilitation';
import { ProsanetLookupNotice } from '@/components/admin/habilitacion/HabilitationProsanetSync';

const GROUP_LABELS: Record<NonNullable<HabilitationComplianceRow['group']>, string> = {
  union_staff: 'Administrativo del sindicato',
  unmapped_hospital: 'Hospital no configurado',
  unmapped_process: 'Cargo sin perfil',
};

const GROUP_HINTS: Record<NonNullable<HabilitationComplianceRow['group']>, string> = {
  union_staff: 'Sin checklist definido; sus cursos y pólizas se siguen en Vencimientos.',
  unmapped_hospital: 'Agrega el hospital y sus nombres en ProSanet en Parámetros.',
  unmapped_process: 'Asigna el cargo a un perfil en Parámetros › Checklist por hospital.',
};

interface HabilitationComplianceTabProps {
  /** Cambia cada vez que se vuelve a la pestaña, para refrescar en segundo plano sin vaciar la tabla. */
  reloadKey?: number;
}

const HabilitationComplianceTab: React.FC<HabilitationComplianceTabProps> = ({ reloadKey = 0 }) => {
  const [hospitals, setHospitals] = useState<HabilitationHospital[]>([]);
  const [hospitalId, setHospitalId] = useState('all');
  const [status, setStatus] = useState('pending');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [rows, setRows] = useState<HabilitationComplianceRow[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0 });
  const [summary, setSummary] = useState({ with_pending: 0, unmapped: 0, union_staff: 0 });
  const [prosanetLookup, setProsanetLookup] = useState<HabilitationProsanetLookup | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    habilitationAdminApi.getParameters().then((parameters) => setHospitals(parameters.hospitals)).catch(() => setHospitals([]));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await habilitationAdminApi.listCompliance({
        hospital_id: hospitalId === 'all' ? undefined : Number(hospitalId),
        status: status === 'all' ? undefined : status,
        search: debouncedSearch,
        page,
        per_page: perPage,
      });
      setRows(response.data);
      setMeta(response.meta);
      setSummary(response.summary);
      setProsanetLookup(response.prosanet_lookup ?? null);
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible cargar el cumplimiento.'));
    } finally {
      setIsLoading(false);
    }
  }, [hospitalId, status, debouncedSearch, page, perPage]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  return (
    <Card className="border-none shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg">Cumplimiento de cursos obligatorios</CardTitle>
        <CardDescription>
          Afiliados con convenio activo, según el hospital y el cargo de su convenio en ProSanet. Considera lo registrado en ProSanet y
          los documentos aprobados en la plataforma. Los cargos sin perfil se asignan desde Parámetros › Checklist por hospital.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por documento o nombre" className="pl-9" />
          </div>
          <Select value={hospitalId} onValueChange={(value) => { setHospitalId(value); setPage(1); }}>
            <SelectTrigger className="md:w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los hospitales</SelectItem>
              {hospitals.map((hospital) => (
                <SelectItem key={hospital.id} value={String(hospital.id)}>{hospital.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
            <SelectTrigger className="md:w-64"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">Con pendientes ({summary.with_pending})</SelectItem>
              <SelectItem value="compliant">Al día</SelectItem>
              <SelectItem value="unmapped">Sin perfil asignado ({summary.unmapped})</SelectItem>
              <SelectItem value="union_staff">Administrativos del sindicato ({summary.union_staff})</SelectItem>
              <SelectItem value="all">Todos</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <ProsanetLookupNotice lookup={prosanetLookup} />

        <div className={cn('relative overflow-x-auto rounded-lg border transition-opacity', isLoading && rows.length > 0 && 'opacity-60')} aria-busy={isLoading}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                <TableHead>Afiliado</TableHead>
                <TableHead>Hospital / cargo</TableHead>
                <TableHead>Perfil</TableHead>
                <TableHead className="w-48">Cumplimiento</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && rows.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="py-10 text-center text-slate-500"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Cargando…</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="py-10 text-center text-slate-500">No hay afiliados con estos filtros.</TableCell></TableRow>
              ) : (
                rows.map((row) => {
                  const isOpen = expanded === row.document_number;
                  return (
                    <React.Fragment key={row.document_number}>
                      <TableRow className="cursor-pointer" onClick={() => setExpanded(isOpen ? null : row.document_number)}>
                        <TableCell>{row.profile ? (isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />) : null}</TableCell>
                        <TableCell>
                          <p className="font-medium text-slate-900">{row.full_name}</p>
                          <p className="text-xs text-slate-500">{row.document_type} {row.document_number}</p>
                        </TableCell>
                        <TableCell className="max-w-[260px]">
                          <p className="text-sm">{row.hospital ?? '—'}</p>
                          <p className="text-xs leading-snug text-slate-500">{row.process ?? '—'}</p>
                        </TableCell>
                        <TableCell>
                          {row.profile ? (
                            `${row.profile.hospital} · ${row.profile.name}`
                          ) : (
                            <Badge variant="outline" className={cn('whitespace-nowrap', row.group === 'union_staff' ? 'border-sky-200 bg-sky-50 text-sky-800' : 'border-amber-200 bg-amber-50 text-amber-800')}>
                              {GROUP_LABELS[row.group ?? 'unmapped_process']}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {row.percent === null ? (
                            <span className="text-xs text-slate-500">{GROUP_HINTS[row.group ?? 'unmapped_process']}</span>
                          ) : (
                            <div className="space-y-1">
                              <Progress value={row.percent} className="h-2 bg-slate-200" indicatorClassName="bg-emerald-600" />
                              <p className="text-xs text-slate-600">{row.compliant} de {row.required} · {row.pending} pendientes</p>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                      {isOpen && row.profile && (
                        <TableRow className="bg-slate-50/60 hover:bg-slate-50/60">
                          <TableCell />
                          <TableCell colSpan={4}>
                            <div className="grid gap-2 py-2 sm:grid-cols-2 lg:grid-cols-3">
                              {row.items.map((item) => (
                                <div key={item.course_prosanet_id ?? item.course_name} className="flex items-start justify-between gap-2 rounded-md border bg-white px-3 py-2">
                                  <div className="min-w-0">
                                    <p className="truncate text-sm text-slate-800" title={item.course_name}>{formatCourseName(item.course_name)}</p>
                                    <p className="text-xs text-slate-500">
                                      {item.expires_at ? `Vence ${formatDate(item.expires_at)}` : 'Sin fecha'}
                                      {item.source === 'platform' ? ' · aprobado en la plataforma' : ''}
                                    </p>
                                  </div>
                                  <Badge variant="outline" className={`shrink-0 ${REQUIREMENT_STATUS[item.status].className}`}>{REQUIREMENT_STATUS[item.status].label}</Badge>
                                </div>
                              ))}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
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
  );
};

export default HabilitationComplianceTab;
