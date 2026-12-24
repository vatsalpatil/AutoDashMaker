import { useMemo } from 'react';
import { Palette } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { PAINTS, painter, parsePaint, type Paint } from '@/lib/tablePaint';
import { badWhenUp, meaningOf } from '@/lib/tableSemantics';
import { cn } from '@/lib/utils';

/** The viewer's colouring of one table: starts from the chart's options, remembered for tables with the same columns. */
export function useTablePaint(columns: string[], rows: Record<string, unknown>[], preset?: Paint,
  alsoSigned?: Record<string, boolean>) {   // columns a caller knows are positive / negative (a pivot of differences)
  const [saved, setSaved] = useLocalStorage<Record<string, Paint>>('table.paint', {});
  const key = columns.join('|');
  const paint = saved[key] ?? preset ?? parsePaint('', '');
  // positive / negative columns: the ones named as a change or difference, plus any the viewer marked so
  const signed: Record<string, boolean> = useMemo(() => ({
    ...Object.fromEntries(columns
      .filter((c) => paint.columns[c] === 'sign' || ['change', 'gap'].includes(meaningOf(c, rows.slice(0, 200).map((r) => r[c]))))
      .map((c) => [c, badWhenUp(c)])),
    ...alsoSigned,
  }), [paint, columns, rows, alsoSigned]);
  const paintOf = useMemo(() => painter(paint, columns, rows, signed), [paint, columns, rows, signed]);
  const setPaint = (next: Paint) => setSaved({ ...saved, [key]: next });
  return { paint, paintOf, signed, setPaint };
}

const CHOICES = [['', 'None'], ['heat', 'Value shade'], ['sign', 'Positive / negative'], ...Object.keys(PAINTS).map((p) => [p, p[0].toUpperCase() + p.slice(1)])];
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
        <p className="border-t pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Positive / negative values</p>
        <label className="flex items-center justify-between gap-2 text-xs">
          Colour on
          <select value={paint.changeOn ?? 'text'} onChange={(e) => onChange({ ...paint, changeOn: e.target.value })} className={cn(select, 'w-36')}>
            <option value="text">The number</option><option value="cell">The cell</option><option value="both">Both</option><option value="none">No colour</option>
          </select>
        </label>
        <label className="flex items-center justify-between gap-2 text-xs">
          Arrow
          <select value={paint.arrow ?? 'triangle'} onChange={(e) => onChange({ ...paint, arrow: e.target.value })} className={cn(select, 'w-36')}>
            <option value="triangle">▲ ▼ Triangles</option><option value="line">↑ ↓ Arrows</option><option value="diagonal">↗ ↘ Trend</option>
            <option value="sign">+ − Sign only</option><option value="none">None</option>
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
