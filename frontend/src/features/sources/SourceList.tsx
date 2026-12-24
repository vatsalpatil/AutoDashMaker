import { Fragment } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CatalogEntry } from './sourceCatalog';

/** The source picker as a narrow grouped list; the chosen row stays highlighted while its form is open beside it. */
export function SourceList({ entries, selected, onChoose }: {
  entries: CatalogEntry[];
  selected: string | null;
  onChoose: (id: string) => void;
}) {
  return (
    <div className="min-h-0 overflow-y-auto rounded-xl border bg-card max-lg:max-h-[34rem] lg:flex-1">
      {entries.map((e, i) => (
        <Fragment key={e.id}>
          {e.category !== entries[i - 1]?.category && (
            <p className="sticky top-0 z-10 border-b bg-muted px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{e.category}</p>
          )}
          <button type="button" onClick={() => onChoose(e.id)} aria-current={selected === e.id || undefined}
            className={cn('group flex w-full items-center gap-2.5 border-b px-3 py-1.5 text-left transition-colors last:border-b-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
              selected === e.id ? 'bg-primary/10 shadow-[inset_2px_0_0_var(--primary)]' : 'hover:bg-muted/60')}>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary [&>svg]:size-3.5">{e.icon}</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[13px] font-medium">{e.title}</span>
              <span className="truncate text-[11px] text-muted-foreground">{e.blurb}</span>
            </span>
            <ChevronRight className={cn('size-3.5 shrink-0 text-muted-foreground', selected === e.id && 'text-primary')} />
          </button>
        </Fragment>
      ))}
    </div>
  );
}
