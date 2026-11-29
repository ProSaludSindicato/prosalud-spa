import React, { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { downloadBlob, getHabilitationErrorMessage, habilitationAdminApi } from '@/services/habilitationApi';
import type { HabilitationParameterImportResult } from '@/types/habilitation';

interface HabilitationParametersImportProps {
  canManage: boolean;
  onImported: () => void;
}

/** Descarga de los parámetros en Excel y carga masiva con vista previa de los cambios. */
const HabilitationParametersImport: React.FC<HabilitationParametersImportProps> = ({ canManage, onImported }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<HabilitationParameterImportResult | null>(null);
  const [busy, setBusy] = useState<'preview' | 'apply' | null>(null);

  const download = async () => {
    setIsDownloading(true);
    try {
      const blob = await habilitationAdminApi.downloadParametersSpreadsheet();
      downloadBlob(blob, `Parametros_Habilitacion_${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.xlsx`);
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible descargar los parámetros.'));
    } finally {
      setIsDownloading(false);
    }
  };

  const review = async (selected: File) => {
    setFile(selected);
    setPreview(null);
    setBusy('preview');
    try {
      setPreview(await habilitationAdminApi.importParametersSpreadsheet(selected, false));
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible revisar el archivo.'));
      setFile(null);
    } finally {
      setBusy(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const apply = async () => {
    if (!file) return;
    setBusy('apply');
    try {
      const result = await habilitationAdminApi.importParametersSpreadsheet(file, true);
      if (result.applied) {
        toast.success('Parámetros actualizados.');
        close();
        onImported();
      } else {
        setPreview(result);
      }
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible guardar los cambios.'));
    } finally {
      setBusy(null);
    }
  };

  const close = () => {
    setFile(null);
    setPreview(null);
  };

  const totalChanges = preview?.sheets.reduce((total, sheet) => total + sheet.created + sheet.updated, 0) ?? 0;
  const hasErrors = (preview?.errors.length ?? 0) > 0;

  return (
    <div className="space-y-1.5 rounded-lg border border-dashed border-slate-300 p-3">
      <p className="text-xs font-medium text-slate-700">Carga masiva</p>
      <p className="text-[11px] leading-snug text-slate-500">Descarga los parámetros, edítalos en Excel y vuelve a cargarlos.</p>
      <div className="flex flex-wrap gap-1.5 pt-1 lg:flex-col">
        <Button size="sm" variant="outline" className="justify-start gap-2" onClick={download} disabled={isDownloading}>
          {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          Descargar Excel
        </Button>
        {canManage && (
          <>
            <Button size="sm" variant="outline" className="justify-start gap-2" onClick={() => inputRef.current?.click()} disabled={busy !== null}>
              {busy === 'preview' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Importar Excel
            </Button>
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(event) => event.target.files?.[0] && review(event.target.files[0])}
            />
          </>
        )}
      </div>

      <Dialog open={preview !== null} onOpenChange={(open) => !open && busy === null && close()}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-emerald-700" />
              Revisión del archivo
            </DialogTitle>
            <DialogDescription className="break-all">{file?.name}</DialogDescription>
          </DialogHeader>

          {preview && (
            <div className="space-y-4">
              {preview.sheets.length > 0 && (
                <div className="overflow-x-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Hoja</TableHead>
                        <TableHead className="text-right">Nuevos</TableHead>
                        <TableHead className="text-right">Modificados</TableHead>
                        <TableHead className="text-right">Sin cambios</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {preview.sheets.map((sheet) => (
                        <TableRow key={sheet.sheet}>
                          <TableCell className="font-medium">{sheet.sheet}</TableCell>
                          <TableCell className="text-right tabular-nums">{sheet.created || '—'}</TableCell>
                          <TableCell className="text-right tabular-nums">{sheet.updated || '—'}</TableCell>
                          <TableCell className="text-right tabular-nums text-slate-500">{sheet.unchanged}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {hasErrors ? (
                <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3">
                  <p className="flex items-center gap-2 text-sm font-medium text-red-800">
                    <AlertTriangle className="h-4 w-4" />
                    {preview.errors.length === 1 ? 'Hay 1 error' : `Hay ${preview.errors.length} errores`}. Corrígelos y vuelve a cargar el archivo; no se guardó nada.
                  </p>
                  <ul className="max-h-60 space-y-1 overflow-y-auto text-sm text-red-900">
                    {preview.errors.map((error, index) => (
                      <li key={`${error.sheet}-${error.row}-${index}`}>
                        <span className="font-medium">
                          {error.sheet}
                          {error.row > 0 ? `, fila ${error.row}` : ''}:
                        </span>{' '}
                        {error.message}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : totalChanges === 0 ? (
                <p className="flex items-center gap-2 text-sm text-slate-600">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  El archivo no trae cambios frente a los parámetros actuales.
                </p>
              ) : (
                <p className="text-sm text-slate-600">
                  Se aplicarán {totalChanges} {totalChanges === 1 ? 'cambio' : 'cambios'}. En el checklist, los cursos de cada perfil incluido se reemplazan por los del archivo.
                </p>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={close} disabled={busy !== null}>
              {hasErrors || totalChanges === 0 ? 'Cerrar' : 'Cancelar'}
            </Button>
            {!hasErrors && totalChanges > 0 && (
              <Button onClick={apply} disabled={busy !== null} className="gap-2">
                {busy === 'apply' && <Loader2 className="h-4 w-4 animate-spin" />}
                Guardar cambios
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default HabilitationParametersImport;
