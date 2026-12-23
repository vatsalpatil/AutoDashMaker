/** One plain sentence about what a chart shows, worked out from its rows (no AI, so it can't invent a number).
 * It says nothing whenever the chart may draw something other than these rows (split series, aggregation, limits). */
type Row = Record<string, unknown>;
export interface TakeawaySpec {
  type: string;
  encoding?: { x?: string; y?: string | string[]; ys?: string[]; color?: string };
  options?: Record<string, unknown>;
}

const TREND = new Set(['line', 'area', 'composed']);
const RANK = new Set(['bar', 'pie', 'treemap']);
const RATE = /avg|average|mean|median|rate|ratio|pct|percent|margin|price|per_|_per/i;   // a sum or share of these means nothing
const RESHAPES = ['agg', 'cumulative', 'limit', 'sortBy', 'topN'];

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const show = (v: number) => new Intl.NumberFormat('en', Math.abs(v) < 1
  ? { maximumSignificantDigits: 2 }
  : { notation: Math.abs(v) >= 10_000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(v);
const words = (c: string) => c.replace(/_/g, ' ');

export function takeaway(spec: TakeawaySpec, columns: string[], rows: Row[]): string | null {
  if (rows.length < 2 || !(TREND.has(spec.type) || RANK.has(spec.type))) return null;
  if (spec.encoding?.color || RESHAPES.some((k) => spec.options?.[k])) return null;
  const x = spec.encoding?.x && columns.includes(spec.encoding.x) ? spec.encoding.x : columns[0];
  const wanted = [spec.encoding?.ys ?? [], spec.encoding?.y ?? []].flat();
  const y = wanted.find((c) => columns.includes(c)) ?? columns.find((c) => c !== x && num(rows[0][c]) !== null);
  if (!y || y === x) return null;
  const pts = rows.map((r) => ({ k: String(r[x] ?? '(blank)').replace(/[T ]00:00(:00)?(\.0+)?$/, ''), v: num(r[y]) }))
    .filter((p): p is { k: string; v: number } => p.v !== null);
  if (pts.length < 2 || new Set(pts.map((p) => p.k)).size !== pts.length) return null;   // repeated x = several series
  const monthly = pts.every((p) => /^\d{4}-\d{2}-01$/.test(p.k));
  const label = (k: string) => (monthly ? k.slice(0, 7) : k);
  const top = pts.reduce((a, b) => (b.v > a.v ? b : a));

  if (TREND.has(spec.type)) {
    // "latest" only means something when the rows run forward in time; no % change, as the latest period may be unfinished
    if (!pts.every((p, i) => /^\d{4}/.test(p.k) && (i === 0 || pts[i - 1].k <= p.k))) return null;
    const last = pts[pts.length - 1];
    return `${words(y)}: latest ${show(last.v)} (${label(last.k)}), highest ${show(top.v)} (${label(top.k)}).`;
  }
  const total = pts.reduce((s, p) => s + p.v, 0);
  const share = total > 0 && !RATE.test(y) && pts.every((p) => p.v >= 0) ? `, ${((top.v / total) * 100).toFixed(1)}% of the ${pts.length} shown` : '';
  return `${label(top.k)} has the highest ${words(y)}: ${show(top.v)}${share}.`;
}
