import React from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface ParameterSectionHeaderProps {
  title?: string;
  description?: string;
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  onAdd?: () => void;
  addLabel?: string;
  children?: React.ReactNode;
}

export const ParameterSectionHeader: React.FC<ParameterSectionHeaderProps> = ({
  title,
  description,
  search,
  onSearchChange,
  searchPlaceholder = 'Buscar',
  onAdd,
  addLabel = 'Agregar',
  children,
}) => (
  <div className="space-y-3">
    {title && (
      <div>
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        {description && <p className="text-sm text-slate-500">{description}</p>}
      </div>
    )}
    {(onSearchChange || onAdd || children) && (
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {onSearchChange && (
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={search ?? ''} onChange={(event) => onSearchChange(event.target.value)} placeholder={searchPlaceholder} className="h-9 pl-9" />
          </div>
        )}
        {children}
        {onAdd && (
          <Button size="sm" className="gap-1 sm:ml-auto" onClick={onAdd}>
            <Plus className="h-4 w-4" /> {addLabel}
          </Button>
        )}
      </div>
    )}
  </div>
);

export const ScrollTable: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div
    className={cn(
      'max-h-[60vh] overflow-auto rounded-lg border [&_thead]:sticky [&_thead]:top-0 [&_thead]:z-10 [&_thead]:bg-slate-50 [&_thead]:shadow-[0_1px_0_0] [&_thead]:shadow-slate-200',
      className,
    )}
  >
    {children}
  </div>
);

export const EmptyRow: React.FC<{ colSpan: number; text?: string }> = ({ colSpan, text = 'No hay resultados.' }) => (
  <tr>
    <td colSpan={colSpan} className="py-8 text-center text-sm text-slate-500">{text}</td>
  </tr>
);

export const RowActions: React.FC<{ onEdit: () => void; onDelete: () => void; label?: string }> = ({ onEdit, onDelete, label = '' }) => (
  <div className="flex justify-end gap-0.5">
    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={onEdit} aria-label={`Editar ${label}`.trim()}>
      <Pencil className="h-4 w-4" />
    </Button>
    <Button size="icon" variant="ghost" className="h-8 w-8 text-red-600 hover:text-red-700" onClick={onDelete} aria-label={`Eliminar ${label}`.trim()}>
      <Trash2 className="h-4 w-4" />
    </Button>
  </div>
);
