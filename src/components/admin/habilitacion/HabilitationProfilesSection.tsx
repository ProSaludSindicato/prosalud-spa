import React, { useMemo, useState } from 'react';
import { Check, Loader2, Pencil, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { getHabilitationErrorMessage, habilitationAdminApi } from '@/services/habilitationApi';
import { formatCourseName, matchesSearch } from '@/components/habilitacion/habilitationLabels';
import { EmptyRow, ParameterSectionHeader, RowActions, ScrollTable } from './HabilitationParameterLayout';
import type { HabilitationCourseType, HabilitationHospital, HabilitationRequirementProfile } from '@/types/habilitation';

const toList = (text: string) => text.split(',').map((item) => item.trim()).filter(Boolean);

interface CoursePickerProps {
  courseTypes: HabilitationCourseType[];
  selected: number[];
  onChange: (selected: number[]) => void;
}

const CoursePicker: React.FC<CoursePickerProps> = ({ courseTypes, selected, onChange }) => {
  const [search, setSearch] = useState('');
  const [onlySelected, setOnlySelected] = useState(false);

  const courses = courseTypes
    .filter((course): course is HabilitationCourseType & { prosanet_id: number } => course.prosanet_id !== null)
    .filter((course) => (!onlySelected || selected.includes(course.prosanet_id)) && matchesSearch(search, course.prosanet_id, course.name));

  const toggle = (prosanetId: number) =>
    onChange(
      selected.includes(prosanetId)
        ? selected.filter((id) => id !== prosanetId)
        : [...selected, prosanetId].sort((a, b) => a - b),
    );

  return (
    <div className="rounded-lg border">
      <div className="flex flex-col gap-2 border-b p-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar curso por ID o nombre" className="h-8 pl-8 text-sm" />
        </div>
        <div className="flex items-center gap-1">
          <Button type="button" size="sm" variant={onlySelected ? 'secondary' : 'ghost'} className="h-8 text-xs" onClick={() => setOnlySelected((value) => !value)}>
            {selected.length} seleccionados
          </Button>
          {selected.length > 0 && (
            <Button type="button" size="sm" variant="ghost" className="h-8 text-xs text-slate-500" onClick={() => onChange([])}>
              Limpiar
            </Button>
          )}
        </div>
      </div>
      <ul className="max-h-64 overflow-y-auto p-1" role="listbox" aria-multiselectable="true" aria-label="Cursos obligatorios">
        {courses.length === 0 && <li className="py-6 text-center text-sm text-slate-500">No hay cursos con este filtro.</li>}
        {courses.map((course) => {
          const isSelected = selected.includes(course.prosanet_id);
          return (
            <li key={course.prosanet_id} role="option" aria-selected={isSelected}>
              <label className={cn('flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50', isSelected && 'bg-slate-50')}>
                <Checkbox checked={isSelected} onCheckedChange={() => toggle(course.prosanet_id)} className="mt-0.5" />
                <span className="w-7 shrink-0 font-mono text-xs leading-5 text-slate-400">{course.prosanet_id}</span>
                <span className="min-w-0 flex-1 leading-5 text-slate-700">{formatCourseName(course.name)}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

interface HabilitationProfilesSectionProps {
  hospitals: HabilitationHospital[];
  courseTypes: HabilitationCourseType[];
  canManage: boolean;
  onChanged: () => Promise<void>;
}

const HabilitationProfilesSection: React.FC<HabilitationProfilesSectionProps> = ({ hospitals, courseTypes, canManage, onChanged }) => {
  const [hospitalId, setHospitalId] = useState<number | null>(hospitals[0]?.id ?? null);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Partial<HabilitationRequirementProfile> | null>(null);
  const [aliasesText, setAliasesText] = useState('');
  const [editingHospital, setEditingHospital] = useState<HabilitationHospital | null>(null);
  const [hospitalAliasesText, setHospitalAliasesText] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const hospital = hospitals.find((item) => item.id === hospitalId) ?? hospitals[0];
  const courseNames = useMemo(
    () => new Map(courseTypes.filter((course) => course.prosanet_id !== null).map((course) => [course.prosanet_id as number, formatCourseName(course.name)])),
    [courseTypes],
  );
  const profiles = (hospital?.profiles ?? []).filter((profile) => matchesSearch(search, profile.name, ...profile.process_aliases));

  const openProfile = (profile: Partial<HabilitationRequirementProfile>) => {
    setEditing(profile);
    setAliasesText((profile.process_aliases ?? []).join(', '));
  };

  const openHospital = (target: HabilitationHospital) => {
    setEditingHospital(target);
    setHospitalAliasesText(target.aliases.join(', '));
  };

  const persist = async (request: () => Promise<unknown>, success: string, failure: string, onDone: () => void) => {
    setIsSaving(true);
    try {
      await request();
      toast.success(success);
      onDone();
      await onChanged();
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, failure));
    } finally {
      setIsSaving(false);
    }
  };

  const saveProfile = () =>
    editing &&
    persist(
      () => habilitationAdminApi.saveProfile({ ...editing, process_aliases: toList(aliasesText) }),
      'Perfil guardado.',
      'No fue posible guardar el perfil.',
      () => setEditing(null),
    );

  const saveHospital = () =>
    editingHospital &&
    persist(
      () => habilitationAdminApi.updateHospital({ id: editingHospital.id, name: editingHospital.name, aliases: toList(hospitalAliasesText) }),
      'Alias del hospital guardados.',
      'No fue posible guardar el hospital.',
      () => setEditingHospital(null),
    );

  const deleteProfile = async (profile: HabilitationRequirementProfile) => {
    if (!window.confirm(`¿Eliminar el perfil ${profile.name}? Esta acción no se puede deshacer.`)) return;
    try {
      await habilitationAdminApi.deleteProfile(profile.id);
      toast.success('Perfil eliminado.');
      await onChanged();
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible eliminar el perfil.'));
    }
  };

  if (!hospital) {
    return <p className="py-8 text-center text-sm text-slate-500">No hay hospitales configurados.</p>;
  }

  return (
    <div className="space-y-4">
      <ParameterSectionHeader
        title="Checklist por hospital"
        description="Cada afiliado toma el perfil de su hospital cuyo cargo coincide con el de su convenio en ProSanet (gana el más específico)."
      />

      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Hospital">
        {hospitals.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === hospital.id}
            onClick={() => { setHospitalId(item.id); setSearch(''); }}
            className={cn(
              'flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors',
              item.id === hospital.id ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900',
            )}
          >
            {item.name}
            <span className="text-xs text-slate-400">{item.profiles.length}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
        <span>Se reconoce en ProSanet como:</span>
        {hospital.aliases.length > 0
          ? hospital.aliases.map((alias) => <Badge key={alias} variant="outline" className="font-normal">{alias}</Badge>)
          : <span className="text-amber-700">sin alias</span>}
        {canManage && (
          <Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-xs" onClick={() => openHospital(hospital)}>
            <Pencil className="h-3 w-3" /> Editar
          </Button>
        )}
      </div>

      <ParameterSectionHeader
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Buscar perfil o cargo"
        onAdd={canManage ? () => openProfile({ habilitation_hospital_id: hospital.id, process_aliases: [], course_prosanet_ids: [] }) : undefined}
        addLabel="Nuevo perfil"
      />

      <ScrollTable>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Perfil y cargos que aplican</TableHead>
              <TableHead className="w-36">Cursos</TableHead>
              {canManage && <TableHead className="w-24" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {profiles.length === 0 && <EmptyRow colSpan={canManage ? 3 : 2} />}
            {profiles.map((profile) => (
              <TableRow key={profile.id}>
                <TableCell className="py-2">
                  <p className="text-sm font-medium text-slate-900">{profile.name}</p>
                  {profile.process_aliases.length > 0 ? (
                    <p className="line-clamp-1 text-xs text-slate-500" title={profile.process_aliases.join(', ')}>{profile.process_aliases.join(', ')}</p>
                  ) : (
                    <p className="text-xs text-amber-700">Sin cargos: no se asigna a nadie</p>
                  )}
                </TableCell>
                <TableCell className="py-2">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button size="sm" variant="outline" className="h-7 text-xs">{profile.course_prosanet_ids.length} cursos</Button>
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-80 p-0">
                      <p className="border-b px-3 py-2 text-xs font-medium text-slate-500">{profile.name}</p>
                      <ul className="max-h-64 space-y-1 overflow-y-auto p-3 text-sm">
                        {profile.course_prosanet_ids.map((id) => (
                          <li key={id} className="flex gap-2">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            <span className="w-6 shrink-0 font-mono text-xs leading-5 text-slate-400">{id}</span>
                            <span className="leading-5 text-slate-700">{courseNames.get(id) ?? 'Curso no encontrado'}</span>
                          </li>
                        ))}
                      </ul>
                    </PopoverContent>
                  </Popover>
                </TableCell>
                {canManage && (
                  <TableCell className="py-2">
                    <RowActions label={profile.name} onEdit={() => openProfile(profile)} onDelete={() => deleteProfile(profile)} />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollTable>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="flex max-h-[90vh] max-w-xl flex-col gap-0 p-0 sm:max-w-xl">
          <DialogHeader className="border-b px-6 py-4">
            <DialogTitle>{editing?.id ? 'Editar perfil' : 'Nuevo perfil'}</DialogTitle>
            <DialogDescription>{hospital.name}</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
              <div className="space-y-1.5">
                <Label htmlFor="profile-name">Nombre</Label>
                <Input id="profile-name" value={editing.name ?? ''} onChange={(event) => setEditing({ ...editing, name: event.target.value.toUpperCase() })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-aliases">Cargos que aplican</Label>
                <Textarea
                  id="profile-aliases"
                  rows={2}
                  value={aliasesText}
                  onChange={(event) => setAliasesText(event.target.value)}
                  placeholder="AUXILIAR DE ENFERMERIA, AUXILIAR ENFERMERIA"
                  className="resize-none"
                />
                <p className="text-xs text-slate-500">Separados por coma. Se comparan con el cargo del convenio en ProSanet, sin tildes ni “(A)”.</p>
              </div>
              <div className="space-y-1.5">
                <Label>Cursos obligatorios</Label>
                <CoursePicker
                  courseTypes={courseTypes}
                  selected={editing.course_prosanet_ids ?? []}
                  onChange={(selected) => setEditing({ ...editing, course_prosanet_ids: selected })}
                />
              </div>
            </div>
          )}
          <DialogFooter className="border-t px-6 py-4">
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={saveProfile} disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editingHospital !== null} onOpenChange={(open) => !open && setEditingHospital(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Alias de {editingHospital?.name}</DialogTitle>
            <DialogDescription>Textos que aparecen en el cliente del convenio en ProSanet (por ejemplo “HLM - GRUPO 1”).</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="hospital-aliases">Alias (separados por coma)</Label>
            <Input id="hospital-aliases" value={hospitalAliasesText} onChange={(event) => setHospitalAliasesText(event.target.value)} placeholder="LA MARIA, HLM" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingHospital(null)}>Cancelar</Button>
            <Button onClick={saveHospital} disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default HabilitationProfilesSection;
