import { useState } from 'react';
import { CalendarClock, FileCheck2, FileSpreadsheet, ListChecks, SlidersHorizontal } from 'lucide-react';
import AdminLayout from '@/components/admin/AdminLayout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePermissions } from '@/hooks/usePermissions';
import HabilitationComplianceTab from '@/components/admin/habilitacion/HabilitationComplianceTab';
import HabilitationDocumentsTab from '@/components/admin/habilitacion/HabilitationDocumentsTab';
import HabilitationExportsTab from '@/components/admin/habilitacion/HabilitationExportsTab';
import HabilitationExpirationsTab from '@/components/admin/habilitacion/HabilitationExpirationsTab';
import HabilitationParametersTab from '@/components/admin/habilitacion/HabilitationParametersTab';

export default function AdminHabilitacionPage() {
  const { can } = usePermissions();
  const canManage = can('habilitation.manage');
  const [exportsRefreshKey, setExportsRefreshKey] = useState(0);

  return (
    <AdminLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Documentos de habilitación</h1>
          <p className="max-w-3xl text-slate-600">
            Revisa los cursos y pólizas que cargan los afiliados, exporta los aprobados para ProSanet y haz seguimiento a los
            vencimientos y recordatorios.
          </p>
        </div>

        <Tabs defaultValue="documents" className="space-y-6">
          <TabsList className="flex h-auto flex-wrap justify-start gap-1">
            <TabsTrigger value="documents" className="gap-2"><FileCheck2 className="h-4 w-4" /> Documentos</TabsTrigger>
            <TabsTrigger value="exports" className="gap-2"><FileSpreadsheet className="h-4 w-4" /> Exportar a ProSanet</TabsTrigger>
            <TabsTrigger value="compliance" className="gap-2"><ListChecks className="h-4 w-4" /> Cumplimiento</TabsTrigger>
            <TabsTrigger value="expirations" className="gap-2"><CalendarClock className="h-4 w-4" /> Vencimientos y recordatorios</TabsTrigger>
            <TabsTrigger value="parameters" className="gap-2"><SlidersHorizontal className="h-4 w-4" /> Parámetros</TabsTrigger>
          </TabsList>

          <TabsContent value="documents">
            <HabilitationDocumentsTab canManage={canManage} onDocumentsChanged={() => setExportsRefreshKey((key) => key + 1)} />
          </TabsContent>
          <TabsContent value="exports">
            <HabilitationExportsTab canManage={canManage} refreshKey={exportsRefreshKey} />
          </TabsContent>
          <TabsContent value="compliance">
            <HabilitationComplianceTab />
          </TabsContent>
          <TabsContent value="expirations">
            <HabilitationExpirationsTab />
          </TabsContent>
          <TabsContent value="parameters">
            <HabilitationParametersTab canManage={canManage} />
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
}
