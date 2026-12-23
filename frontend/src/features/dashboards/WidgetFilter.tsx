import { useCallback, useMemo, useState } from 'react';
import { Funnel } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import type { QueryResult } from '@/lib/types';
import { useDashboardFilters, type DashboardFilterApi } from './dashboardFilters';

/** A view-only filter for one widget: hide values of its category column, on top of the dashboard's filters. */
export function useWidgetFilter(column: string | undefined, raw: QueryResult | null | undefined) {
  const dashboard = useDashboardFilters();
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const apply = useCallback((result: QueryResult) => {
    const base = dashboard ? dashboard.apply(result) : result;
    return column && hidden.size && base.columns.includes(column) ? { ...base, rows: base.rows.filter((r) => !hidden.has(String(r[column]))) } : base;
  }, [dashboard, column, hidden]);
  const api = useMemo<DashboardFilterApi | null>(() => (dashboard ? { ...dashboard, apply } : null), [dashboard, apply]);
  const values = useMemo(() => {
    if (!column || !raw || !raw.columns.includes(column)) return [];
    const found = [...new Set((dashboard ? dashboard.apply(raw) : raw).rows.map((r) => String(r[column])))];
    return found.length > 1 && found.length <= 50 ? found : [];
  }, [column, raw, dashboard]);
  return { api, apply, values, hidden, setHidden };
}

export function WidgetFilter({ column, values, hidden, setHidden }: {
  column: string; values: string[]; hidden: ReadonlySet<string>; setHidden: (next: ReadonlySet<string>) => void;
}) {
  const toggle = (v: string) => { const next = new Set(hidden); if (!next.delete(v)) next.add(v); setHidden(next); };
  const label = `Filter this widget by ${column.replace(/_/g, ' ')}`;
  return (
    <Popover>
      <PopoverTrigger className={hidden.size ? 'text-blue-500' : 'text-muted-foreground/70 hover:text-blue-500'} aria-label={label} title={label}>
        <Funnel className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent className="w-56 gap-2">
        <PopoverTitle>{column.replace(/_/g, ' ')}</PopoverTitle>
        <div className="flex gap-3 text-xs">
          <button type="button" className="text-primary hover:underline" onClick={() => setHidden(new Set())}>Show all</button>
          <button type="button" className="text-primary hover:underline" onClick={() => setHidden(new Set(values))}>Clear all</button>
        </div>
        <div className="flex max-h-60 flex-col gap-1.5 overflow-y-auto py-1">
          {values.map((v) => (
            <label key={v} className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox checked={!hidden.has(v)} onCheckedChange={() => toggle(v)} />
              <span className="truncate" title={v}>{v}</span>
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
