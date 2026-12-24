import { Fragment, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { groupRows, meaningOf, totalsOf, type ArrowStyle, type ChangeOn, type Group, type Meaning } from '@/lib/tableSemantics';
import { cn, fmt } from '@/lib/utils';
import { SmartValue } from './SmartCell';
import type { Painter } from '@/lib/tablePaint';

const MAX_ROWS_PER_GROUP = 200;

/**
 * Rows nested under one or two columns, with subtotals on every group, a grand total, and expand / collapse.
 * The group columns become the first column; the rest keep their order.
 */
export function GroupedTable({ columns, rows, by, labels = {}, format = fmt, paintOf, signed, change }: {
  columns: string[];
  rows: Record<string, unknown>[];
  by: string[];
  labels?: Record<string, string>;
  format?: (v: unknown) => string;
  paintOf?: Painter;
  signed?: Record<string, boolean>;
  change?: { on: ChangeOn; arrow: ArrowStyle };
}) {
  const rest = useMemo(() => columns.filter((c) => !by.includes(c)), [columns, by]);
  const meanings = useMemo(() => Object.fromEntries(rest.map((c) => [c, meaningOf(c, rows.slice(0, 200).map((r) => r[c]))])) as Record<string, Meaning>, [rest, rows]);
  const numeric = useMemo(() => rest.filter((c) => !['status', 'text'].includes(meanings[c])), [rest, meanings]);
  const groups = useMemo(() => groupRows(rows, by, numeric), [rows, by, numeric]);
  const grand = useMemo(() => totalsOf(rows, numeric), [rows, numeric]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [all, setAll] = useState(false);
  const isOpen = (g: Group) => open[g.path] ?? all;
  const title = (c: string) => labels[c] || c.replace(/_/g, ' ');
  const right = (c: string) => numeric.includes(c) && 'text-right tabular-nums';
  const value = (c: string, v: unknown) => <SmartValue meaning={signed?.[c] !== undefined && meanings[c] !== 'gap' ? 'change' : meanings[c]} column={c} value={v} format={format} changeOn={change?.on} arrow={change?.arrow} />;

  const render = (g: Group, depth: number): React.ReactNode => (
    <Fragment key={g.path}>
      <TableRow className={cn('cursor-pointer font-semibold', depth === 0 ? 'bg-muted/40' : 'bg-muted/20')} onClick={() => setOpen((o) => ({ ...o, [g.path]: !isOpen(g) }))}>
        <TableCell className="py-1.5">
          <button type="button" aria-expanded={isOpen(g)} className="flex items-center gap-1.5 text-left" style={{ paddingLeft: depth * 18 }}>
            <ChevronRight className={cn('size-3.5 shrink-0 text-muted-foreground transition-transform', isOpen(g) && 'rotate-90')} />
            {g.key}
            <span className="rounded-full bg-card px-1.5 text-[10px] font-normal text-muted-foreground">{g.rows.length.toLocaleString()}</span>
          </button>
        </TableCell>
        {rest.map((c) => <TableCell key={c} className={cn('py-1.5', right(c))}>{numeric.includes(c) ? value(c, g.totals[c]) : ''}</TableCell>)}
      </TableRow>
      {isOpen(g) && (g.children.length
        ? g.children.map((child) => render(child, depth + 1))
        : g.rows.slice(0, MAX_ROWS_PER_GROUP).map((r, i) => (
          <TableRow key={`${g.path}-${i}`}>
            <TableCell className="py-1 text-xs text-muted-foreground" style={{ paddingLeft: depth * 18 + 30 }}>{i + 1}</TableCell>
            {rest.map((c) => <TableCell key={c} className={cn('py-1', right(c))} style={{ background: paintOf?.(c, r[c], r) }}>{value(c, r[c])}</TableCell>)}
          </TableRow>
        )))}
      {isOpen(g) && !g.children.length && g.rows.length > MAX_ROWS_PER_GROUP && (
        <TableRow><TableCell colSpan={rest.length + 1} className="py-1 text-center text-xs text-muted-foreground">First {MAX_ROWS_PER_GROUP} of {g.rows.length.toLocaleString()} rows</TableCell></TableRow>
      )}
    </Fragment>
  );

  return (
    <div className="h-full min-h-0 overflow-auto">
      <Table className="text-sm">
        <TableHeader className="sticky top-0 z-10 bg-muted">
          <TableRow>
            <TableHead className="h-8">
              <span className="flex items-center gap-2 capitalize">
                {by.map(title).join(' › ')}
                <button type="button" onClick={() => { setAll(!all); setOpen({}); }} className="text-xs font-medium normal-case text-primary hover:underline">{all ? 'Collapse all' : 'Expand all'}</button>
              </span>
            </TableHead>
            {rest.map((c) => <TableHead key={c} className={cn('h-8 capitalize', right(c))}>{title(c)}</TableHead>)}
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups.map((g) => render(g, 0))}
          <TableRow className="sticky bottom-0 bg-muted font-semibold">
            <TableCell className="py-1.5">Total · {rows.length.toLocaleString()}</TableCell>
            {rest.map((c) => <TableCell key={c} className={cn('py-1.5', right(c))}>{numeric.includes(c) ? value(c, grand[c]) : ''}</TableCell>)}
          </TableRow>
        </TableBody>
      </Table>
    </div>
  );
}
