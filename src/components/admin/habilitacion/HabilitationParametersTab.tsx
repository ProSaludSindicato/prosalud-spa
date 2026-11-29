import React, { useCallback, useEffect, useState } from 'react';
import { BadgeDollarSign, BookOpen, Building2, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { getHabilitationErrorMessage, habilitationAdminApi } from '@/services/habilitationApi';
import { formatCop, formatCourseName, matchesSearch } from '@/components/habilitacion/habilitationLabels';
import HabilitationProfilesSection from './HabilitationProfilesSection';
import HabilitationParametersImport from './HabilitationParametersImport';
import { EmptyRow, ParameterSectionHeader, RowActions, ScrollTable } from './HabilitationParameterLayout';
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

type SectionKey = 'courses' | 'profiles' | 'insurers' | 'amounts';

const aliasesToText = (aliases?: string[] | null) => (aliases ?? []).join(', ');
const textToAliases = (text: string) => text.split(',').map((alias) => alias.trim()).filter(Boolean);

const validityLabel = (course: HabilitationCourseType) =>
  course.has_expiration ? (course.validity_months ? `${course.validity_months} meses` : 'Según certificado') : 'Sin vencimiento';

interface HabilitationParametersTabProps {
  canManage: boolean;
}

const HabilitationParametersTab: React.FC<HabilitationParametersTabProps> = ({ canManage }) => {
  const [parameters, setParameters] = useState<HabilitationParameters | null>(null);
  const [section, setSection] = useState<SectionKey>('courses');
  const [search, setSearch] = useState('');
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

  const changeSection = (next: SectionKey) => {
    setSection(next);
    setSearch('');
  };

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

  const profileCount = parameters.hospitals.reduce((total, hospital) => total + hospital.profiles.length, 0);
  const sections: Array<{ key: SectionKey; label: string; icon: React.ElementType; count: number }> = [
    { key: 'courses', label: 'Catálogo de cursos', icon: BookOpen, count: parameters.course_types.length },
    { key: 'profiles', label: 'Checklist por hospital', icon: Building2, count: profileCount },
    { key: 'insurers', label: 'Aseguradoras', icon: ShieldCheck, count: parameters.insurers.length },
    { key: 'amounts', label: 'Montos asegurados', icon: BadgeDollarSign, count: parameters.min_insured_amounts.length },
  ];

  const courses = parameters.course_types.filter((course) => matchesSearch(search, course.prosanet_id, course.name, ...(course.aliases ?? [])));
  const insurers = parameters.insurers.filter((insurer) => matchesSearch(search, insurer.name, ...(insurer.aliases ?? [])));
  const amounts = parameters.min_insured_amounts.filter((amount) => matchesSearch(search, amount.process));

  return (
    <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
      <div className="space-y-4">
        <nav aria-label="Secciones de parámetros" className="flex gap-1 overflow-x-auto lg:flex-col">
          {sections.map(({ key, label, icon: Icon, count }) => (
            <button
              key={key}
              type="button"
              onClick={() => changeSection(key)}
              aria-current={section === key ? 'page' : undefined}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors',
                section === key ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-600 hover:bg-white/70 hover:text-slate-900',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1 whitespace-nowrap">{label}</span>
              <span className="rounded-full bg-slate-100 px-2 text-xs text-slate-500">{count}</span>
            </button>
          ))}
        </nav>
        <HabilitationParametersImport canManage={canManage} onImported={load} />
      </div>

      <Card className="min-w-0 border-none shadow-sm">
        <CardContent className="space-y-4 p-4 sm:p-6">
          {section === 'courses' && (
            <>
              <ParameterSectionHeader
                title="Catálogo de cursos"
                description="El ID es el que usa la importación a ProSanet. Los alias ayudan a reconocer certificados con otro nombre."
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Buscar por ID, nombre o alias"
                onAdd={canManage ? () => openEditor({ type: 'course', value: { has_expiration: true, is_active: true } }) : undefined}
              />
              <ScrollTable>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">ID</TableHead>
                      <TableHead>Curso</TableHead>
                      <TableHead className="w-40">Vigencia</TableHead>
                      {canManage && <TableHead className="w-24" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {courses.length === 0 && <EmptyRow colSpan={canManage ? 4 : 3} />}
                    {courses.map((course) => (
                      <TableRow key={course.id} className={cn(!course.is_active && 'opacity-60')}>
                        <TableCell className="py-2 font-mono text-xs text-slate-500">{course.prosanet_id ?? '—'}</TableCell>
                        <TableCell className="py-2">
                          <p className="text-sm font-medium text-slate-900">
                            {formatCourseName(course.name)}
                            {!course.is_active && <Badge variant="secondary" className="ml-2">Inactivo</Badge>}
                          </p>
                          {(course.aliases ?? []).length > 0 && (
                            <p className="line-clamp-1 text-xs text-slate-500" title={aliasesToText(course.aliases)}>
                              También: {aliasesToText(course.aliases)}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="py-2 text-sm text-slate-600">{validityLabel(course)}</TableCell>
                        {canManage && (
                          <TableCell className="py-2">
                            <RowActions
                              label={course.name}
                              onEdit={() => openEditor({ type: 'course', value: course })}
                              onDelete={() => remove(() => habilitationAdminApi.deleteCourseType(course.id))}
                            />
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollTable>
            </>
          )}

          {section === 'profiles' && (
            <HabilitationProfilesSection hospitals={parameters.hospitals} courseTypes={parameters.course_types} canManage={canManage} onChanged={load} />
          )}

          {section === 'insurers' && (
            <>
              <ParameterSectionHeader
                title="Aseguradoras aceptadas"
                description="Las pólizas de otras aseguradoras quedan para revisión manual."
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Buscar aseguradora"
                onAdd={canManage ? () => openEditor({ type: 'insurer', value: { is_active: true } }) : undefined}
              />
              <ScrollTable>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Aseguradora</TableHead>
                      <TableHead>Alias</TableHead>
                      {canManage && <TableHead className="w-24" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {insurers.length === 0 && <EmptyRow colSpan={canManage ? 3 : 2} />}
                    {insurers.map((insurer) => (
                      <TableRow key={insurer.id} className={cn(!insurer.is_active && 'opacity-60')}>
                        <TableCell className="py-2 font-medium">
                          {insurer.name}
                          {!insurer.is_active && <Badge variant="secondary" className="ml-2">Inactiva</Badge>}
                        </TableCell>
                        <TableCell className="py-2 text-xs text-slate-500">{aliasesToText(insurer.aliases) || '—'}</TableCell>
                        {canManage && (
                          <TableCell className="py-2">
                            <RowActions
                              label={insurer.name}
                              onEdit={() => openEditor({ type: 'insurer', value: insurer })}
                              onDelete={() => remove(() => habilitationAdminApi.deleteInsurer(insurer.id))}
                            />
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollTable>
            </>
          )}

          {section === 'amounts' && (
            <>
              <ParameterSectionHeader
                title="Monto mínimo asegurado por proceso"
                description="Se usa el proceso más específico contenido en el cargo del convenio del afiliado."
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Buscar proceso"
                onAdd={canManage ? () => openEditor({ type: 'amount', value: {} }) : undefined}
              />
              <ScrollTable>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Proceso</TableHead>
                      <TableHead className="w-44 text-right">Monto mínimo</TableHead>
                      {canManage && <TableHead className="w-24" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {amounts.length === 0 && <EmptyRow colSpan={canManage ? 3 : 2} />}
                    {amounts.map((amount) => (
                      <TableRow key={amount.id}>
                        <TableCell className="py-2 font-medium">{amount.process}</TableCell>
                        <TableCell className="py-2 text-right tabular-nums">{formatCop(amount.min_amount)}</TableCell>
                        {canManage && (
                          <TableCell className="py-2">
                            <RowActions
                              label={amount.process}
                              onEdit={() => openEditor({ type: 'amount', value: amount })}
                              onDelete={() => remove(() => habilitationAdminApi.deleteMinInsuredAmount(amount.id))}
                            />
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollTable>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={editor !== null} onOpenChange={(open) => !open && setEditor(null)}>
        <DialogContent className="flex max-h-[90vh] max-w-lg flex-col gap-0 p-0">
          <DialogHeader className="border-b px-6 py-4">
            <DialogTitle>
              {editor?.value.id ? 'Editar' : 'Agregar'}{' '}
              {editor?.type === 'course' ? 'curso' : editor?.type === 'insurer' ? 'aseguradora' : 'monto por proceso'}
            </DialogTitle>
            <DialogDescription className="sr-only">Formulario del parámetro</DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
            {editor?.type === 'course' && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="course-name">Nombre</Label>
                  <Input id="course-name" value={editor.value.name ?? ''} onChange={(event) => updateValue({ name: event.target.value })} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="course-prosanet">ID en ProSanet</Label>
                    <Input id="course-prosanet" type="number" min={1} value={editor.value.prosanet_id ?? ''} onChange={(event) => updateValue({ prosanet_id: event.target.value ? Number(event.target.value) : null })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="course-code">Código interno</Label>
                    <Input id="course-code" value={editor.value.code ?? ''} onChange={(event) => updateValue({ code: event.target.value.toUpperCase() })} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="course-aliases">Alias (separados por coma)</Label>
                  <Input id="course-aliases" value={aliasesText} onChange={(event) => setAliasesText(event.target.value)} placeholder="RCP, Reanimación cardiopulmonar" />
                </div>
                <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                  <Label htmlFor="course-expiration">Tiene fecha de vencimiento</Label>
                  <Switch id="course-expiration" checked={editor.value.has_expiration ?? true} onCheckedChange={(checked) => updateValue({ has_expiration: checked })} />
                </div>
                {editor.value.has_expiration !== false && (
                  <div className="space-y-1.5">
                    <Label htmlFor="course-validity">Vigencia en meses</Label>
                    <Input
                      id="course-validity"
                      type="number"
                      min={1}
                      value={editor.value.validity_months ?? ''}
                      onChange={(event) => updateValue({ validity_months: event.target.value ? Number(event.target.value) : null })}
                    />
                    <p className="text-xs text-slate-500">Solo se usa si el certificado no trae fecha de vencimiento.</p>
                  </div>
                )}
                <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                  <Label htmlFor="course-active">Activo</Label>
                  <Switch id="course-active" checked={editor.value.is_active ?? true} onCheckedChange={(checked) => updateValue({ is_active: checked })} />
                </div>
              </>
            )}

            {editor?.type === 'insurer' && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="insurer-name">Nombre</Label>
                  <Input id="insurer-name" value={editor.value.name ?? ''} onChange={(event) => updateValue({ name: event.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="insurer-aliases">Alias (separados por coma)</Label>
                  <Input id="insurer-aliases" value={aliasesText} onChange={(event) => setAliasesText(event.target.value)} placeholder="Seguros del Estado S.A." />
                </div>
                <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                  <Label htmlFor="insurer-active">Activa</Label>
                  <Switch id="insurer-active" checked={editor.value.is_active ?? true} onCheckedChange={(checked) => updateValue({ is_active: checked })} />
                </div>
              </>
            )}

            {editor?.type === 'amount' && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="amount-process">Proceso</Label>
                  <Input id="amount-process" value={editor.value.process ?? ''} onChange={(event) => updateValue({ process: event.target.value.toUpperCase() })} placeholder="AUXILIAR" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="amount-value">Monto mínimo asegurado (COP)</Label>
                  <Input id="amount-value" type="number" min={1} value={editor.value.min_amount ?? ''} onChange={(event) => updateValue({ min_amount: event.target.value })} />
                  <p className="text-xs text-slate-500">{formatCop(Number(editor.value.min_amount) || null)}</p>
                </div>
              </>
            )}
          </div>

          <DialogFooter className="border-t px-6 py-4">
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
