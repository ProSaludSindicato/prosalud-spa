import React, { useState } from 'react';
import { Loader2, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MultiSelect } from '@/components/ui/multi-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { getHabilitationErrorMessage, habilitationAdminApi } from '@/services/habilitationApi';
import { formatCourseName } from '@/components/habilitacion/habilitationLabels';
import type { HabilitationCourseType, HabilitationHospital, HabilitationRequirementProfile } from '@/types/habilitation';

const toList = (text: string) => text.split(',').map((item) => item.trim()).filter(Boolean);

interface HabilitationProfilesSectionProps {
  hospitals: HabilitationHospital[];
  courseTypes: HabilitationCourseType[];
  canManage: boolean;
  onChanged: () => Promise<void>;
}

const HabilitationProfilesSection: React.FC<HabilitationProfilesSectionProps> = ({ hospitals, courseTypes, canManage, onChanged }) => {
  const [hospitalAliases, setHospitalAliases] = useState<Record<number, string>>({});
  const [editing, setEditing] = useState<Partial<HabilitationRequirementProfile> | null>(null);
  const [aliasesText, setAliasesText] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const courseOptions = courseTypes
    .filter((course) => course.prosanet_id !== null)
    .map((course) => ({ value: String(course.prosanet_id), label: `${course.prosanet_id}: ${formatCourseName(course.name)}` }));
  const courseName = (prosanetId: number) => courseTypes.find((course) => course.prosanet_id === prosanetId)?.name ?? String(prosanetId);

  const saveHospital = async (hospital: HabilitationHospital) => {
    try {
      await habilitationAdminApi.updateHospital({ id: hospital.id, name: hospital.name, aliases: toList(hospitalAliases[hospital.id] ?? hospital.aliases.join(', ')) });
      toast.success('Alias del hospital guardados.');
      await onChanged();
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible guardar el hospital.'));
    }
  };

  const openProfile = (profile: Partial<HabilitationRequirementProfile>) => {
    setEditing(profile);
    setAliasesText((profile.process_aliases ?? []).join(', '));
  };

  const saveProfile = async () => {
    if (!editing) return;
    setIsSaving(true);
    try {
      await habilitationAdminApi.saveProfile({ ...editing, process_aliases: toList(aliasesText) });
      toast.success('Perfil guardado.');
      setEditing(null);
      await onChanged();
    } catch (error) {
      toast.error(getHabilitationErrorMessage(error, 'No fue posible guardar el perfil.'));
    } finally {
      setIsSaving(false);
    }
  };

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

  return (
    <Card className="border-none shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg">Hospitales y perfiles (checklist de cursos obligatorios)</CardTitle>
        <CardDescription>
          Cada afiliado se asigna al hospital cuyo alias aparece en el cliente de su convenio en ProSanet, y al perfil cuyo alias de cargo
          aparece en su cargo (gana el alias más específico).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        {hospitals.map((hospital) => (
          <div key={hospital.id} className="space-y-3">
            <div className="flex flex-col gap-2 md:flex-row md:items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor={`hospital-${hospital.id}`} className="text-base font-semibold text-slate-900">{hospital.name}</Label>
                <Input
                  id={`hospital-${hospital.id}`}
                  value={hospitalAliases[hospital.id] ?? hospital.aliases.join(', ')}
                  onChange={(event) => setHospitalAliases((current) => ({ ...current, [hospital.id]: event.target.value }))}
                  placeholder="Alias del cliente en ProSanet, separados por coma"
                  disabled={!canManage}
                />
              </div>
              {canManage && (
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="gap-1" onClick={() => saveHospital(hospital)}><Save className="h-4 w-4" /> Guardar alias</Button>
                  <Button size="sm" className="gap-1" onClick={() => openProfile({ habilitation_hospital_id: hospital.id, process_aliases: [], course_prosanet_ids: [] })}>
                    <Plus className="h-4 w-4" /> Perfil
                  </Button>
                </div>
              )}
            </div>
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Perfil</TableHead>
                    <TableHead>Cargos que aplican (alias)</TableHead>
                    <TableHead>Cursos obligatorios</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {hospital.profiles.map((profile) => (
                    <TableRow key={profile.id}>
                      <TableCell className="font-medium">{profile.name}</TableCell>
                      <TableCell className="max-w-[260px] text-xs text-slate-600">
                        {profile.process_aliases.length > 0 ? profile.process_aliases.join(', ') : <Badge variant="outline" className="text-amber-700">Sin alias: no se asigna</Badge>}
                      </TableCell>
                      <TableCell className="max-w-[340px] text-xs text-slate-600" title={profile.course_prosanet_ids.map(courseName).join('\n')}>
                        {profile.course_prosanet_ids.length} cursos · {profile.course_prosanet_ids.join(', ')}
                      </TableCell>
                      <TableCell>
                        {canManage && (
                          <div className="flex justify-end gap-1">
                            <Button size="icon" variant="ghost" aria-label="Editar perfil" onClick={() => openProfile(profile)}><Pencil className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" aria-label="Eliminar perfil" className="text-red-600 hover:text-red-700" onClick={() => deleteProfile(profile)}><Trash2 className="h-4 w-4" /></Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        ))}
      </CardContent>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? 'Editar perfil' : 'Nuevo perfil'}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="profile-name">Nombre</Label>
                <Input id="profile-name" value={editing.name ?? ''} onChange={(event) => setEditing({ ...editing, name: event.target.value.toUpperCase() })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-aliases">Cargos que aplican (separados por coma)</Label>
                <Input id="profile-aliases" value={aliasesText} onChange={(event) => setAliasesText(event.target.value)} placeholder="AUXILIAR DE ENFERMERIA, AUXILIAR ENFERMERIA" />
                <p className="text-xs text-slate-500">Se compara con el cargo del convenio en ProSanet, ignorando tildes y “(A)”.</p>
              </div>
              <div className="space-y-1.5">
                <Label>Cursos obligatorios</Label>
                <MultiSelect
                  options={courseOptions}
                  selected={(editing.course_prosanet_ids ?? []).map(String)}
                  onSelectionChange={(selected) => setEditing({ ...editing, course_prosanet_ids: selected.map(Number).sort((a, b) => a - b) })}
                  placeholder="Selecciona los cursos"
                  maxDisplay={4}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={saveProfile} disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default HabilitationProfilesSection;
