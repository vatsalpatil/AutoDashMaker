import { useState } from 'react';
import { Search } from 'lucide-react';
import { searchCatalog } from './sourceCatalog';
import { SourceList } from './SourceList';

/** Left side of "Add data": search over a short list of categories. */
export function SourcePicker({ selected, onPick }: { selected: string | null; onPick: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const shown = searchCatalog(query);
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search sources…" aria-label="Search sources"
          className="h-9 w-full rounded-lg border border-input bg-muted/30 pl-8 pr-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
      </div>
      {shown.length > 0 ? <SourceList entries={shown} selected={selected} expandAll={Boolean(query.trim())} onChoose={onPick} />
        : <p className="px-1 text-sm text-muted-foreground">No match. Any web API works through “REST or GraphQL API”.</p>}
    </div>
  );
}
