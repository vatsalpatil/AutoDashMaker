import { useEffect, useMemo, useRef, useState } from 'react';
import { hotkeysCoreFeature, syncDataLoaderFeature } from '@headless-tree/core';
import { useTree } from '@headless-tree/react';
import { Database, FileSpreadsheet, Folder, FolderOpen, Info, Table2 } from 'lucide-react';
import { Tree, TreeItem, TreeItemLabel } from '@/components/reui/tree';
import { cn } from '@/lib/utils';
import { ROOT, TREE_PAGE, capNodes, datasetsUnder, type ExplorerNode, type ExplorerNodes } from './explorerModel';

const INDENT = 16;

function NodeIcon({ node, open }: { node: ExplorerNode; open: boolean }) {
  if (node.kind === 'more') return null;
  if (node.kind === 'group') return open ? <FolderOpen className="size-4 text-primary" /> : <Folder className="size-4 text-primary" />;
  if (node.kind === 'source') return node.source?.type === 'file' ? <FileSpreadsheet className="size-4 text-success" /> : <Database className="size-4 text-info" />;
  if (node.kind === 'note') return <Info className="size-3.5 text-muted-foreground" />;
  return <Table2 className={cn('size-3.5', node.kind === 'dataset' ? 'text-primary' : 'text-muted-foreground')} />;
}

/** The folder tree (ReUI Tree): arrows / Enter work from the keyboard. */
export function ExplorerTree({ nodes, expanded, onExpanded, selected, onSelect }: {
  nodes: ExplorerNodes;
  expanded: string[];
  onExpanded: (ids: string[]) => void;
  selected: string;
  onSelect: (id: string) => void;
}) {
  const [shown, setShown] = useState<Record<string, number>>({});
  const drawn = useMemo(() => capNodes(nodes, shown), [nodes, shown]);
  const ref = useRef(drawn);
  ref.current = drawn;
  const isFolder = (id: string) => ['group', 'source'].includes(ref.current[id]?.kind ?? '');

  const pick = (id: string) => {
    const parent = ref.current[id]?.parent;
    if (parent) setShown((s) => ({ ...s, [parent]: (s[parent] ?? TREE_PAGE) + TREE_PAGE }));
    else onSelect(id);
  };

  const tree = useTree<ExplorerNode>({
    rootItemId: ROOT,
    indent: INDENT,
    state: { expandedItems: expanded },
    setExpandedItems: (next) => onExpanded(typeof next === 'function' ? next(expanded) : next),
    getItemName: (i) => i.getItemData().name,
    isItemFolder: (i) => isFolder(i.getId()),
    onPrimaryAction: (i) => pick(i.getId()),
    dataLoader: {
      getItem: (id) => ref.current[id] ?? { name: '', kind: 'note' as const, children: [] },   // stale id after a filter change
      getChildren: (id) => ref.current[id]?.children ?? [],
    },
    features: [syncDataLoaderFeature, hotkeysCoreFeature],
  });
  useEffect(() => { tree.rebuildTree(); }, [drawn, expanded, tree]);

  return (
    <Tree indent={INDENT} tree={tree}>
      {tree.getItems().filter((i) => i.getId() !== ROOT && ref.current[i.getId()]).map((item) => {
        const id = item.getId();
        const node = ref.current[id];
        const count = node.kind === 'group' || node.kind === 'source' ? datasetsUnder(nodes, id).length : 0;
        return (
          <TreeItem key={id} item={item}>
            {/* the click goes on the label: TreeItem's own onClick is owned by the tree library */}
            <TreeItemLabel className={cn('py-1.5', selected === id ? 'bg-accent font-medium' : 'bg-transparent')} onClick={() => pick(id)}>
              <NodeIcon node={node} open={item.isExpanded()} />
              <span className={cn('min-w-0 flex-1 truncate text-left', (node.kind === 'table' || node.kind === 'note') && 'text-muted-foreground',
                node.kind === 'note' && 'text-xs', node.kind === 'more' && 'text-xs font-medium text-primary')} title={node.name}>{node.name}</span>
              {node.kind === 'table' && <span className="text-[10px] text-muted-foreground">not added</span>}
              {count > 0 && <span className="text-[10px] text-muted-foreground">{count}</span>}
            </TreeItemLabel>
          </TreeItem>
        );
      })}
    </Tree>
  );
}
