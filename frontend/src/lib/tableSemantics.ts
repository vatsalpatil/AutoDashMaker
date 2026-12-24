/**
 * What a table column means, and how its cells should read (pure, no imports, so node tests can load it).
 * Patterns and reasons: docs/design/table-patterns.md. The AI builders are told to name columns to match.
 */
export type Meaning = 'change' | 'gap' | 'rate' | 'status' | 'number' | 'text';
export type Tone = 'good' | 'bad' | 'warn' | 'info' | 'muted';

const CHANGE = /(^|_| )(change|chg|growth|delta|vs|mom|yoy|wow)($|_| |%)|growth|change/i;
const GAP = /(^|_| )(diff|difference|gap|mismatch|variance)($|_| )/i;
const RATE = /(^|_| )(pct|percent|percentage|rate|share|margin|ratio)($|_| )|%/i;
const STATUS = /(^|_| )(status|stage|tier|priority|segment|grade|remark|remarks|type|flag|health)($|_| )/i;
/** A rise in these is bad news. */
const BAD_WHEN_UP = /refund|return(?!ing)|cancel|loss|defect|complain|churn|breach|overdue|pending|delay|rto|cost|expense/i;

const isNumber = (v: unknown) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)));

export function meaningOf(name: string, values: unknown[]): Meaning {
  const filled = values.filter((v) => v !== null && v !== undefined && v !== '');
  if (filled.length && filled.every(isNumber)) {
    if (GAP.test(name)) return 'gap';
    if (CHANGE.test(name)) return 'change';
    return RATE.test(name) ? 'rate' : 'number';
  }
  // a badge only helps when the same few words repeat
  const distinct = new Set(filled.map(String));
  return STATUS.test(name) && distinct.size <= 12 && [...distinct].every((v) => v.length <= 28) ? 'status' : 'text';
}

const WORDS: [Tone, RegExp][] = [
  ['bad', /cancel|fail|reject|closed|inactive|lost|overdue|breach|error|critical|high risk|out of stock|return/i],
  ['warn', /pending|hold|slow|warn|medium|due|partial|draft|low/i],
  ['good', /live|active|paid|deliver|complete|success|approved|shipped|won|healthy|in stock|on time/i],
];

export function statusTone(value: string): Tone {
  return WORDS.find(([, re]) => re.test(value))?.[0] ?? 'info';
}

/** How change values are drawn: where the colour goes, and which arrow. */
export type ChangeOn = 'text' | 'cell' | 'both' | 'none';
export const ARROWS = {
  triangle: ['▲', '▼'], line: ['↑', '↓'], diagonal: ['↗', '↘'], sign: ['+', ''], none: ['', ''],
} as const;
export type ArrowStyle = keyof typeof ARROWS;

export interface Decor { tone?: Tone; arrow?: '▲' | '▼'; badge?: boolean; tint?: boolean }

/** How one cell should look. Zero is quiet everywhere, so the values that matter stand out. */
export function decorate(meaning: Meaning, name: string, v: unknown): Decor {
  if (v === null || v === undefined || v === '') return {};
  if (meaning === 'status') return { badge: true, tone: statusTone(String(v)) };
  if (meaning === 'text') return {};
  const n = Number(v);
  if (n === 0) return { tone: 'muted' };
  if (meaning === 'gap') return { tone: 'bad', tint: true };
  if (meaning === 'change') return { arrow: n > 0 ? '▲' : '▼', tone: (n > 0) !== BAD_WHEN_UP.test(name) ? 'good' : 'bad' };
  return {};
}

/** One plain sentence about the first change column, or '' when there is nothing to say. */
export function summarize(columns: string[], rows: Record<string, unknown>[]): string {
  if (rows.length < 3) return '';
  for (const c of columns) {
    const values = rows.map((r) => r[c]);
    const meaning = meaningOf(c, values);
    if (meaning !== 'change' && meaning !== 'gap') continue;
    const label = c.replace(/_/g, ' ');
    const numbers = values.filter(isNumber).map(Number);
    if (meaning === 'gap') return `${label}: ${numbers.filter((n) => n !== 0).length} of ${rows.length} rows differ.`;
    const up = numbers.filter((n) => n > 0).length, down = numbers.filter((n) => n < 0).length;
    return `${label}: rose in ${up} and fell in ${down} of ${rows.length} rows.`;
  }
  return '';
}

