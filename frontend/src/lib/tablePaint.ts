/**
 * Colouring a table by choice (pure, no imports): a colour per column, rows coloured by one column's value, and
 * shading that gets stronger with the value. Chart options write the same thing as text:
 *   columns  "revenue=heat; margin=green; region=#8b5cf6"      rows  a column name
 */
export const PAINTS: Record<string, string> = {
  blue: 'var(--primary)', green: 'var(--success)', amber: 'var(--warning)', red: 'var(--destructive)', purple: 'var(--chart-4)',
};
export interface Paint { columns: Record<string, string>; rowBy: string }
export interface ColumnRange { min: number; max: number }

export function parsePaint(columns: unknown, rowBy: unknown): Paint {
  const out: Record<string, string> = {};
  for (const part of String(columns ?? '').split(';')) {
    const [name, choice] = part.split('=').map((s) => s?.trim());
    if (name && choice) out[name] = choice;
  }
  return { columns: out, rowBy: String(rowBy ?? '').trim() };
}

const number = (v: unknown) => (v === null || v === undefined || v === '' ? Number.NaN : Number(v));

/** Lowest and highest number in each column (columns with no numbers are left out). */
export function columnRanges(columns: string[], rows: Record<string, unknown>[]): Record<string, ColumnRange> {
  const out: Record<string, ColumnRange> = {};
  for (const c of columns) {
    let min = Infinity, max = -Infinity;
    for (const r of rows) { const n = number(r[c]); if (Number.isFinite(n)) { if (n < min) min = n; if (n > max) max = n; } }
    if (min <= max) out[c] = { min, max };
  }
  return out;
}

const tint = (color: string, percent: number) => `color-mix(in oklab, ${color} ${Math.round(percent)}%, transparent)`;

/**
 * Background of one cell, or undefined. Numbers: the bigger, the stronger ('heat' goes green / red around zero when a
 * column has both signs). Text: an even tint.
 */
export function cellPaint(choice: string | undefined, value: unknown, range: ColumnRange | undefined): string | undefined {
  if (!choice || value === null || value === undefined || value === '') return undefined;
  const n = number(value);
  const twoWay = !!range && range.min < 0 && range.max > 0;
  const color = choice === 'heat' ? (twoWay ? PAINTS[n < 0 ? 'red' : 'green'] : PAINTS.blue) : PAINTS[choice] ?? choice;
  if (!range || !Number.isFinite(n)) return tint(color, 14);
  if (twoWay) return n === 0 ? undefined : tint(color, 8 + (Math.abs(n) / Math.max(-range.min, range.max)) * 45);
  const span = range.max - range.min;
  return tint(color, 7 + (span > 0 ? (n - range.min) / span : 1) * 48);
}

/** Tint of a whole row from its value in the "colour rows by" column: status words keep their meaning's colour. */
export function rowPaint(value: unknown, order: string[]): string | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const v = String(value);
  if (/cancel|fail|reject|closed|inactive|lost|overdue|return/i.test(v)) return tint(PAINTS.red, 13);
  if (/pending|hold|slow|warn|partial|draft/i.test(v)) return tint(PAINTS.amber, 13);
  if (/live|active|paid|deliver|complete|success|shipped/i.test(v)) return tint(PAINTS.green, 11);
  return tint(`var(--chart-${(Math.max(0, order.indexOf(v)) % 8) + 1})`, 12);
}

/** One function the tables call per cell: the column's own colour wins over the row's. */
export function painter(paint: Paint, columns: string[], rows: Record<string, unknown>[]) {
  const ranges = columnRanges(columns.filter((c) => paint.columns[c]), rows);
  const order = paint.rowBy ? [...new Set(rows.map((r) => String(r[paint.rowBy] ?? '')))] : [];
  return (column: string, value: unknown, row?: Record<string, unknown>) =>
    cellPaint(paint.columns[column], value, ranges[column]) ?? (paint.rowBy && row ? rowPaint(row[paint.rowBy], order) : undefined);
}
export type Painter = ReturnType<typeof painter>;
