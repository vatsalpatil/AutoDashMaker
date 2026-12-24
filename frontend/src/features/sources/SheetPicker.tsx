import { Checkbox } from '@/components/ui/checkbox';

/** Which sheets of a workbook become datasets. */
export function SheetPicker({ sheets, picked, onChange }: { sheets: string[]; picked: string[]; onChange: (next: string[]) => void }) {
  const toggle = (s: string) => onChange(picked.includes(s) ? picked.filter((x) => x !== s) : sheets.filter((x) => x === s || picked.includes(x)));
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 text-sm font-medium">Sheets to add ({picked.length} of {sheets.length})</legend>
      <div className="max-h-40 overflow-y-auto rounded-lg border">
        {sheets.map((s) => (
          <label key={s} className="flex cursor-pointer items-center gap-2 border-b px-3 py-1.5 text-sm last:border-b-0 hover:bg-accent">
            <Checkbox checked={picked.includes(s)} onCheckedChange={() => toggle(s)} aria-label={s} />
            <span className="truncate">{s}</span>
          </label>
        ))}
      </div>
      {picked.length > 1 && <p className="text-xs text-muted-foreground">Each sheet becomes its own dataset, named after the dataset name plus the sheet.</p>}
    </fieldset>
  );
}
