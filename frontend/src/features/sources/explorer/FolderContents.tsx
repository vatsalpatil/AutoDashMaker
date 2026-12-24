import { ChevronRight, Database, Folder, Table2 } from 'lucide-react';
import type { ExplorerNodes } from './explorerModel';

const ICONS = { group: Folder, source: Database, table: Table2 };

/** Subfolders, connections and not-yet-added tables of a folder, so it can be browsed without the tree (phones). */
export function FolderContents({ nodes, id, onOpen }: { nodes: ExplorerNodes; id: string; onOpen: (id: string) => void }) {
  const children = nodes[id].children.filter((c) => nodes[c].kind !== 'dataset' && nodes[c].kind !== 'note');
  if (!children.length) return null;
  return (
    <ul className="max-h-60 divide-y overflow-y-auto rounded-xl border bg-card">
      {children.map((c) => {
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
  );
}
