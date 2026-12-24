import { ChevronRight } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { CatalogEntry } from './sourceCatalog';

const head = 'h-8 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground';

/** The source picker as a dense table: the whole row picks; the name is the keyboard target. */
export function SourceTable({ entries, onChoose }: { entries: CatalogEntry[]; onChoose: (id: string) => void }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader className="bg-muted/40">
          <TableRow className="hover:bg-transparent">
            <TableHead className={`${head} pl-3`}>Source</TableHead>
            <TableHead className={`${head} hidden sm:table-cell`}>What you get</TableHead>
            <TableHead className={`${head} hidden lg:table-cell`}>Supports</TableHead>
            <TableHead className={`${head} hidden md:table-cell`}>Category</TableHead>
            <TableHead className="h-8 w-8" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map((e) => (
            <TableRow key={e.id} onClick={() => onChoose(e.id)} className="group cursor-pointer hover:bg-primary/5">
              <TableCell className="py-1.5 pl-3">
                <button type="button" className="flex items-center gap-2.5 text-left font-medium focus-visible:outline-2 focus-visible:outline-ring">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary [&>svg]:size-3.5">{e.icon}</span>
                  {e.title}
                </button>
              </TableCell>
              <TableCell className="hidden py-1.5 text-muted-foreground sm:table-cell">{e.blurb}</TableCell>
              <TableCell className="hidden py-1.5 lg:table-cell">
                <span className="flex gap-1">
                  {e.tags?.map((t) => <span key={t} className="rounded border px-1.5 text-[11px] text-muted-foreground">{t}</span>)}
                </span>
              </TableCell>
              <TableCell className="hidden py-1.5 text-xs text-muted-foreground md:table-cell">{e.category}</TableCell>
              <TableCell className="py-1.5 pr-3">
                <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
