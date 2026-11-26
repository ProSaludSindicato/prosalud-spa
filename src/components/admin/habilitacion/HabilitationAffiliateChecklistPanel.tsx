import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, CircleDashed, Clock, Database, FileText, Settings2 } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import {
  buildChecklistSections,
  formatCourseName,
  formatDate,
  formatDateTime,
  type ChecklistSectionKey,
} from '@/components/habilitacion/habilitationLabels';
import type { HabilitationAffiliateFile, HabilitationChecklistItem, HabilitationDocument } from '@/types/habilitation';

type SectionKey = ChecklistSectionKey | 'extras';

interface PanelRow {
  key: string;
  label: string;
  detail: string | null;
  icon: typeof CheckCircle2;
  iconClass: string;
  documentId: number | null;
}

const SECTION_STYLES: Record<SectionKey, { icon: typeof CheckCircle2; iconClass: string; titleClass: string }> = {
  in_review: { icon: Clock, iconClass: 'text-amber-500', titleClass: 'text-amber-700' },
  missing: { icon: CircleDashed, iconClass: 'text-red-500', titleClass: 'text-red-700' },
  compliant: { icon: CheckCircle2, iconClass: 'text-emerald-600', titleClass: 'text-emerald-700' },
  extras: { icon: FileText, iconClass: 'text-slate-400', titleClass: 'text-slate-600' },
};

/** Solo se muestra un detalle cuando aporta algo que el título de la sección no dice. */
const requirementDetail = (item: HabilitationChecklistItem, section: ChecklistSectionKey): string | null => {
  if (section === 'in_review') {
    if (item.status === 'missing') return null;
    if (item.status === 'expired') return `Reemplaza uno vencido el ${formatDate(item.expires_at)}`;
    return item.expires_at ? `Renovación · vigente hasta ${formatDate(item.expires_at)}` : 'Renovación';
  }
  if (item.status === 'expired') return `${item.source === 'platform' ? 'Aprobado aquí' : 'ProSanet'} · venció ${formatDate(item.expires_at)}`;
  if (section !== 'compliant') return null;
  const origin = item.source === 'platform' ? 'Aprobado aquí' : 'ProSanet';
  if (item.status === 'no_expiration_registered') return `${origin} · sin vencimiento`;
  return `${origin} · ${item.status === 'expiring' ? 'por vencer' : 'vence'} ${formatDate(item.expires_at)}`;
};

const documentLabel = (document: HabilitationDocument): string =>
  document.kind === 'course'
    ? formatCourseName(document.data.course_name_catalog ?? document.data.course_name ?? document.file.name)
    : `Póliza · ${document.data.insurer_canonical ?? document.data.insurer ?? document.file.name}`;

interface HabilitationAffiliateChecklistPanelProps {
  file: HabilitationAffiliateFile;
  currentDocumentId: number | null;
  onSelect: (documentId: number) => void;
}

