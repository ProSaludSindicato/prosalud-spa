import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { downloadBlob, getHabilitationErrorMessage, habilitationAdminApi } from '@/services/habilitationApi';
import { formatDateTime } from '@/components/habilitacion/habilitationLabels';
import type { HabilitationExportBatch } from '@/types/habilitation';

interface HabilitationExportsTabProps {
  canManage: boolean;
  refreshKey: number;
}

const HabilitationExportsTab: React.FC<HabilitationExportsTabProps> = ({ canManage, refreshKey }) => {
  const [batches, setBatches] = useState<HabilitationExportBatch[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const [exportsResponse, pending] = await Promise.all([
        habilitationAdminApi.listExports(),
        habilitationAdminApi.listDocuments({ status: 'approved', exported: '0', per_page: 5 }),
      ]);
      setBatches(exportsResponse.data);
      setPendingCount(pending.meta.total);
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible cargar las exportaciones.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const download = async (batch: HabilitationExportBatch) => {
    setDownloadingId(batch.id);
    try {
      downloadBlob(await habilitationAdminApi.downloadExport(batch.id), batch.file_name);
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible descargar el archivo.'));
    } finally {
      setDownloadingId(null);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const { message, batch } = await habilitationAdminApi.createExport();
      toast.success(message);
      await download(batch);
      await load();
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible generar la exportación.'));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-none shadow-sm">
        <CardHeader className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle className="text-lg">Exportar a Excel para ProSanet</CardTitle>
            <CardDescription>
              Genera un lote con los documentos aprobados que aún no se han exportado. Cada documento queda marcado con su lote.
            </CardDescription>
          </div>
          {canManage && (
            <Button className="gap-2" onClick={handleExport} disabled={isExporting || pendingCount === 0}>
              {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
              Exportar {pendingCount} aprobados
            </Button>
          )}
        </CardHeader>
      </Card>

      <Card className="border-none shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Lotes generados</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lote</TableHead>
                  <TableHead>Documentos</TableHead>
                  <TableHead>Generado por</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead className="text-right">Archivo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={5} className="py-8 text-center text-slate-500"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Cargando…</TableCell></TableRow>
                ) : batches.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="py-8 text-center text-slate-500">Aún no se han generado exportaciones.</TableCell></TableRow>
                ) : (
                  batches.map((batch) => (
                    <TableRow key={batch.id}>
                      <TableCell className="font-mono text-xs">#{batch.id}</TableCell>
                      <TableCell>{batch.documents_count}</TableCell>
                      <TableCell>{batch.user?.name ?? '—'}</TableCell>
                      <TableCell className="text-sm text-slate-600">{formatDateTime(batch.created_at)}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" className="gap-1" onClick={() => download(batch)} disabled={downloadingId === batch.id}>
                          {downloadingId === batch.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                          Descargar
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default HabilitationExportsTab;
