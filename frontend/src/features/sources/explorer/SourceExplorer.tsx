import { useEffect, useMemo } from 'react';
import { ArrowLeft, Download, RefreshCw } from 'lucide-react';
import { SourceHealth } from '@/components/SourceHealth';
import { SearchBox, ViewToggle } from '@/components/common/ListControls';
import { Badge, Button } from '@/components/ui/kit';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { useListView } from '@/hooks/useListView';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { Dataset, Source } from '@/lib/types';
import { cn } from '@/lib/utils';
import { ConnectionsTab } from '../ConnectionsTab';
import { DatasetsTab } from '../DatasetsTab';
import { typeLabel } from '../sourceSchemas';
import { DatasetNextSteps } from '@/features/datasets/DatasetNextSteps';
import { FolderContents } from './FolderContents';
import { RenameFolder } from './RenameFolder';
import { ExplorerTree } from './ExplorerTree';
import { ROOT, buildNodes, datasetsUnder, type ExplorerMode } from './explorerModel';
import { useDiscovery } from './useDiscovery';

export interface ExplorerActions {
  refreshing: Record<string, boolean>;
  onRefresh: (id: string) => void;
  onRemove: (id: string) => void;
  onEdit: (d: Dataset) => void;
  onEditSource: (s: Source) => void;
  onRemoveSource: (id: string) => void;
  /** datasets changed here (a folder was renamed) */
  onChanged: () => void;
  /** open the import dialog, optionally with one table already ticked */
  onImport: (s: Source, object?: string) => void;
}

/** Folder tree on the left, the selected folder / source / table on the right; one at a time on small screens. */
export function SourceExplorer({ sources, datasets, list, filter, filterBar, ...actions }: ExplorerActions & {
  sources: Source[];
  datasets: Dataset[];
  list: ReturnType<typeof useListView>;
  /** the page's field filters, applied to the listed datasets */
  filter: (items: Dataset[]) => Dataset[];
  filterBar: React.ReactNode;
}) {
  const [mode, setMode] = useLocalStorage<ExplorerMode>('sources.mode', 'source');
  const [expanded, setExpanded] = useLocalStorage<string[]>('sources.expanded', ['cat:Files', 'cat:Databases', 'cat:Warehouses & BI', 'cat:Web & APIs', 'cat:Derived']);
  const [selected, setSelected] = useLocalStorage<string>('sources.selected', ROOT);
  const sourceIds = useMemo(() => sources.map((s) => s.id), [sources]);
  const { found, rescan } = useDiscovery(expanded, sourceIds);
  const nodes = useMemo(() => buildNodes(mode, sources, datasets, found, list.query), [mode, sources, datasets, found, list.query]);
  // while searching, every folder with a match is open (without forgetting what the user had open)
  const open = list.query.trim() ? Object.keys(nodes) : expanded;
  const id = nodes[selected] ? selected : ROOT;
  const node = nodes[id];
  const source = node.kind === 'source' ? node.source : undefined;
  const items = filter(datasetsUnder(nodes, id));

  // selecting a source lists its tables too, even if its folder is closed
  useEffect(() => { if (source && !found[source.id]) rescan(source.id); }, [source, found, rescan]);

  const datasetList = <DatasetsTab key={`${mode}:${id}`} datasets={items} view={list.view} refreshing={actions.refreshing} onRefresh={actions.onRefresh} onRemove={actions.onRemove} onEdit={actions.onEdit} />;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup variant="outline" value={[mode]} onValueChange={(v: string[]) => { if (v[0]) { setMode(v[0] as ExplorerMode); setSelected(ROOT); } }}>
          <ToggleGroupItem value="source" className="aria-pressed:bg-primary/10 aria-pressed:text-primary">By source</ToggleGroupItem>
          <ToggleGroupItem value="folder" className="aria-pressed:bg-primary/10 aria-pressed:text-primary">My folders</ToggleGroupItem>
        </ToggleGroup>
        <div className="flex flex-wrap items-center gap-3">
          <SearchBox value={list.query} onChange={list.setQuery} placeholder="Search sources, tables, datasets…" />
          <ViewToggle value={list.view} onChange={list.setView} />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <nav aria-label="Data folders" className={cn('max-h-[70vh] overflow-auto rounded-xl border bg-card p-2', id !== ROOT && 'hidden lg:block')}>
          <button type="button" onClick={() => setSelected(ROOT)} className={cn('mb-1 w-full rounded-md px-2 py-1.5 text-left text-sm font-semibold hover:bg-accent', id === ROOT && 'bg-accent')}>
            All data <span className="font-normal text-muted-foreground">· {datasets.length}</span>
          </button>
          <ExplorerTree nodes={nodes} expanded={open} onExpanded={setExpanded} selected={id} onSelect={setSelected} />
        </nav>

        <section aria-label={node.name} className="flex min-w-0 flex-col gap-3">
          {id !== ROOT && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="lg:hidden"><Button variant="ghost" label="Folders" icon={<ArrowLeft className="size-4" />} onClick={() => setSelected(ROOT)} /></span>
              <h2 className="min-w-0 truncate text-base font-semibold">{node.name}</h2>
              {node.source && <Badge label={typeLabel(node.source.type)} />}
              {mode === 'folder' && node.kind === 'group' && <span className="ml-auto">
                <RenameFolder key={id} path={id.slice(ROOT.length + 1)} onDone={(to) => {
                  actions.onChanged();
                  setSelected(to ? `${ROOT}/${to}` : ROOT);
                  // open the tree down to the folder's new place
                  setExpanded((e) => [...e, ...to.split('/').map((_, i, all) => `${ROOT}/${all.slice(0, i + 1).join('/')}`)]);
                }} />
              </span>}
              {source && <span className="ml-auto flex gap-2">
                <Button variant="ghost" label="Rescan" icon={<RefreshCw className={cn('size-4', found[source.id]?.loading && 'animate-spin')} />} onClick={() => rescan(source.id)} />
              </span>}
            </div>
          )}

          {node.kind === 'table' && node.source ? (
            <div className="flex flex-col items-start gap-3 rounded-xl border bg-card p-4">
              <p className="mono text-sm break-all">{node.object}</p>
              <p className="text-sm text-muted-foreground">This table is in {node.source.name} but not added yet. Add it to chart it, ask about it and use it in dashboards.</p>
              <Button variant="primary" label="Add to Dashtor" icon={<Download className="size-4" />} onClick={() => actions.onImport(node.source!, node.object)} />
            </div>
          ) : (
            <>
              {node.dataset && <div className="flex flex-wrap gap-2"><DatasetNextSteps dataset={node.dataset} /></div>}
              {source && <ConnectionsTab sources={[source]} view={list.view} onEdit={actions.onEditSource} onImport={actions.onImport} onRemove={actions.onRemoveSource} />}
              {source && found[source.id]?.error && <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{found[source.id].error}</p>}
              {id !== ROOT && <FolderContents key={id} view={list.view} nodes={nodes} id={id} onOpen={setSelected} />}
              <div className="flex flex-wrap items-center gap-2">{filterBar}</div>
              {(items.length > 0 || id === ROOT) && datasetList}
              {id === ROOT && sources.length > 0 && <SourceHealth view={list.view} />}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
