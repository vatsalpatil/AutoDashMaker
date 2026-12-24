import { Info } from 'lucide-react';
import { AskAiButton } from './AskAiButton';
import type { CatalogEntry } from './sourceCatalog';

/** Beside the form on wide screens, under it otherwise: what the source gives, where its keys are, the AI route. */
export function SourceHelp({ entry, type, label, hint, askAi }: {
  entry?: CatalogEntry;
  type: string;
  label: string;
  hint?: string;
  askAi: boolean;
}) {
  return (
    <aside className="flex min-w-0 flex-col gap-3">
      {(entry || hint) && (
        <div className="flex flex-col gap-2 rounded-xl border bg-muted/20 p-3 text-xs text-muted-foreground">
          <p className="flex items-center gap-1.5 font-semibold text-foreground"><Info className="size-3.5 text-primary" /> Before you connect</p>
          {entry && <p><span className="font-medium text-foreground">You get:</span> {entry.blurb}</p>}
          {entry?.tags && (
            <p className="flex flex-wrap gap-1">{entry.tags.map((t) => <span key={t} className="rounded border px-1.5 text-[11px]">{t}</span>)}</p>
          )}
          {hint && <p className="leading-relaxed">{hint}</p>}
        </div>
      )}
      {askAi && <AskAiButton type={type} label={label} />}
    </aside>
  );
}
