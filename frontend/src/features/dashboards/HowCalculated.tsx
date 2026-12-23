import { Info } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { QueryResult } from '@/lib/types';
import { ChartFactsInfo } from './ChartFactsInfo';
import { explain } from './explain';

function Block({ title, tone, children }: { title: string; tone: string; children: React.ReactNode }) {
  return (
    <section className={`rounded-md border-l-2 bg-muted/50 p-2 ${tone}`}>
      <h4 className="mb-0.5 font-semibold uppercase tracking-wide">{title}</h4>
      <div className="text-foreground">{children}</div>
    </section>
  );
}

/** The "i" on a widget: hover (or click) for what it shows, how it is calculated and what to do about it. */
export function HowCalculated({ data, chartId, title, type, x, y }: {
  data: QueryResult; chartId?: string | null; title: string; type: string; x?: string; y?: string;
}) {
  const e = explain(type, x, y, data.sql ?? '');
  return (
    <Popover>
      <PopoverTrigger openOnHover delay={150} className="shrink-0 text-muted-foreground/70 hover:text-primary" aria-label={`About ${title}`}>
        <Info className="h-3.5 w-3.5" />
      </PopoverTrigger>
      <PopoverContent className="max-h-[70vh] w-96 max-w-[90vw] space-y-2 overflow-auto text-xs" align="start">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-semibold">{title}</p>
          <Badge variant="secondary">{e.badge}</Badge>
        </div>
        <p className="text-muted-foreground">{e.summary}</p>
        <Block title="How it works" tone="border-blue-500 text-blue-500">{e.how}</Block>
        {e.formula.length > 0 && (
          <Block title="Formula" tone="border-violet-500 text-violet-500">
            {e.formula.map((f) => <p key={f} className="break-words font-mono">{f}</p>)}
          </Block>
        )}
        {e.columns.length > 0 && (
          <Block title="Data used" tone="border-slate-500 text-slate-500">
            <span className="flex flex-wrap gap-1">{e.columns.map((c) => <code key={c} className="rounded bg-muted px-1">{c}</code>)}</span>
          </Block>
        )}
        <Block title="What to look for" tone="border-amber-500 text-amber-500">{e.lookFor}</Block>
        <Block title="What you can do" tone="border-emerald-500 text-emerald-500">{e.action}</Block>
        {chartId && <ChartFactsInfo chartId={chartId} />}
        <details>
          <summary className="cursor-pointer text-muted-foreground">Exact query ({data.row_count.toLocaleString()} rows)</summary>
          <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-2 font-mono">{data.sql}</pre>
        </details>
      </PopoverContent>
    </Popover>
  );
}
