import type { ColumnDef } from '@tanstack/react-table';
import { DataGridColumnHeader } from '@/components/reui/data-grid/data-grid-column-header';
import type { DataGridFeatures } from '@/components/reui/data-grid/data-grid';
import { fmt, plainDate } from '@/lib/utils';
import { decorate, meaningOf, type ArrowStyle, type ChangeOn } from '@/lib/tableSemantics';
import { SmartValue } from './SmartCell';
import type { Paint, Painter } from '@/lib/tablePaint';
import { ColumnFilter, type FilterValue } from './ColumnFilter';
import { isRule, ruleMatches, type ColKind } from './ColumnRuleFilter';

export type Row = Record<string, unknown>;

/** Optional look of a chart table: column titles, colour rules, in-cell bars, number format, wrapping. */
export interface TableLook {
  labels?: Record<string, string>;
  color?: (col: string, v: unknown) => string | undefined;
  fill?: boolean;            // rule colour as the cell background instead of the text colour
  bars?: boolean;            // a bar under each number, relative to the column's largest value
  format?: (v: unknown) => string;
  wrap?: boolean;
  smart?: boolean;           // style by column meaning (badges, ▲▼, gaps); on unless false
  groupBy?: string[];        // start nested under these columns
  paint?: Paint;             // starting colours (the viewer can change them)
  paintOf?: Painter;
  signed?: Record<string, boolean>;  // columns drawn as positive / negative
  change?: { on: ChangeOn; arrow: ArrowStyle };         // set by the grid from the viewer's current colours
}

const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}([T ]|$)/.test(v);
const isNum = (v: unknown) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v)));
const num = (v: unknown) => (v === null || v === undefined || v === '' ? Number.NEGATIVE_INFINITY : Number(v));

export const cellText = (v: unknown) => (v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : plainDate(String(v)));

const CHAR_PX = 8;      // average glyph width of the grid's dense text
const HEADER_CHAR_PX = 9;   // semibold header text
const HEADER_EXTRA = 80;    // sort icon, column-menu button, cell padding and room for an active-filter marker
const MIN_W = 96;
const MAX_W = 480;

/** Default column width: wide enough for what 80% of the loaded values need (so a few very long outliers get ellipsised
 *  instead of stretching the column), never narrower than the header with its sort, menu and filter icons. */
function autoWidth(title: string, shown: string[]): number {
  const lens = shown.map((t) => t.length).sort((a, b) => a - b);
  const p80 = lens.length ? lens[Math.min(lens.length - 1, Math.floor(lens.length * 0.8))] : 0;
  const header = title.length * HEADER_CHAR_PX + HEADER_EXTRA;
  return Math.round(Math.min(MAX_W, Math.max(MIN_W, header, p80 * CHAR_PX + 28)));
}

/** Column definitions for ReUI's Data Grid from plain column names + rows: numeric sorting and alignment,
 *  a pick-list filter on low-cardinality columns, NULL styling. */
export function buildColumns(columns: string[], rows: Row[], leftAlign = false, look: TableLook = {}): ColumnDef<DataGridFeatures, Row>[] {
  const sample = rows.slice(0, 200);
  const widthSample = rows.slice(0, 1000);
  return columns.map((c) => {
    const values = sample.map((r) => r[c]).filter((v) => v !== null && v !== undefined && v !== '');
    const numeric = values.length > 0 && values.every(isNum);
    const title = look.labels?.[c] || c;
    const meaning = look.signed?.[c] !== undefined && meaningOf(c, values) !== 'gap' ? 'change' : meaningOf(c, values);
    const max = look.bars && numeric && meaning !== 'change' && meaning !== 'gap' && !rows.some((r) => Number(r[c]) < 0) ? Math.max(0, ...rows.map((r) => Math.abs(Number(r[c]) || 0))) : 0;
    const kind: ColKind = numeric ? 'num' : values.length > 0 && values.every(isDate) ? 'date' : 'text';
    const counts = new Map<string, number>();
    for (const r of rows) { const t = cellText(r[c]); counts.set(t, (counts.get(t) ?? 0) + 1); }
    const filterValues: FilterValue[] = [...counts].map(([value, count]) => ({ value, count }))
      .sort((a, b) => (kind === 'num' ? num(a.value) - num(b.value) : a.value.localeCompare(b.value, undefined, { numeric: true })));
    return {
      id: c,
      accessorFn: (r: Row) => r[c],
      size: autoWidth(c, widthSample.map((r) => r[c]).filter((v) => v !== null && v !== undefined).map((v) => (numeric ? fmt(v) : cellText(v)))),
      minSize: 80,
      header: ({ column }) => (
        <div className="flex min-w-0 items-center gap-0.5">
          <div className="min-w-0 flex-1"><DataGridColumnHeader column={column} title={title} visibility /></div>
          <ColumnFilter column={column} title={c} kind={kind} values={filterValues} />
        </div>
      ),
      cell: ({ getValue, row }) => {
        const v = getValue();
        const background = look.paintOf?.(c, v, row.original);
        const fill = background ? { background } : undefined;
        const bleed = background ? '-mx-2 -my-1.5 px-2 py-1.5' : '';
        if (v === null || v === undefined) return <span className={`block text-xs text-muted-foreground/60 ${bleed}`} style={fill}>NULL</span>;
        const text = numeric ? (look.format ? look.format(v) : fmt(v)) : cellText(v);
        const color = look.color?.(c, v);
        // the user's own colour rules win over the automatic styling
        const smart = !color && look.smart !== false && Object.keys(decorate(meaning, c, v)).length > 0;
        const style = color ? (look.fill ? { background: `color-mix(in oklab, ${color} 22%, transparent)`, borderRadius: 4, padding: '0 4px' } : { color }) : undefined;
        return (
          <span className={`relative block ${bleed} ${numeric && !leftAlign ? 'text-right tabular-nums' : look.wrap ? 'whitespace-normal break-words' : 'truncate'}`} title={cellText(v)} style={{ ...fill, ...style }}>
            {max > 0 && <span className="absolute inset-y-0.5 left-0 -z-0 rounded-sm bg-primary/15" style={{ width: `${(Math.abs(Number(v) || 0) / max) * 100}%` }} />}
            <span className="relative">{smart ? <SmartValue meaning={meaning} column={c} value={v} format={() => text} changeOn={look.change?.on} arrow={look.change?.arrow} /> : text}</span>
          </span>
        );
      },
      sortFn: numeric ? (a: { getValue: (id: string) => unknown }, b: { getValue: (id: string) => unknown }) => num(a.getValue(c)) - num(b.getValue(c)) : undefined,
      filterFn: (row: { getValue: (id: string) => unknown }, id: string, value: unknown) =>
        isRule(value) ? ruleMatches(row.getValue(id), value, kind)
          : !Array.isArray(value) || value.length === 0 || value.includes(cellText(row.getValue(id))),
      meta: { headerTitle: title },
    } as ColumnDef<DataGridFeatures, Row>;
  });
}
