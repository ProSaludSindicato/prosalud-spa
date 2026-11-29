import { useState, type ReactNode } from 'react';
import { CalendarClock, FileCheck2, FileSpreadsheet, ListChecks, SlidersHorizontal } from 'lucide-react';
import AdminLayout from '@/components/admin/AdminLayout';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePermissions } from '@/hooks/usePermissions';
import HabilitationComplianceTab from '@/components/admin/habilitacion/HabilitationComplianceTab';
import HabilitationDocumentsTab from '@/components/admin/habilitacion/HabilitationDocumentsTab';
import HabilitationExportsTab from '@/components/admin/habilitacion/HabilitationExportsTab';
import HabilitationExpirationsTab from '@/components/admin/habilitacion/HabilitationExpirationsTab';
import HabilitationParametersTab from '@/components/admin/habilitacion/HabilitationParametersTab';

type TabKey = 'documents' | 'exports' | 'compliance' | 'expirations' | 'parameters';

const TAB_TRIGGER_CLASS =
  'gap-2 text-slate-600 hover:bg-white/70 hover:text-slate-900 data-[state=active]:bg-primary-prosalud data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:hover:bg-primary-prosalud';

export default function AdminHabilitacionPage() {
  const { can } = usePermissions();
  const canManage = can('habilitation.manage');
  const [exportsRefreshKey, setExportsRefreshKey] = useState(0);
  const [activeTab, setActiveTab] = useState<TabKey>('documents');
  // Las pestañas ya visitadas se mantienen montadas: al volver a ellas se ven al instante, sin recargar.
  const [visitedTabs, setVisitedTabs] = useState<Set<TabKey>>(() => new Set<TabKey>(['documents']));

  const [reloadKeys, setReloadKeys] = useState<Partial<Record<TabKey, number>>>({});

  const changeTab = (value: string) => {
    const tab = value as TabKey;
    setActiveTab(tab);
    if (visitedTabs.has(tab)) {
      setReloadKeys((current) => ({ ...current, [tab]: (current[tab] ?? 0) + 1 }));
    } else {
      setVisitedTabs((current) => new Set(current).add(tab));
    }
  };

  const tabContent = (tab: TabKey, content: ReactNode) =>
    visitedTabs.has(tab) && (
      <TabsContent value={tab} forceMount className="data-[state=inactive]:hidden">
        {content}
      </TabsContent>
    );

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

        <Tabs value={activeTab} onValueChange={changeTab} className="space-y-6">
          <TabsList className="flex h-auto flex-wrap justify-start gap-1">
            <TabsTrigger value="documents" className={TAB_TRIGGER_CLASS}><FileCheck2 className="h-4 w-4" /> Documentos</TabsTrigger>
            <TabsTrigger value="exports" className={TAB_TRIGGER_CLASS}><FileSpreadsheet className="h-4 w-4" /> Exportar a ProSanet</TabsTrigger>
            <TabsTrigger value="compliance" className={TAB_TRIGGER_CLASS}><ListChecks className="h-4 w-4" /> Cumplimiento</TabsTrigger>
            <TabsTrigger value="expirations" className={TAB_TRIGGER_CLASS}><CalendarClock className="h-4 w-4" /> Vencimientos y recordatorios</TabsTrigger>
            <TabsTrigger value="parameters" className={TAB_TRIGGER_CLASS}><SlidersHorizontal className="h-4 w-4" /> Parámetros</TabsTrigger>
          </TabsList>

          {tabContent('documents', <HabilitationDocumentsTab canManage={canManage} onDocumentsChanged={() => setExportsRefreshKey((key) => key + 1)} />)}
          {tabContent('exports', <HabilitationExportsTab canManage={canManage} refreshKey={exportsRefreshKey} />)}
          {tabContent('compliance', <HabilitationComplianceTab reloadKey={reloadKeys.compliance} />)}
          {tabContent('expirations', <HabilitationExpirationsTab reloadKey={reloadKeys.expirations} />)}
          {tabContent('parameters', <HabilitationParametersTab canManage={canManage} />)}
        </Tabs>
      </div>
    </AdminLayout>
  );
}
