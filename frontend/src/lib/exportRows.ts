type Row = Record<string, unknown>;

const cellText = (v: unknown) => (v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));
const csvField = (v: unknown) => {
  const s = cellText(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(columns: string[], rows: Row[]): string {
  return [columns.map(csvField).join(','), ...rows.map((r) => columns.map((c) => csvField(r[c])).join(','))].join('\r\n');
}

export type ExportFormat = 'csv' | 'excel' | 'json' | 'copy';
export const EXPORT_FORMATS: readonly (readonly [ExportFormat, string])[] = [
  ['csv', 'CSV'], ['excel', 'CSV for Excel'], ['json', 'JSON'], ['copy', 'Copy to clipboard'],
];

/** Tab-separated, which spreadsheets split into cells on paste. */
export const toTsv = (columns: string[], rows: Row[]) =>
  [columns, ...rows.map((r) => columns.map((c) => cellText(r[c])))].map((line) => line.map((v) => v.replace(/[\t\n\r]+/g, ' ')).join('\t')).join('\n');

/** Save `rows` (restricted to `columns`, in that order) as a file, or copy them. */
export function exportRows(format: ExportFormat, columns: string[], rows: Row[], name = 'results') {
  if (format === 'copy') { void navigator.clipboard.writeText(toTsv(columns, rows)); return; }
  const json = format === 'json';
  const body = json
    ? JSON.stringify(rows.map((r) => Object.fromEntries(columns.map((c) => [c, r[c] ?? null]))), null, 2)
    : (format === 'excel' ? '\uFEFF' : '') + toCsv(columns, rows);   // the byte-order mark makes Excel read ₹ and other non-ASCII text
  const url = URL.createObjectURL(new Blob([body], { type: json ? 'application/json' : 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `${name}.${json ? 'json' : 'csv'}` });
  a.click();
  URL.revokeObjectURL(url);
}
