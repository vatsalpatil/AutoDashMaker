import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SelectField } from '@/components/common/SelectField';
import { Button } from '@/components/ui/button';

export const PAGE_SIZES = [10, 25, 50, 100];

/** "11–20 of 59", rows per page and previous / next. Nothing to show while everything fits on one page. */
export function Pager({ page, size, total, onPage, onSize }: {
  page: number;
  size: number;
  total: number;
  onPage: (page: number) => void;
  /** omit for a fixed page size */
  onSize?: (size: number) => void;
}) {
  if (total <= (onSize ? PAGE_SIZES[0] : size)) return null;
  const pages = Math.ceil(total / size);
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-end gap-3 text-sm text-muted-foreground">
      {onSize && (
        <label className="flex items-center gap-2">
          Rows
          <span className="w-20">
            <SelectField value={String(size)} onChange={(e) => onSize(Number(e.target.value))}>
              {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </SelectField>
          </span>
        </label>
      )}
      <span className="tabular-nums">{page * size + 1}–{Math.min(total, (page + 1) * size)} of {total}</span>
      <span className="flex gap-1">
        <Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={page === 0} onClick={() => onPage(page - 1)}><ChevronLeft /></Button>
        <Button variant="outline" size="icon-sm" aria-label="Next page" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}><ChevronRight /></Button>
      </span>
    </nav>
  );
}
