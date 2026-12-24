import { Fragment, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CatalogEntry } from './sourceCatalog';

/** Sources under collapsible categories (closed until clicked, or while searching). One line per source. */
export function SourceList({ entries, selected, expandAll, onChoose }: {
  entries: CatalogEntry[];
  /** a search is on: show the matches */
  expandAll: boolean;
  selected: string | null;
  onChoose: (id: string) => void;
}) {
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  // the category holding the open form starts expanded, so the highlighted row is visible
  const isOpen = (category: string) => expandAll || (toggled[category] ?? entries.some((e) => e.category === category && e.id === selected));
  return (
    <nav aria-label="Data sources" className="min-h-0 overflow-y-auto max-lg:max-h-[34rem] lg:flex-1">
      {entries.map((e, i) => (
        <Fragment key={e.id}>
          {e.category !== entries[i - 1]?.category && (
            <button type="button" aria-expanded={isOpen(e.category)} disabled={expandAll}
              onClick={() => setToggled((t) => ({ ...t, [e.category]: !isOpen(e.category) }))}
              className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-[13px] font-semibold hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
              <ChevronRight className={cn('size-3.5 text-muted-foreground transition-transform', isOpen(e.category) && 'rotate-90')} />
              <span className="flex-1 truncate">{e.category}</span>
              <span className="text-[11px] font-normal tabular-nums text-muted-foreground">{entries.filter((x) => x.category === e.category).length}</span>
            </button>
          )}
          {isOpen(e.category) && (
            <button type="button" onClick={() => onChoose(e.id)} title={e.blurb} aria-current={selected === e.id || undefined}
              className={cn('ml-3.5 flex h-8 w-[calc(100%-0.875rem)] items-center gap-2.5 border-l pl-3 pr-2 text-left text-[13px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                selected === e.id ? 'border-primary bg-primary/10 font-medium text-foreground' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground')}>
              <span className={cn('flex shrink-0 [&>svg]:size-3.5', selected === e.id && 'text-primary')}>{e.icon}</span>
              <span className="truncate">{e.title}</span>
            </button>
          )}
        </Fragment>
      ))}
    </nav>
  );
}
