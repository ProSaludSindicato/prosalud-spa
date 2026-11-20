import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Eye, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import DataPagination from '@/components/ui/data-pagination';
import { getHabilitationErrorMessage, habilitationAdminApi } from '@/services/habilitationApi';
import {
  HABILITATION_STATUS_OPTIONS,
  HABILITATION_STATUS_STYLES,
  formatDateTime,
} from '@/components/habilitacion/habilitationLabels';
import type { HabilitationDocument, HabilitationDocumentFilters, HabilitationDocumentStatus } from '@/types/habilitation';
import HabilitationReviewDialog from './HabilitationReviewDialog';

const SUMMARY_CARDS: Array<{ status: HabilitationDocumentStatus; label: string; className: string }> = [
  { status: 'needs_review', label: 'Requieren revisión', className: 'text-amber-700' },
  { status: 'pre_validated', label: 'Prevalidados', className: 'text-emerald-700' },
  { status: 'approved', label: 'Aprobados', className: 'text-green-700' },
  { status: 'rejected', label: 'Rechazados', className: 'text-red-700' },
];

interface HabilitationDocumentsTabProps {
  canManage: boolean;
  onDocumentsChanged?: () => void;
}

const HabilitationDocumentsTab: React.FC<HabilitationDocumentsTabProps> = ({ canManage, onDocumentsChanged }) => {
  const [filters, setFilters] = useState<HabilitationDocumentFilters>({ status: 'needs_review', page: 1, per_page: 20 });
  const [searchInput, setSearchInput] = useState('');
  const [documents, setDocuments] = useState<HabilitationDocument[]>([]);
  const [summary, setSummary] = useState<Partial<Record<HabilitationDocumentStatus, number>>>({});
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 20, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const loadDocuments = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await habilitationAdminApi.listDocuments(filters);
      setDocuments(response.data);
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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {SUMMARY_CARDS.map((card) => (
          <button
            key={card.status}
            type="button"
            onClick={() => updateFilter({ status: card.status })}
            className="rounded-xl border bg-white p-4 text-left shadow-sm transition-shadow hover:shadow-md"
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
                placeholder="Buscar por documento o nombre"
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

          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Radicado</TableHead>
                  <TableHead>Afiliado</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Curso / Aseguradora</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Recibido</TableHead>
                  <TableHead className="text-right">Acción</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-slate-500">
                      <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Cargando…
                    </TableCell>
                  </TableRow>
                ) : documents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-slate-500">No hay documentos con estos filtros.</TableCell>
                  </TableRow>
                ) : (
                  documents.map((document) => (
                    <TableRow key={document.id} className="cursor-pointer" onClick={() => setSelectedId(document.id)}>
                      <TableCell className="font-mono text-xs">{document.reference}</TableCell>
                      <TableCell>
                        <p className="font-medium text-slate-900">{document.full_name}</p>
                        <p className="text-xs text-slate-500">{document.document_type} {document.document_number}</p>
                      </TableCell>
                      <TableCell>{document.kind_label}</TableCell>
                      <TableCell className="max-w-[220px] truncate">
                        {document.kind === 'course' ? document.data.course_name_catalog ?? document.data.course_name : document.data.insurer_canonical ?? document.data.insurer}
                        {!document.data.course_name && !document.data.insurer && <span className="text-slate-400">—</span>}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={HABILITATION_STATUS_STYLES[document.status]}>
                          {document.validation_issues.length > 0 && document.status === 'needs_review' && <AlertTriangle className="mr-1 h-3 w-3" />}
                          {document.status_label}
                        </Badge>
                        {document.exported_at && <p className="mt-1 text-xs text-slate-500">Exportado</p>}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-slate-600">{formatDateTime(document.created_at)}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" className="gap-1" onClick={(event) => { event.stopPropagation(); setSelectedId(document.id); }}>
                          <Eye className="h-4 w-4" /> {canManage ? 'Revisar' : 'Ver'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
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
        documentId={selectedId}
        canManage={canManage}
        onClose={() => setSelectedId(null)}
        onChanged={() => {
          loadDocuments();
          onDocumentsChanged?.();
        }}
      />
    </div>
  );
};

export default HabilitationDocumentsTab;