const HabilitationAffiliateChecklistPanel: React.FC<HabilitationAffiliateChecklistPanelProps> = ({ file, currentDocumentId, onSelect }) => {
  const { checklist } = file;
  const listRef = useRef<HTMLDivElement>(null);
  const [openSections, setOpenSections] = useState<Set<SectionKey>>(() => new Set<SectionKey>(checklist.profile ? ['in_review'] : ['extras']));

  const requiredCourseIds = new Set(checklist.items.map((item) => item.course_prosanet_id));
  const prosanetUnconfirmed = file.prosanet.status === 'unavailable' && !file.prosanet.synced_at;
  const sections: Array<{ key: SectionKey; title: string; hint?: string; rows: PanelRow[] }> = buildChecklistSections(checklist.items).map((section) => ({
    key: section.key,
    title: section.key === 'missing' && prosanetUnconfirmed ? 'Sin confirmar' : section.title,
    hint:
      section.key === 'missing'
        ? prosanetUnconfirmed
          ? 'No se pudo consultar ProSanet; pueden estar registrados allí.'
          : 'Sin registro vigente en ProSanet ni cargados aquí.'
        : undefined,
    rows: section.items.map((item) => ({
      key: `req-${item.course_prosanet_id ?? item.course_name}`,
      label: formatCourseName(item.course_name),
      detail: requirementDetail(item, section.key),
      icon: SECTION_STYLES[section.key].icon,
      iconClass: SECTION_STYLES[section.key].iconClass,
      documentId: item.document_id,
    })),
  }));

  const extras = file.documents.filter((document) => checklist.extra_document_ids.includes(document.id));
  if (extras.length > 0) {
    sections.push({
      key: 'extras',
      title: checklist.profile ? 'Otros documentos' : 'Documentos',
      rows: extras.map((document) => {
        const isRejected = document.status === 'rejected';
        const isDuplicate = document.kind === 'course' && requiredCourseIds.has(Number(document.data.course_prosanet_id ?? 0));
        return {
          key: `doc-${document.id}`,
          label: documentLabel(document),
          detail: isRejected
            ? 'Rechazado'
            : !checklist.profile
              ? document.status_label
              : isDuplicate
                ? `Duplicado · ${document.status_label.toLowerCase()}`
                : `No es requisito de su cargo · ${document.status_label.toLowerCase()}`,
          icon: isRejected ? AlertCircle : FileText,
          iconClass: isRejected ? 'text-red-400' : 'text-slate-400',
          documentId: document.id,
        };
      }),
    });
  }

  const currentSection = sections.find((section) => section.rows.some((row) => row.documentId !== null && row.documentId === currentDocumentId))?.key;

  useEffect(() => {
    if (!currentSection) return;
    setOpenSections((current) => (current.has(currentSection) ? current : new Set(current).add(currentSection)));
  }, [currentSection]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      listRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [currentDocumentId, openSections]);

  const toggleSection = (key: SectionKey) =>
    setOpenSections((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-2 border-b px-4 py-3">
        {checklist.profile ? (
          <>
            <p className="truncate text-xs text-slate-500" title={`${checklist.profile.name} · ${checklist.profile.hospital}`}>
              <span className="font-semibold text-slate-800">{formatCourseName(checklist.profile.name)}</span> · {checklist.profile.hospital}
            </p>
            <div className="flex items-center gap-2">
              <Progress
                value={checklist.required ? (checklist.compliant * 100) / checklist.required : 0}
                className="h-1.5 flex-1 bg-slate-200"
                indicatorClassName="bg-emerald-600"
              />
              <span className="text-xs font-semibold text-slate-700">
                {checklist.compliant}/{checklist.required}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              {checklist.in_review > 0 && <span className="text-amber-700">{checklist.in_review} por revisar</span>}
              {checklist.in_review > 0 && checklist.missing > 0 && ' · '}
              {checklist.missing > 0 && <span className="text-red-700">{checklist.missing} faltan</span>}
              {checklist.in_review === 0 && checklist.missing === 0 && <span className="text-emerald-700">Cumple todos los requisitos</span>}
            </p>
            {file.prosanet.status === 'unavailable' ? (
              <p className="flex items-start gap-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-[11px] text-amber-800">
                <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
                {file.prosanet.synced_at
                  ? `ProSanet no respondió; se usan los datos del ${formatDateTime(file.prosanet.synced_at)}.`
                  : 'ProSanet no respondió; los cursos que tenga registrados allí aún no se reflejan.'}
              </p>
            ) : (
              <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <Database className="h-3 w-3 shrink-0" />
                {file.prosanet.status === 'not_found'
                  ? 'No está registrado en ProSanet (afiliado nuevo).'
                  : `Incluye lo registrado en ProSanet · ${formatDateTime(file.prosanet.synced_at)}`}
              </p>
            )}
          </>
        ) : (
          <div className="flex gap-2 rounded-md bg-amber-50 p-2 text-xs text-amber-800">
            <Settings2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Sin perfil de requisitos para {file.hospital ?? 'su hospital'}
              {file.process ? ` · ${file.process}` : ''}. Asígnalo en Parámetros › Perfiles.
            </p>
          </div>
        )}
      </div>

      <div ref={listRef} className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 py-2">
        {sections.map((section) => {
          const isOpen = openSections.has(section.key);
          return (
            <div key={section.key}>
              <button
                type="button"
                onClick={() => toggleSection(section.key)}
                aria-expanded={isOpen}
                className={cn('flex w-full items-center gap-1 rounded px-1 py-1.5 text-xs font-semibold hover:bg-slate-200/70', SECTION_STYLES[section.key].titleClass)}
              >
                {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                {section.title}
                <span className="ml-auto rounded-full bg-white px-1.5 font-medium text-slate-500">{section.rows.length}</span>
              </button>
              {isOpen && section.hint && <p className="px-2 pb-1 text-[11px] text-slate-500">{section.hint}</p>}
              {isOpen && (
                <ul className="pb-1">
                  {section.rows.map((row) => {
                    const isCurrent = row.documentId !== null && row.documentId === currentDocumentId;
                    const Icon = row.icon;
                    const content = (
                      <>
                        <Icon className={cn('mt-px h-3.5 w-3.5 shrink-0', row.iconClass)} />
                        <span className="min-w-0 flex-1">
                          <span className={cn('block text-[13px] leading-snug line-clamp-2', isCurrent ? 'font-semibold text-primary-prosalud-dark' : 'text-slate-700')}>{row.label}</span>
                          {row.detail && <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">{row.detail}</span>}
                        </span>
                      </>
                    );
                    return (
                      <li key={row.key} title={row.label}>
                        {row.documentId !== null ? (
                          <button
                            type="button"
                            onClick={() => onSelect(row.documentId as number)}
                            aria-current={isCurrent ? 'true' : undefined}
                            className={cn(
                              'relative flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left transition-colors',
                              isCurrent
                                ? 'bg-primary-prosalud/10 before:absolute before:inset-y-1 before:left-0 before:w-1 before:rounded-full before:bg-primary-prosalud'
                                : 'hover:bg-slate-200/70'
                            )}
                          >
                            {content}
                          </button>
                        ) : (
                          <div className="flex items-start gap-2 px-2 py-1.5">{content}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default HabilitationAffiliateChecklistPanel;
