import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CATEGORIES, searchCatalog } from './sourceCatalog';
import { SourceTable } from './SourceTable';

const ACCEPT = '.csv,.tsv,.txt,.xlsx,.xls,.xlsb,.ods,.parquet,.json,.jsonl';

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
      {shown.length > 0 && <SourceTable entries={shown} onChoose={choose} />}
      {shown.length === 0 && <p className="text-sm text-muted-foreground">No source matches. If it has a web API, choose "REST or GraphQL API".</p>}
      <p className="text-xs text-muted-foreground">
        Adding a REST or GraphQL API? Build and test it in <Link to="/sources/studio" className="font-medium text-primary hover:underline">API Studio</Link>, then save it as a source.
      </p>
      <input ref={fileInput} type="file" accept={ACCEPT} className="hidden" aria-hidden tabIndex={-1}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile?.(f); }} />
    </div>
  );
}
