import { Fragment, type ReactNode } from 'react';
import { EmptyState } from '@/components/ui/kit';
import { FieldCard } from '@/components/common/FieldCard';
import { ViewToggle } from '@/components/common/ListControls';
import { Pager } from '@/components/common/Pager';
import { usePaged } from '@/hooks/usePaged';
import type { ListViewMode } from '@/hooks/useListView';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { cn } from '@/lib/utils';

export interface ListColumn<T> {
  header: string;
  cell: (item: T) => ReactNode;
  align?: 'left' | 'right';
  className?: string;
}

/**
 * One list renderer for datasets, sources, charts, dashboards… Describe the table columns once and give a
 * card renderer; the table/grid switch, pages, empty state and styling come for free.
 *
 *   <ResourceList items={rows} view={view} columns={[{ header: 'Name', cell: (r) => r.name }]}
 *     renderCard={(r) => <Card>{r.name}</Card>} empty={{ title: 'Nothing yet' }} />
 */
export function ResourceList<T extends { id: string }>({ items, view, columns, renderCard, empty, expanded }: {
  items: T[];
  /** controlled by the page's own switch; omit and the list shows one itself */
  view?: ListViewMode;
  columns: ListColumn<T>[];
  /** Grid view card; by default built from the columns */
  renderCard?: (item: T) => ReactNode;
  empty: { title: string; description?: string };
  /** Extra full-width content under a row (history, details); null hides it. */
  expanded?: (item: T) => ReactNode;
}) {
  const { rows, pager } = usePaged(items);
  const [own, setOwn] = useLocalStorage<ListViewMode>('list.view', 'table');
  const mode = view ?? own;
  const toggle = view ? null : <div className="flex justify-end"><ViewToggle value={own} onChange={setOwn} /></div>;
  const card = renderCard ?? ((it: T) => <FieldCard fields={columns.map((c) => ({ label: c.header, value: c.cell(it) }))} />);
  if (items.length === 0) return <EmptyState title={empty.title} description={empty.description} />;

  if (mode === 'grid') {
    return (
      <div className="flex flex-col gap-3">
        {toggle}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{rows.map((it) => <div key={it.id} className="flex flex-col gap-2">{card(it)}{expanded?.(it)}</div>)}</div>
        <Pager {...pager} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
    {toggle}
    <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
      <table className="min-w-full divide-y divide-border text-sm">
        <thead className="bg-muted/40">
          <tr>
            {columns.map((c) => (
              <th key={c.header} className={cn('px-4 py-3 font-bold', c.align === 'right' ? 'text-right' : 'text-left')}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((it) => {
            const more = expanded?.(it);
            return (
              <Fragment key={it.id}>
                <tr className="transition-colors hover:bg-muted/50">
                  {columns.map((c) => (
                    <td key={c.header} className={cn('px-4 py-3', c.align === 'right' && 'text-right', c.className)}>{c.cell(it)}</td>
                  ))}
                </tr>
                {more && <tr><td colSpan={columns.length} className="bg-muted/20 p-3">{more}</td></tr>}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
    <Pager {...pager} />
    </div>
  );
}
