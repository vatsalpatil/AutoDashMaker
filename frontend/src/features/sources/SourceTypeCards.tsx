import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CATEGORIES, searchCatalog, type CatalogEntry } from './sourceCatalog';

const ACCEPT = '.csv,.tsv,.txt,.xlsx,.xls,.xlsb,.ods,.parquet,.json,.jsonl';

function TileButton({ t, onClick, primary }: { t: CatalogEntry; onClick: () => void; primary?: boolean }) {
  return (
    <button type="button" onClick={onClick}
      className={cn('flex h-full items-start gap-3 rounded-xl border bg-card p-3.5 text-left transition-colors hover:border-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring',
        primary && 'border-primary/50 bg-primary/5')}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&>svg]:size-[18px]">{t.icon}</span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-sm font-semibold">{t.title}</span>
        <span className="text-xs text-muted-foreground">{t.blurb}</span>
        {t.tags && (
          <span className="flex flex-wrap gap-1 pt-0.5">
            {t.tags.map((x) => <span key={x} className="rounded border px-1.5 py-px text-[11px] text-muted-foreground">{x}</span>)}
          </span>
        )}
      </span>
    </button>
  );
}

/** Step 1 of adding data: search or filter the catalog. "Upload a file" opens the file picker straight away. */
export function SourceTypeCards({ onPick, onFile }: { onPick: (id: string) => void; onFile?: (file: File) => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const shown = searchCatalog(query, category);
  const choose = (id: string) => (id === 'file' && onFile ? fileInput.current?.click() : onPick(id));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2 size-4 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search sources…" aria-label="Search sources"
            className="h-8 w-full rounded-lg border border-input bg-transparent pl-8 pr-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[null, ...CATEGORIES].map((c) => (
            <button key={c ?? 'all'} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}
              className={cn('rounded-full border px-2.5 py-1 text-xs', category === c ? 'border-primary bg-primary/10' : 'text-muted-foreground hover:bg-accent')}>
              {c ?? 'All'}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((t) => <TileButton key={t.id} t={t} primary={t.id === 'file'} onClick={() => choose(t.id)} />)}
      </div>
      {shown.length === 0 && <p className="text-sm text-muted-foreground">No source matches. If it has a web API, choose "REST or GraphQL API".</p>}
      <p className="text-xs text-muted-foreground">
        Adding a REST or GraphQL API? Build and test it in <Link to="/sources/studio" className="font-medium text-primary hover:underline">API Studio</Link>, then save it as a source.
      </p>
      <input ref={fileInput} type="file" accept={ACCEPT} className="hidden" aria-hidden tabIndex={-1}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile?.(f); }} />
    </div>
  );
}
