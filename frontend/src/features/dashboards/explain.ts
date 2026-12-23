/** Plain-language explanation of a widget, built from its chart type and query (pure, no AI). */

export interface Explanation {
  badge: string;
  summary: string;
  how: string;
  formula: string[];
  columns: string[];
  lookFor: string;
  action: string;
}

/** [badge, how it is drawn, what to look for, what to do] */
const BY_TYPE: Record<string, [string, string, string, string]> = {
  kpi: ['Number card', 'One total for the latest period, compared with the period before.', 'A green arrow is a good change, a red one a bad change; check the size of the move, not only its direction.', 'For a large move, open "What drove this" to see which parts caused it.'],
  bar: ['Bar chart', 'One bar per group; the longer the bar, the bigger the value.', 'The leaders, the laggards and whether a few groups carry most of the total.', 'Back what sells; find out why the smallest groups lag.'],
  line: ['Line chart', 'One point per period, joined to show the direction over time.', 'A steady rise, a sudden drop, or peaks that repeat at the same time of year.', 'Plan stock and offers ahead of the peaks; investigate sudden drops.'],
  area: ['Area chart', 'A line over time with the space under it filled to show volume.', 'Growth, seasonality and sudden changes.', 'Plan ahead of peaks and investigate drops.'],
  composed: ['Combined chart', 'Bars and a line share the same groups, each with its own scale.', 'Whether the two move together; a gap means price or mix is changing.', 'Where quantity rises but amount does not, review pricing and discounts.'],
  pie: ['Share chart', 'Each slice is one group\u2019s share of the whole.', 'One slice above 70% means heavy dependence on it.', 'Grow the small but healthy slices to spread the risk.'],
  treemap: ['Block map', 'Each block\u2019s area is its share of the whole.', 'Which few blocks take most of the space.', 'Focus on the big blocks first.'],
  ranked: ['This period vs last', 'Groups sorted by the current value; the marker shows the previous value.', 'Green is growth, red is decline; watch big groups that fell.', 'Fix the biggest decliners first.'],
  quadrant: ['Growth groups', 'Groups split by size and by growth.', 'Stars are big and growing; Laggards are small and slowing.', 'Stock Stars, scale Rising, fix Watch, review Laggards.'],
  pivot: ['Cross table', 'Rows against columns; darker cells hold bigger values.', 'Strong combinations and empty gaps.', 'Consider products for the gaps and protect the dark cells.'],
  table: ['Table', 'Every row with its measures; sort or filter any column.', 'Outliers: high sales with low margin, or high returns.', 'Sort by the column that worries you and act on the top rows.'],
  waterfall: ['Change bridge', 'Each step adds to or takes from the total.', 'The largest falls and rises.', 'Work on the biggest negative step.'],
};
const FALLBACK: [string, string, string, string] = ['Chart', 'Values from the query below, drawn as a chart.', 'Unusual highs, lows and changes.', 'Check the rows behind anything unexpected.'];

const WORDS = new Set(('select from where group order by as and or not in is null case when then else end with limit filter on join left right inner outer union all distinct '
  + 'cast date timestamp interval month year day week quarter desc asc having over partition between like true false integer double varchar').split(' '));

export const words = (name: string) => name.replace(/_(inr|usd|pct)$/i, (_, u: string) => (u.toLowerCase() === 'pct' ? ' %' : ` (${u.toUpperCase()})`)).replace(/_/g, ' ');

/** Split on commas that are not inside brackets or quotes. */
function topLevel(list: string): string[] {
  const parts: string[] = [];
  let depth = 0, quote = false, last = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === "'") quote = !quote;
    else if (!quote && c === '(') depth++;
    else if (!quote && c === ')') depth--;
    else if (!quote && c === ',' && depth === 0) { parts.push(list.slice(last, i)); last = i + 1; }
  }
  return [...parts, list.slice(last)].map((p) => p.trim());
}

/** "name = expression" for every aggregate in the query (SUM, COUNT, ...). */
export function formulas(sql: string): string[] {
  const out: string[] = [];
  for (const m of sql.matchAll(/\bSELECT\b/gi)) {
    let depth = 0, end = m.index! + 6;
    for (; end < sql.length; end++) {
      if (sql[end] === '(') depth++;
      else if (sql[end] === ')') { if (depth === 0) break; depth--; }
      else if (depth === 0 && /^\sFROM\b/i.test(sql.slice(end, end + 6))) break;
    }
    for (const item of topLevel(sql.slice(m.index! + 6, end))) {
      const named = /^(.*)\sAS\s+"?(\w+)"?$/is.exec(item);
      if (named && /\b(SUM|COUNT|AVG|MIN|MAX|MEDIAN)\s*\(/i.test(named[1]) && !/\b(value|prev_value|period)\b/i.test(named[2])) {
        out.push(`${named[2] === 'v' ? 'Value' : words(named[2])} = ${named[1].replace(/\s+/g, ' ').trim()}`);
      }
    }
  }
  return [...new Set(out)].slice(0, 6);
}

/** Source columns the query reads: identifiers that are not keywords, functions, aliases or table names. */
export function sourceColumns(sql: string): string[] {
  const bare = sql.replace(/'[^']*'/g, ' ');
  const named = new Set([...bare.matchAll(/\b(?:AS|FROM|JOIN|WITH)\s+"?(\w+)/gi), ...bare.matchAll(/\b(\w+)\s+AS\s*\(/gi)].map((m) => m[1].toLowerCase()));
  const found = [...bare.matchAll(/(?<![\w.])([a-z_]\w*)(?![\w.]|\s*\()/gi)].map((m) => m[1].toLowerCase());
  // a result name that is also read inside a function, as in SUM(quantity) AS quantity, is a source column too
  const read = (w: string) => new RegExp(`\\(\\s*(distinct\\s+)?${w}\\b`, 'i').test(bare);
  return [...new Set(found)].filter((w) => !WORDS.has(w) && (!named.has(w) || read(w))).slice(0, 10);
}

export function explain(type: string, x: string | undefined, y: string | undefined, sql: string): Explanation {
  const [badge, how, lookFor, action] = BY_TYPE[type] ?? FALLBACK;
  const measure = y ? words(y) : 'the value';
  const summary = type === 'kpi' || !x || x === y ? 'A single figure worked out from your data.'
    : type === 'table' ? `Details for each ${words(x)}.` : `Shows ${measure === 'total' ? 'the total' : measure} for each ${words(x)}.`;
  return { badge, summary, how, lookFor, action, formula: formulas(sql), columns: sourceColumns(sql) };
}
