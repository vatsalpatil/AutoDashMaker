/** Pure model of the Data Sources folder tree: by source (category → type → source → schema → table) or by the user's folders. */
import type { Dataset, Source } from '@/lib/types';
import { typeLabel } from '../sourceSchemas';

export type ExplorerMode = 'source' | 'folder';

export interface ExplorerNode {
  name: string;
  kind: 'group' | 'source' | 'table' | 'dataset' | 'note' | 'more';
  children: string[];
  /** 'more' rows: the folder they lengthen */
  parent?: string;
  source?: Source;
  dataset?: Dataset;
  /** table / sheet name inside the source (not imported yet when kind is 'table') */
  object?: string;
}

export type ExplorerNodes = Record<string, ExplorerNode>;

/** What a source offers, once asked; absent = not asked yet. */
export type Discovery = Record<string, { items?: { name: string }[]; error?: string; loading?: boolean }>;

export const ROOT = 'root';

const CATEGORIES: [string, string[]][] = [
  ['Files', ['file']],
  ['Databases', ['postgres', 'mysql', 'sqlite']],
  ['Warehouses & BI', ['databricks', 'powerbi']],
  ['Web & APIs', ['url', 'gsheets', 'rest', 'graphql', 'websocket']],
];

/** Folders a table sits in, then its own name: 'catalog.schema.table' → [catalog, schema, table]. */
export function objectPath(type: string, name: string): string[] {
  if (['postgres', 'mysql', 'databricks'].includes(type)) return name.split('.');
  if (type === 's3') {   // 'exports/2026/orders.csv' nests by folder; a folder table 'sales/**/*.csv' sits where its folder is
    const parts = name.split('/**/')[0].split('/');
    return name.includes('/**/') ? [...parts.slice(0, -1), `${parts[parts.length - 1]} (all files)`] : parts;
  }
  const cut = type === 'powerbi' ? name.lastIndexOf('/') : -1;
  return cut < 0 ? [name] : [name.slice(0, cut), name.slice(cut + 1)];
}

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });

export function buildNodes(mode: ExplorerMode, sources: Source[], datasets: Dataset[], discovery: Discovery, query = ''): ExplorerNodes {
  const nodes: ExplorerNodes = { [ROOT]: { name: 'All data', kind: 'group', children: [] } };
  const q = query.trim().toLowerCase();
  const hit = (...texts: (string | null | undefined)[]) => !q || texts.some((t) => t?.toLowerCase().includes(q));

  /** Child `id` under `parent`, created once. */
  const add = (parent: string, id: string, node: Omit<ExplorerNode, 'children'>) => {
    if (!nodes[id]) {
      nodes[id] = { ...node, children: [] };
      nodes[parent].children.push(id);
    }
    return id;
  };
  /** Nested group folders below `parent`. */
  const folders = (parent: string, parts: string[]) => parts.reduce((at, part) => add(at, `${at}/${part}`, { name: part, kind: 'group' }), parent);
  const dataset = (parent: string, d: Dataset) => add(parent, `ds:${d.id}`, { name: d.name, kind: 'dataset', dataset: d });

  if (mode === 'folder') {
    for (const d of datasets) {
      if (hit(d.name, d.folder)) dataset(folders(ROOT, d.folder ? d.folder.split('/') : []), d);
    }
  } else {
    const placed = new Set<string>();
    for (const [category, types] of CATEGORIES) {
      for (const source of sources.filter((s) => types.includes(s.type))) {
        const mine = datasets.filter((d) => d.source_id === source.id);
        mine.forEach((d) => placed.add(d.id));
        const found = discovery[source.id];
        const imported = new Set(mine.map((d) => d.source_object ?? d.name));
        const sourceHit = hit(source.name, typeLabel(source.type));
        const shownData = mine.filter((d) => sourceHit || hit(d.name, d.source_object));
        const shownTables = (found?.items ?? []).filter((t) => !imported.has(t.name) && (sourceHit || hit(t.name)));
        // one uploaded file imported whole is not "a table you could add"
        const tables = source.type === 'file' && mine.length === 1 && found?.items?.length === 1 ? [] : shownTables;
        if (q && !sourceHit && !shownData.length && !tables.length) continue;

        const group = add(ROOT, `cat:${category}`, { name: category, kind: 'group' });
        const parent = category === 'Files' ? group : add(group, `type:${source.type}`, { name: typeLabel(source.type), kind: 'group' });
        const at = add(parent, `src:${source.id}`, { name: source.name, kind: 'source', source });
        const folderOf = (object: string) => folders(at, objectPath(source.type, object).slice(0, -1));
        for (const d of shownData) dataset(d.source_object ? folderOf(d.source_object) : at, d);
        for (const t of tables) {
          add(folderOf(t.name), `tbl:${source.id}:${t.name}`, { name: objectPath(source.type, t.name).pop()!, kind: 'table', source, object: t.name });
        }
        if (found?.loading) add(at, `note:${source.id}`, { name: 'Reading tables…', kind: 'note' });
        if (found?.error) add(at, `note:${source.id}`, { name: found.error, kind: 'note' });
      }
    }
    for (const d of datasets) {
      if (!placed.has(d.id) && hit(d.name)) dataset(add(ROOT, 'cat:Derived', { name: 'Derived & other', kind: 'group' }), d);
    }
  }

  // folders first, then by name; categories keep their fixed order at the top of the source view
  const rank = (id: string) => (['group', 'source'].includes(nodes[id].kind) ? 0 : 1);
  for (const [id, n] of Object.entries(nodes)) {
    if (id === ROOT && mode === 'source') continue;
    n.children.sort((a, b) => rank(a) - rank(b) || byName(nodes[a].name, nodes[b].name));
  }
  return nodes;
}

/** Every dataset at or below a node. */
export function datasetsUnder(nodes: ExplorerNodes, id: string): Dataset[] {
  const n = nodes[id];
  if (!n) return [];
  return n.dataset ? [n.dataset] : n.children.flatMap((c) => datasetsUnder(nodes, c));
}

export const TREE_PAGE = 20;

/** The tree as drawn: a long folder shows one batch at a time, ending in a "Show more" row. */
export function capNodes(nodes: ExplorerNodes, shown: Record<string, number>): ExplorerNodes {
  const out: ExplorerNodes = { ...nodes };
  for (const [id, n] of Object.entries(nodes)) {
    const limit = shown[id] ?? TREE_PAGE;
    if (n.children.length <= limit) continue;
    out[`more:${id}`] = { name: `Show more (${n.children.length - limit} left)`, kind: 'more', children: [], parent: id };
    out[id] = { ...n, children: [...n.children.slice(0, limit), `more:${id}`] };
  }
  return out;
}
