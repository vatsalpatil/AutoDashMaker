import type { ReactNode } from 'react';
import { FieldCard } from '@/components/common/FieldCard';
import { ViewToggle } from '@/components/common/ListControls';
import { Pager } from '@/components/common/Pager';
import type { ListViewMode } from '@/hooks/useListView';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { usePaged } from '@/hooks/usePaged';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export interface Col<T> { label: string; cell: (row: T) => ReactNode; className?: string }

/** Plain read-only table for backoffice lists; `onRow` makes rows clickable. */
export function SimpleTable<T>({ rows, cols, onRow, empty = 'Nothing here yet.' }: {
  rows: T[]; cols: Col<T>[]; onRow?: (row: T) => void; empty?: string;
}) {
  const { rows: shown, pager } = usePaged(rows);
  const [view, setView] = useLocalStorage<ListViewMode>('list.view', 'table');
  const toggle = rows.length > 1 && <div className="flex justify-end"><ViewToggle value={view} onChange={setView} /></div>;
  if (view === 'grid' && rows.length > 1) {
    return (
      <div className="flex flex-col gap-3">
        {toggle}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((r, i) => <FieldCard key={i} onClick={onRow && (() => onRow(r))} fields={cols.map((c) => ({ label: c.label, value: c.cell(r) }))} />)}
        </div>
        <Pager {...pager} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
    {toggle}
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader><TableRow>{cols.map((c) => <TableHead key={c.label} className={c.className}>{c.label}</TableHead>)}</TableRow></TableHeader>
        <TableBody>
          {rows.length === 0 && <TableRow><TableCell colSpan={cols.length} className="py-6 text-center text-muted-foreground">{empty}</TableCell></TableRow>}
          {shown.map((r, i) => (
            <TableRow key={i} onClick={onRow && (() => onRow(r))} className={onRow ? 'cursor-pointer' : undefined}>
              {cols.map((c) => <TableCell key={c.label} className={c.className}>{c.cell(r)}</TableCell>)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
    <Pager {...pager} />
    </div>
  );
}
