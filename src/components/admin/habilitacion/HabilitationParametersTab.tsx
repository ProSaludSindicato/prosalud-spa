import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getHabilitationErrorMessage, habilitationAdminApi } from '@/services/habilitationApi';
import { formatCop } from '@/components/habilitacion/habilitationLabels';
import HabilitationProfilesSection from './HabilitationProfilesSection';
import type {
  HabilitationCourseType,
  HabilitationInsurer,
  HabilitationMinInsuredAmount,
  HabilitationParameters,
} from '@/types/habilitation';

type EditorState =
  | { type: 'course'; value: Partial<HabilitationCourseType> }
  | { type: 'insurer'; value: Partial<HabilitationInsurer> }
  | { type: 'amount'; value: Partial<HabilitationMinInsuredAmount> }
  | null;

const aliasesToText = (aliases?: string[] | null) => (aliases ?? []).join(', ');
const textToAliases = (text: string) => text.split(',').map((alias) => alias.trim()).filter(Boolean);

interface HabilitationParametersTabProps {
  canManage: boolean;
}

const HabilitationParametersTab: React.FC<HabilitationParametersTabProps> = ({ canManage }) => {
  const [parameters, setParameters] = useState<HabilitationParameters | null>(null);
  const [editor, setEditor] = useState<EditorState>(null);
  const [aliasesText, setAliasesText] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setParameters(await habilitationAdminApi.getParameters());
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible cargar los parámetros.'));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openEditor = (state: NonNullable<EditorState>) => {
    setEditor(state);
    setAliasesText('aliases' in state.value ? aliasesToText(state.value.aliases) : '');
  };

  const save = async () => {
    if (!editor) return;
    setIsSaving(true);
    try {
      if (editor.type === 'course') {
        await habilitationAdminApi.saveCourseType({ ...editor.value, aliases: textToAliases(aliasesText) });
      } else if (editor.type === 'insurer') {
        await habilitationAdminApi.saveInsurer({ ...editor.value, aliases: textToAliases(aliasesText) });
      } else {
        await habilitationAdminApi.saveMinInsuredAmount({ ...editor.value, min_amount: Number(editor.value.min_amount) });
      }
      toast.success('Parámetro guardado.');
      setEditor(null);
      await load();
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible guardar el parámetro.'));
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async (request: () => Promise<void>) => {
    if (!window.confirm('¿Eliminar este parámetro? Esta acción no se puede deshacer.')) return;
    try {
      await request();
      toast.success('Parámetro eliminado.');
      await load();
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible eliminar el parámetro.'));
    }
  };

  const updateValue = (patch: Record<string, unknown>) =>
    setEditor((current) => (current ? ({ ...current, value: { ...current.value, ...patch } } as EditorState) : current));

  if (!parameters) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Cargando parámetros…
      </div>
    );
  }

  const actions = (onEdit: () => void, onDelete: () => void) =>
    canManage && (
      <div className="flex justify-end gap-1">
        <Button size="icon" variant="ghost" onClick={onEdit} aria-label="Editar"><Pencil className="h-4 w-4" /></Button>
        <Button size="icon" variant="ghost" onClick={onDelete} aria-label="Eliminar" className="text-red-600 hover:text-red-700"><Trash2 className="h-4 w-4" /></Button>
      </div>
    );

  return (
    <div className="space-y-6">
      <Card className="border-none shadow-sm">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-lg">Cursos de habilitación (catálogo ProSanet)</CardTitle>
            <CardDescription>El ID es el que se usa en la importación a ProSanet. Los alias ayudan a reconocer certificados con otro nombre.</CardDescription>
          </div>
          {canManage && (
            <Button size="sm" className="gap-1" onClick={() => openEditor({ type: 'course', value: { has_expiration: true, is_active: true } })}>
              <Plus className="h-4 w-4" /> Agregar
            </Button>
          )}
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID ProSanet</TableHead>
                <TableHead>Curso</TableHead>
                <TableHead>Alias</TableHead>
                <TableHead>Vigencia</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {parameters.course_types.map((course) => (
                <TableRow key={course.id}>
                  <TableCell className="font-mono text-xs">{course.prosanet_id ?? '—'}</TableCell>
                  <TableCell className="font-medium">{course.name}</TableCell>
                  <TableCell className="max-w-[260px] text-xs text-slate-600">{aliasesToText(course.aliases) || '—'}</TableCell>
                  <TableCell>{course.has_expiration ? (course.validity_months ? `${course.validity_months} meses` : 'Según certificado') : 'Sin vencimiento'}</TableCell>
                  <TableCell><Badge variant={course.is_active ? 'default' : 'secondary'}>{course.is_active ? 'Activo' : 'Inactivo'}</Badge></TableCell>
                  <TableCell>{actions(() => openEditor({ type: 'course', value: course }), () => remove(() => habilitationAdminApi.deleteCourseType(course.id)))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <HabilitationProfilesSection hospitals={parameters.hospitals} courseTypes={parameters.course_types} canManage={canManage} onChanged={load} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-none shadow-sm">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle className="text-lg">Aseguradoras aceptadas</CardTitle>
              <CardDescription>Las pólizas de otras aseguradoras quedan para revisión.</CardDescription>
            </div>
            {canManage && (
              <Button size="sm" className="gap-1" onClick={() => openEditor({ type: 'insurer', value: { is_active: true } })}>
                <Plus className="h-4 w-4" /> Agregar
              </Button>
            )}
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Aseguradora</TableHead>
                  <TableHead>Alias</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {parameters.insurers.map((insurer) => (
                  <TableRow key={insurer.id}>
                    <TableCell className="font-medium">
                      {insurer.name}
                      {!insurer.is_active && <Badge variant="secondary" className="ml-2">Inactiva</Badge>}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">{aliasesToText(insurer.aliases) || '—'}</TableCell>
                    <TableCell>{actions(() => openEditor({ type: 'insurer', value: insurer }), () => remove(() => habilitationAdminApi.deleteInsurer(insurer.id)))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="border-none shadow-sm">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle className="text-lg">Monto mínimo asegurado por proceso</CardTitle>
              <CardDescription>Se compara con el proceso del convenio del afiliado (coincidencia parcial).</CardDescription>
            </div>
            {canManage && (
              <Button size="sm" className="gap-1" onClick={() => openEditor({ type: 'amount', value: {} })}>
                <Plus className="h-4 w-4" /> Agregar
              </Button>
            )}
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Proceso</TableHead>
                  <TableHead>Monto mínimo</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {parameters.min_insured_amounts.map((amount) => (
                  <TableRow key={amount.id}>
                    <TableCell className="font-medium">{amount.process}</TableCell>
                    <TableCell>{formatCop(amount.min_amount)}</TableCell>
                    <TableCell>{actions(() => openEditor({ type: 'amount', value: amount }), () => remove(() => habilitationAdminApi.deleteMinInsuredAmount(amount.id)))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Dialog open={editor !== null} onOpenChange={(open) => !open && setEditor(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editor?.value.id ? 'Editar' : 'Agregar'}{' '}
              {editor?.type === 'course' ? 'curso' : editor?.type === 'insurer' ? 'aseguradora' : 'monto por proceso'}
            </DialogTitle>
          </DialogHeader>

          {editor?.type === 'course' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="course-name">Nombre</Label>
                <Input id="course-name" value={editor.value.name ?? ''} onChange={(event) => updateValue({ name: event.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="course-prosanet">ID en ProSanet</Label>
                <Input id="course-prosanet" type="number" min={1} value={editor.value.prosanet_id ?? ''} onChange={(event) => updateValue({ prosanet_id: event.target.value ? Number(event.target.value) : null })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="course-code">Código</Label>
                <Input id="course-code" value={editor.value.code ?? ''} onChange={(event) => updateValue({ code: event.target.value.toUpperCase() })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="course-aliases">Alias (separados por coma)</Label>
                <Input id="course-aliases" value={aliasesText} onChange={(event) => setAliasesText(event.target.value)} placeholder="RCP, Reanimación cardiopulmonar" />
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3">
                <Label htmlFor="course-expiration">Tiene fecha de vencimiento</Label>
                <Switch id="course-expiration" checked={editor.value.has_expiration ?? true} onCheckedChange={(checked) => updateValue({ has_expiration: checked })} />
              </div>
              {editor.value.has_expiration !== false && (
                <div className="space-y-1.5">
                  <Label htmlFor="course-validity">Vigencia en meses (si el certificado no trae vencimiento)</Label>
                  <Input
                    id="course-validity"
                    type="number"
                    min={1}
                    value={editor.value.validity_months ?? ''}
                    onChange={(event) => updateValue({ validity_months: event.target.value ? Number(event.target.value) : null })}
                  />
                </div>
              )}
              <div className="flex items-center justify-between rounded-lg border p-3">
                <Label htmlFor="course-active">Activo</Label>
                <Switch id="course-active" checked={editor.value.is_active ?? true} onCheckedChange={(checked) => updateValue({ is_active: checked })} />
              </div>
            </div>
          )}

          {editor?.type === 'insurer' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="insurer-name">Nombre</Label>
                <Input id="insurer-name" value={editor.value.name ?? ''} onChange={(event) => updateValue({ name: event.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="insurer-aliases">Alias (separados por coma)</Label>
                <Input id="insurer-aliases" value={aliasesText} onChange={(event) => setAliasesText(event.target.value)} placeholder="Seguros del Estado S.A." />
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3">
                <Label htmlFor="insurer-active">Activa</Label>
                <Switch id="insurer-active" checked={editor.value.is_active ?? true} onCheckedChange={(checked) => updateValue({ is_active: checked })} />
              </div>
            </div>
          )}

          {editor?.type === 'amount' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="amount-process">Proceso</Label>
                <Input id="amount-process" value={editor.value.process ?? ''} onChange={(event) => updateValue({ process: event.target.value.toUpperCase() })} placeholder="AUXILIAR" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="amount-value">Monto mínimo asegurado (COP)</Label>
                <Input id="amount-value" type="number" min={1} value={editor.value.min_amount ?? ''} onChange={(event) => updateValue({ min_amount: event.target.value })} />
                <p className="text-xs text-slate-500">{formatCop(Number(editor.value.min_amount) || null)}</p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditor(null)}>Cancelar</Button>
            <Button onClick={save} disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default HabilitationParametersTab;
