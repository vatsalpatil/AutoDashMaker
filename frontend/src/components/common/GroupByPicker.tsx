/** "Group by" (and "then by") for a result table: only columns whose values repeat are worth nesting on. */
export function GroupByPicker({ columns, value, onChange }: { columns: string[]; value: string[]; onChange: (by: string[]) => void }) {
  if (!columns.length) return null;
  const select = (level: number, label: string) => (
    <select value={value[level] ?? ''} aria-label={label}
      onChange={(e) => onChange([...value.slice(0, level), e.target.value].filter(Boolean))}
      className="h-8 max-w-40 rounded-lg border border-input bg-background px-2 text-xs font-medium outline-none focus-visible:border-ring">
      <option value="">{label}</option>
      {columns.filter((c) => c === value[level] || !value.slice(0, level).includes(c)).map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
    </select>
  );
  return <>{select(0, 'Group by…')}{value.length > 0 && columns.length > 1 && select(1, 'then by…')}</>;
}

/** Columns that can be grouped on: at least two different values, and each value used more than once on average. */
export function groupable(columns: string[], rows: Record<string, unknown>[]): string[] {
  const sample = rows.slice(0, 1000);
  return columns.filter((c) => {
    const distinct = new Set(sample.map((r) => r[c])).size;
    return distinct >= 2 && distinct <= Math.min(200, sample.length / 1.5) && sample.some((r) => typeof r[c] !== 'number');
  });
}
