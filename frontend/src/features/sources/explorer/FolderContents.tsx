import { ChevronRight, Database, Folder, Table2 } from 'lucide-react';
import { Pager } from '@/components/common/Pager';
import type { ListViewMode } from '@/hooks/useListView';
import { usePaged } from '@/hooks/usePaged';
import type { ExplorerNodes } from './explorerModel';

const ICONS = { group: Folder, source: Database, table: Table2 };

/** Subfolders, connections and not-yet-added tables of a folder, so it can be browsed without the tree (phones). */
export function FolderContents({ nodes, id, view, onOpen }: { nodes: ExplorerNodes; id: string; view: ListViewMode; onOpen: (id: string) => void }) {
  const children = nodes[id].children.filter((c) => nodes[c].kind !== 'dataset' && nodes[c].kind !== 'note');
  const { rows, pager } = usePaged(children);
  if (!children.length) return null;
  return (
    <div className="flex flex-col gap-2">
    <ul className={view === 'grid' ? 'grid gap-2 sm:grid-cols-2 xl:grid-cols-3 [&>li]:rounded-xl [&>li]:border [&>li]:bg-card' : 'divide-y rounded-xl border bg-card'}>
      {rows.map((c) => {
        const n = nodes[c];
        const Icon = ICONS[n.kind as keyof typeof ICONS];
        return (
          <li key={c}>
            <button type="button" onClick={() => onOpen(c)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent">
              <Icon className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{n.name}</span>
              {n.kind === 'table' && <span className="text-xs text-muted-foreground">not added</span>}
              <ChevronRight className="size-4 text-muted-foreground" />
            </button>
          </li>
        );
      })}
    </ul>
    <Pager {...pager} />
    </div>
  );
}
