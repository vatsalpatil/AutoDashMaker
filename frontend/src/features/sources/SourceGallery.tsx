import { Link } from 'react-router-dom';
import { CATALOG, CATEGORIES } from './sourceCatalog';

/** Right side before anything is picked: every source as a card, so the space is useful at once. */
export function SourceGallery({ onPick }: { onPick: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-4 pb-1">
      {CATEGORIES.map((category) => (
        <section key={category} className="flex flex-col gap-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{category}</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-2">
            {CATALOG.filter((e) => e.category === category).map((e) => (
              <button key={e.id} type="button" onClick={() => onPick(e.id)}
                className="group flex items-center gap-3 rounded-xl border bg-card px-3 py-2.5 text-left transition-colors hover:border-primary/60 hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-ring">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground [&>svg]:size-4">{e.icon}</span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[13px] font-medium">{e.title}</span>
                  <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">{e.blurb}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
      <p className="text-xs text-muted-foreground">
        A web API that isn’t listed? Build and test it in <Link to="/sources/studio" className="font-medium text-primary hover:underline">API Studio</Link>, then save it as a source.
      </p>
    </div>
  );
}
