/**
 * Colouring a table by choice (pure, no imports): a colour per column, rows coloured by one column's value, and
 * shading that gets stronger with the value. Chart options write the same thing as text:
 *   columns  "revenue=heat; margin=green; region=#8b5cf6"      rows  a column name
 */
export const PAINTS: Record<string, string> = {
  blue: 'var(--primary)', green: 'var(--success)', amber: 'var(--warning)', red: 'var(--destructive)', purple: 'var(--chart-4)',
};
export interface Paint {
  columns: Record<string, string>;   // column -> colour name, 'heat', or 'sign' (treat as positive / negative)
  rowBy: string;
  changeOn?: string;                 // 'text' (default) | 'cell' | 'both' | 'none'
  arrow?: string;                    // a key of ARROWS in tableSemantics (default 'triangle')
}
export interface ColumnRange { min: number; max: number }

export function parsePaint(columns: unknown, rowBy: unknown, changeOn?: unknown, arrow?: unknown): Paint {
  const out: Record<string, string> = {};
  for (const part of String(columns ?? '').split(';')) {
    const [name, choice] = part.split('=').map((s) => s?.trim());
    if (name && choice) out[name] = choice;
  }
  return { columns: out, rowBy: String(rowBy ?? '').trim(), changeOn: String(changeOn || 'text'), arrow: String(arrow || 'triangle') };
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

/** Cell background of a positive / negative value: green or red by which way is good, stronger for bigger moves.
 *  Square-rooted, so one huge outlier does not wash every other cell out. */
export function signPaint(value: unknown, largest: number, badUp: boolean): string | undefined {
  const n = number(value);
  if (!Number.isFinite(n) || n === 0 || !(largest > 0)) return undefined;
  return tint((n > 0) !== badUp ? PAINTS.green : PAINTS.red, 8 + Math.sqrt(Math.min(1, Math.abs(n) / largest)) * 40);
}

/**
 * One function the tables call per cell: the column's own colour wins, then positive / negative shading, then the row.
 * `signed` = the positive / negative columns, each with "is a rise bad news".
 */
export function painter(paint: Paint, columns: string[], rows: Record<string, unknown>[], signed: Record<string, boolean> = {}) {
  const fillSigned = paint.changeOn === 'cell' || paint.changeOn === 'both';
  const ranges = columnRanges(columns.filter((c) => paint.columns[c] || (fillSigned && c in signed)), rows);
  const order = paint.rowBy ? [...new Set(rows.map((r) => String(r[paint.rowBy] ?? '')))] : [];
  return (column: string, value: unknown, row?: Record<string, unknown>) => {
    const choice = paint.columns[column] === 'sign' ? undefined : paint.columns[column];
    const range = ranges[column];
    const sign = !choice && fillSigned && column in signed && range
      ? signPaint(value, Math.max(Math.abs(range.min), Math.abs(range.max)), signed[column]) : undefined;
    return cellPaint(choice, value, range) ?? sign ?? (paint.rowBy && row ? rowPaint(row[paint.rowBy], order) : undefined);
  };
}
export type Painter = ReturnType<typeof painter>;