export interface Group { key: string; path: string; rows: Record<string, unknown>[]; totals: Record<string, number | null>; children: Group[] }

const PERCENT_CHANGE = /^(.*?)_?(?:change|chg|growth)_?(?:pct|percent)$|^(.*?)_growth$/i;

/**
 * Totals for a set of rows: sums, except rates and % changes, which are averaged (adding percentages means nothing).
 * A % change whose current and previous columns are both here is worked out from their totals instead, which is exact.
 */
export function totalsOf(rows: Record<string, unknown>[], columns: string[]): Record<string, number | null> {
  const sum = (c: string) => {
    const numbers = rows.map((r) => r[c]).filter(isNumber).map(Number);
    return numbers.length ? { total: numbers.reduce((a, b) => a + b, 0), count: numbers.length } : null;
  };
  const exactChange = (column: string) => {
    const m = PERCENT_CHANGE.exec(column);
    const base = m?.[1] || m?.[2];
    const previous = base && [`prev_${base}`, `previous_${base}`, `${base}_prev`].find((c) => columns.includes(c));
    if (!base || !previous || !columns.includes(base)) return null;
    const now = sum(base), before = sum(previous);
    return now && before && before.total !== 0 ? (100 * (now.total - before.total)) / Math.abs(before.total) : null;
  };
  return Object.fromEntries(columns.map((c) => {
    const s = sum(c);
    if (!s) return [c, null];
    const averaged = RATE.test(c) || PERCENT_CHANGE.test(c) || /growth|%/i.test(c);
    return [c, exactChange(c) ?? (averaged ? s.total / s.count : s.total)];
  }));
}

/** Rows nested by `by[0]`, then `by[1]`…, keeping first-seen order (the query already sorted them). */
export function groupRows(rows: Record<string, unknown>[], by: string[], numeric: string[], path = ''): Group[] {
  const [column, ...rest] = by;
  if (!column) return [];
  const buckets = new Map<string, Record<string, unknown>[]>();
  for (const r of rows) {
    const key = r[column] === null || r[column] === undefined || r[column] === '' ? '(blank)' : String(r[column]);
    const bucket = buckets.get(key);
    if (bucket) bucket.push(r); else buckets.set(key, [r]);
  }
  return [...buckets].map(([key, members]) => {
    const id = `${path}/${key}`;
    return { key, path: id, rows: members, totals: totalsOf(members, numeric), children: groupRows(members, rest, numeric, id) };
  });
}

/**
 * Pivot columns that belong together ("Platinum A", "Platinum B"… share the first word) -> a band number each.
 * Empty when there is nothing to tell apart: no shared first word, or every column in one family.
 */
export function columnBands(keys: string[]): Record<string, number> {
  const first = (k: string) => k.trim().split(/[\s_-]+/)[0].toLowerCase();
  const counts = new Map<string, number>();
  for (const k of keys) counts.set(first(k), (counts.get(first(k)) ?? 0) + 1);
  if (counts.size < 2 || ![...counts.values()].some((n) => n > 1)) return {};
  const order = [...counts.keys()];
  return Object.fromEntries(keys.map((k) => [k, order.indexOf(first(k))]));
}

/** Is a positive number bad news for this measure? (more returns, more of a mismatch) */
export const badWhenUp = (name: string) => BAD_WHEN_UP.test(name) || GAP.test(name);

/** Shade strength 0..1 of a value against the largest magnitude in the table; zero is never shaded. */
export const strength = (v: number, largest: number) => (v === 0 || largest <= 0 ? 0 : Math.min(1, Math.abs(v) / largest));
