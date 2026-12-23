/**
 * Auto height (pure, no imports, so node tests can load it): content-sized widgets (ranked lists, groups, time breakdowns,
 * reconcile) get the height their content needs, and whatever sits BELOW them in the same columns moves by the same amount.
 * Gaps you left on purpose are kept and side-by-side widgets never end up overlapping.
 */

export interface Cell { i: string; x: number; y: number; w: number; h: number }

/** Chart types whose content has a natural height (a list or a table), as opposed to charts that should fill the box. */
export const AUTO_HEIGHT_TYPES = new Set(['ranked', 'quadrant', 'timebreak', 'reconcile', 'table', 'pivot']);

/** Widget height in px for a grid-style widget, from its row count: title, toolbar, header, rows, total row, pager. */
export function gridPx(type: 'table' | 'pivot', rows: number, small = false): number {
  if (type === 'pivot') return 150 + (rows + 1) * (small ? 29 : 36);
  return 212 + (Math.min(rows, 25) + 1) * 33;   // tables page at 25 rows
}

/**
 * Heights to apply, one visual row at a time (same y and h): everyone in a row gets the tallest content's height, so a short
 * table never leaves a hole beside a taller neighbour. A neighbour with no natural height (a chart) keeps at least `minFlex`.
 */
export function rowHeights(layout: Cell[], needs: Map<string, number>, minFlex: number): Map<string, number> {
  const bands = new Map<string, Cell[]>();
  for (const c of layout) bands.set(`${c.y}:${c.h}`, [...(bands.get(`${c.y}:${c.h}`) ?? []), c]);
  const out = new Map<string, number>();
  for (const mates of bands.values()) {
    const known = mates.filter((c) => needs.has(c.i));
    if (!known.length) continue;
    const h = mates[0].h;
    let target = Math.max(...known.map((c) => needs.get(c.i)!));
    if (known.length < mates.length) target = Math.max(target, Math.min(h, minFlex));
    if (shouldResize(h, target)) for (const c of mates) out.set(c.i, target);
  }
  return out;
}

const overlapX = (a: Cell, b: Cell) => a.x < b.x + b.w && b.x < a.x + a.w;

/**
 * New layout with the requested heights. Every widget moves by how much the support under it changed: the lowest bottom of
 * the widgets above it (same columns), before vs after. Returns null when nothing changes (so callers don't save for nothing).
 */
export function fitLayout(layout: Cell[], wanted: Map<string, number>): Cell[] | null {
  const order = [...layout].sort((a, b) => a.y - b.y || a.x - b.x);
  const placed = new Map<string, Cell>();
  let changed = false;
  for (const c of order) {
    const above = order.filter((o) => o !== c && o.y + o.h <= c.y && overlapX(o, c) && placed.has(o.i));
    const oldSupport = Math.max(0, ...above.map((o) => o.y + o.h));
    const newSupport = Math.max(0, ...above.map((o) => { const p = placed.get(o.i)!; return p.y + p.h; }));
    const y = Math.max(0, c.y + (newSupport - oldSupport));
    const h = wanted.get(c.i) ?? c.h;
    if (y !== c.y || h !== c.h) changed = true;
    placed.set(c.i, { ...c, y, h });
  }
  return changed ? layout.map((c) => placed.get(c.i)!) : null;
}

/** For viewing: remove full-width empty bands (left behind by deleted widgets). Side-by-side positions and saved layout are untouched. */
export function closeGaps<T extends Cell>(layout: T[]): T[] {
  let covered = 0, removed = 0;
  const shift = new Map<string, number>();
  for (const c of [...layout].sort((a, b) => a.y - b.y)) {
    if (c.y > covered) removed += c.y - covered;
    covered = Math.max(covered, c.y + c.h);
    shift.set(c.i, removed);
  }
  return removed ? layout.map((c) => ({ ...c, y: c.y - shift.get(c.i)! })) : layout;
}

/** For viewing: a small hole under a column (at most `maxGap` rows, with something below it) is filled by stretching the widget above. */
export function evenBottoms<T extends Cell>(layout: T[], maxGap: number): T[] {
  return layout.map((c) => {
    const below = layout.filter((o) => o !== c && overlapX(o, c) && o.y >= c.y + c.h);
    const gap = below.length ? Math.min(...below.map((o) => o.y)) - (c.y + c.h) : 0;
    return gap > 0 && gap <= maxGap ? { ...c, h: c.h + gap } : c;
  });
}

/**
 * Should a widget of `current` rows change to `needed` rows? Grow whenever content would be cut off; shrink only when it
 * saves at least `minShrink` rows. Without this a height right on a row boundary flips back and forth between visits.
 */
export const shouldResize = (current: number, needed: number, minShrink = 2) => needed > current || current - needed >= minShrink;

/** Grid rows a widget needs for `px` of content (rounded up to whole rows, at least 2, at most `max`). */
export const rowsFor = (px: number, rowPx: number, max = 48) => Math.min(max, Math.max(2, Math.ceil(px / rowPx)));
