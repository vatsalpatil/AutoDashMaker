import { useMemo } from 'react';
import { Palette } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { PAINTS, painter, parsePaint, type Paint } from '@/lib/tablePaint';
import { cn } from '@/lib/utils';

/** The viewer's colouring of one table: starts from the chart's options, remembered for tables with the same columns. */
export function useTablePaint(columns: string[], rows: Record<string, unknown>[], preset?: Paint) {
  const [saved, setSaved] = useLocalStorage<Record<string, Paint>>('table.paint', {});
  const key = columns.join('|');
  const paint = saved[key] ?? preset ?? parsePaint('', '');
  const paintOf = useMemo(() => painter(paint, columns, rows), [paint, columns, rows]);
  const setPaint = (next: Paint) => setSaved({ ...saved, [key]: next });
  return { paint, paintOf, setPaint };
}

const CHOICES = [['', 'None'], ['heat', 'Value shade'], ...Object.keys(PAINTS).map((p) => [p, p[0].toUpperCase() + p.slice(1)])];
const select = 'h-7 rounded-md border border-input bg-background px-1.5 text-xs outline-none focus-visible:border-ring';

export function ColourMenu({ columns, paint, onChange }: { columns: string[]; paint: Paint; onChange: (p: Paint) => void }) {
  const used = Object.keys(paint.columns).length + (paint.rowBy ? 1 : 0);
  return (
    <Popover>
      <PopoverTrigger className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-sm font-medium hover:bg-accent', used > 0 && 'border-primary text-primary')}>
        <Palette className="size-3.5" /> Colour{used > 0 ? ` · ${used}` : ''}
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-80 w-72 gap-2 overflow-y-auto p-3">
        <label className="flex items-center justify-between gap-2 text-xs font-medium">
          Colour rows by
          <select value={paint.rowBy} onChange={(e) => onChange({ ...paint, rowBy: e.target.value })} className={cn(select, 'w-36')}>
            <option value="">Nothing</option>
            {columns.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
          </select>
        </label>
        <p className="border-t pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Columns · bigger value, stronger colour</p>
        {columns.map((c) => (
          <label key={c} className="flex items-center justify-between gap-2 text-xs">
            <span className="truncate">{c.replace(/_/g, ' ')}</span>
            <select aria-label={`Colour ${c}`} value={paint.columns[c] ?? ''} className={cn(select, 'w-28 shrink-0')}
              onChange={(e) => { const next = { ...paint.columns }; if (e.target.value) next[c] = e.target.value; else delete next[c]; onChange({ ...paint, columns: next }); }}>
              {CHOICES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        ))}
        {used > 0 && <button type="button" onClick={() => onChange({ columns: {}, rowBy: '' })} className="self-start text-xs font-medium text-primary hover:underline">Clear colours</button>}
      </PopoverContent>
    </Popover>
  );
}
