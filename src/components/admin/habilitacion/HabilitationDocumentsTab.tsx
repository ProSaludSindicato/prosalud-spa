import React, { Fragment, useCallback, useEffect, useState } from 'react';
import { AlertTriangle, BookOpenCheck, ChevronDown, ChevronRight, Eye, Loader2, Search, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import DataPagination from '@/components/ui/data-pagination';
import { getHabilitationErrorMessage, habilitationAdminApi } from '@/services/habilitationApi';
import {
  HABILITATION_STATUS_OPTIONS,
  HABILITATION_STATUS_STYLES,
  formatDateTime,
} from '@/components/habilitacion/habilitationLabels';
import { cn } from '@/lib/utils';
import type { HabilitationAffiliateGroup, HabilitationDocument, HabilitationDocumentFilters, HabilitationDocumentStatus } from '@/types/habilitation';
import HabilitationReviewDialog from './HabilitationReviewDialog';

const SUMMARY_CARDS: Array<{ status: HabilitationDocumentStatus; label: string; className: string }> = [
  { status: 'needs_review', label: 'Requieren revisión', className: 'text-amber-700' },
  { status: 'pre_validated', label: 'Prevalidados', className: 'text-emerald-700' },
  { status: 'approved', label: 'Aprobados', className: 'text-green-700' },
  { status: 'rejected', label: 'Rechazados', className: 'text-red-700' },
];

const REVIEWABLE_STATUSES: HabilitationDocumentStatus[] = ['needs_review', 'pre_validated'];

const documentTitle = (document: HabilitationDocument): string | null =>
  document.kind === 'course'
    ? document.data.course_name_catalog ?? document.data.course_name ?? null
    : document.data.insurer_canonical ?? document.data.insurer ?? null;

interface HabilitationDocumentsTabProps {
  canManage: boolean;
  onDocumentsChanged?: () => void;
}

const HabilitationDocumentsTab: React.FC<HabilitationDocumentsTabProps> = ({ canManage, onDocumentsChanged }) => {
  const [filters, setFilters] = useState<HabilitationDocumentFilters>({ status: '', page: 1, per_page: 20 });
  const [searchInput, setSearchInput] = useState('');
  const [groups, setGroups] = useState<HabilitationAffiliateGroup[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [summary, setSummary] = useState<Partial<Record<HabilitationDocumentStatus, number>>>({});
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [review, setReview] = useState<{ documentNumber: string; documentId: number | null } | null>(null);

  const loadDocuments = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await habilitationAdminApi.listDocumentGroups(filters);
      setGroups(response.data);
      setMeta(response.meta);
      setSummary(response.summary ?? {});
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible cargar los documentos.'));
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    const timer = setTimeout(() => setFilters((current) => (current.search === searchInput ? current : { ...current, search: searchInput, page: 1 })), 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const updateFilter = (patch: Partial<HabilitationDocumentFilters>) => setFilters((current) => ({ ...current, ...patch, page: 1 }));

  const toggleExpanded = (documentNumber: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(documentNumber)) next.delete(documentNumber);
      else next.add(documentNumber);
      return next;
    });

  const openReview = (group: HabilitationAffiliateGroup, documentId?: number) =>
    setReview({ documentNumber: group.document_number, documentId: documentId ?? null });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {SUMMARY_CARDS.map((card) => (
          <button
            key={card.status}
            type="button"
            onClick={() => updateFilter({ status: filters.status === card.status ? '' : card.status })}
            aria-pressed={filters.status === card.status}
            className={cn(
              'rounded-xl border bg-white p-4 text-left shadow-sm transition-shadow hover:shadow-md',
              filters.status === card.status && 'ring-2 ring-primary-prosalud'
            )}
          >
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className={`mt-1 text-2xl font-bold ${card.className}`}>{summary[card.status] ?? 0}</p>
          </button>
        ))}
      </div>

      <Card className="border-none shadow-sm">
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Buscar afiliado por documento o nombre"
                className="pl-9"
              />
            </div>
            <Select value={filters.status || 'all'} onValueChange={(value) => updateFilter({ status: value === 'all' ? '' : (value as HabilitationDocumentStatus) })}>
              <SelectTrigger className="md:w-52"><SelectValue placeholder="Estado" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los estados</SelectItem>
                {HABILITATION_STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filters.kind || 'all'} onValueChange={(value) => updateFilter({ kind: value === 'all' ? '' : (value as 'course' | 'policy') })}>
              <SelectTrigger className="md:w-40"><SelectValue placeholder="Tipo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Cursos y pólizas</SelectItem>
                <SelectItem value="course">Cursos</SelectItem>
                <SelectItem value="policy">Pólizas</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filters.exported || 'all'} onValueChange={(value) => updateFilter({ exported: value === 'all' ? '' : (value as '0' | '1') })}>
              <SelectTrigger className="md:w-44"><SelectValue placeholder="Exportación" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Exportados o no</SelectItem>
                <SelectItem value="0">Sin exportar</SelectItem>
                <SelectItem value="1">Exportados</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className={cn('relative overflow-x-auto rounded-lg border transition-opacity', isLoading && groups.length > 0 && 'opacity-60')} aria-busy={isLoading}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10" />
                  <TableHead>Afiliado</TableHead>
                  <TableHead>Documentos</TableHead>
                  <TableHead>Requisitos del cargo</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Último envío</TableHead>
                  <TableHead className="text-right">Acción</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading && groups.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-slate-500">
                      <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Cargando…
                    </TableCell>
                  </TableRow>
                ) : groups.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-slate-500">No hay documentos con estos filtros.</TableCell>
                  </TableRow>
                ) : (
                  groups.map((group) => {
                    const isExpanded = expanded.has(group.document_number);
                    const pending = REVIEWABLE_STATUSES.reduce((total, status) => total + (group.status_counts[status] ?? 0), 0);
                    const courses = group.documents.filter((document) => document.kind === 'course').length;
                    const policies = group.documents.length - courses;
                    return (
                      <Fragment key={group.document_number}>
                        <TableRow className="cursor-pointer" onClick={() => toggleExpanded(group.document_number)}>
                          <TableCell className="pr-0">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              aria-label={isExpanded ? 'Ocultar documentos' : 'Ver documentos'}
                              aria-expanded={isExpanded}
                              onClick={(event) => { event.stopPropagation(); toggleExpanded(group.document_number); }}
                            >
                              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            </Button>
                          </TableCell>
                          <TableCell>
                            <p className="font-medium text-slate-900">{group.full_name ?? '—'}</p>
                            <p className="whitespace-normal text-xs text-slate-500">
                              {group.document_type} {group.document_number}
                              {group.hospital ? ` · ${group.hospital}` : ''}
                              {group.process ? ` · ${group.process}` : ''}
                            </p>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-sm text-slate-700">
                            {[courses > 0 && `${courses} ${courses === 1 ? 'curso' : 'cursos'}`, policies > 0 && `${policies} ${policies === 1 ? 'póliza' : 'pólizas'}`]
                              .filter(Boolean)
                              .join(' · ')}
                          </TableCell>
                          <TableCell className="min-w-[170px]">
                            {group.checklist.profile ? (
                              <div className="space-y-1" title={`${group.checklist.profile.name} · ${group.checklist.profile.hospital}`}>
                                <div className="flex items-center gap-2">
                                  <Progress value={group.checklist.required ? (group.checklist.compliant * 100) / group.checklist.required : 0} className="h-1.5 w-20 bg-slate-200" indicatorClassName="bg-emerald-600" />
                                  <span className="text-xs font-medium text-slate-700">
                                    {group.checklist.compliant}/{group.checklist.required}
                                  </span>
                                </div>
                                <p className="text-[11px] leading-tight">
                                  {!group.checklist.prosanet_synced_at && <span className="text-slate-500">ProSanet sin consultar · </span>}
                                  {group.checklist.missing > 0 && <span className="text-red-700">Faltan {group.checklist.missing}</span>}
                                  {group.checklist.missing > 0 && group.checklist.in_review > 0 && <span className="text-slate-400"> · </span>}
                                  {group.checklist.in_review > 0 && <span className="text-amber-700">{group.checklist.in_review} por revisar</span>}
                                  {group.checklist.missing === 0 && group.checklist.in_review === 0 && <span className="text-emerald-700">Completo</span>}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400" title="Asigna el perfil en Parámetros › Perfiles">Sin perfil asignado</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {HABILITATION_STATUS_OPTIONS.filter((option) => group.status_counts[option.value]).map((option) => (
                                <Badge key={option.value} variant="outline" className={cn('whitespace-nowrap', HABILITATION_STATUS_STYLES[option.value])}>
                                  {option.label}: {group.status_counts[option.value]}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-slate-600">{formatDateTime(group.last_received_at)}</TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" variant={canManage && pending > 0 ? 'default' : 'outline'} className="gap-1" onClick={(event) => { event.stopPropagation(); openReview(group); }}>
                              <Eye className="h-4 w-4" />
                              {canManage && pending > 0 ? `Revisar (${pending})` : 'Ver'}
                            </Button>
                          </TableCell>
                        </TableRow>
                        {isExpanded &&
                          group.documents.map((document) => {
                            const Icon = document.kind === 'policy' ? ShieldCheck : BookOpenCheck;
                            return (
                              <TableRow key={document.id} className="cursor-pointer bg-slate-50/60 hover:bg-slate-100" onClick={() => openReview(group, document.id)}>
                                <TableCell />
                                <TableCell colSpan={3}>
                                  <div className="flex items-center gap-2">
                                    <Icon className="h-4 w-4 shrink-0 text-slate-500" />
                                    <div className="min-w-0">
                                      <p className={cn('whitespace-normal break-words text-sm', documentTitle(document) ? 'text-slate-800' : 'text-slate-400')}>
                                        {documentTitle(document) ?? document.file.name}
                                      </p>
                                      <p className="font-mono text-[11px] text-slate-500">{document.reference} · {document.kind_label}</p>
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <Badge variant="outline" className={HABILITATION_STATUS_STYLES[document.status]}>
                                    {document.validation_issues.length > 0 && document.status === 'needs_review' && <AlertTriangle className="mr-1 h-3 w-3" />}
                                    {document.status_label}
                                  </Badge>
                                  {document.exported_at && <span className="ml-2 text-xs text-slate-500">Exportado</span>}
                                </TableCell>
                                <TableCell className="whitespace-nowrap text-xs text-slate-600">{formatDateTime(document.created_at)}</TableCell>
                                <TableCell />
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
              onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
              onItemsPerPageChange={(perPage) => updateFilter({ per_page: perPage })}
            />
          )}
        </CardContent>
      </Card>

      <HabilitationReviewDialog
        documentNumber={review?.documentNumber ?? null}
        initialDocumentId={review?.documentId ?? null}
        canManage={canManage}
        onClose={() => {
          setReview(null);
          loadDocuments();
        }}
        onChanged={() => {
          loadDocuments();
          onDocumentsChanged?.();
        }}
      />
    </div>
  );
};

export default HabilitationDocumentsTab;
