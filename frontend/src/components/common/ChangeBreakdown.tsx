import { ArrowDown, ArrowRight, ArrowUp } from 'lucide-react';
import type { WhyBreakdown } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Text colour for a change: green up, red down, plain when flat. */
export const changeTone = (delta: number) => (delta > 0 ? 'text-success' : delta < 0 ? 'text-destructive' : '');
const sign = (n: number) => (n >= 0 ? '+' : '');

/** "metric: current vs previous (change)", the two periods and the one-line headline. */
export function ChangeSummary({ metric, current, previous, delta, deltaPct, period, headline }: {
  metric: string;
  current: number;
  previous: number;
  delta: number;
  deltaPct: number | null;
  period: { current: string; previous: string };
  headline?: string | null;
}) {
  const Arrow = delta > 0 ? ArrowUp : delta < 0 ? ArrowDown : ArrowRight;
  return (
    <div>
      <div className="flex items-center gap-3">
        <Arrow className={cn('h-5 w-5 shrink-0', changeTone(delta) || 'text-muted-foreground/70')} />
        <div>
          <div className="text-lg font-semibold">
            {metric}: {current.toLocaleString()} vs {previous.toLocaleString()}{' '}
            <span className={changeTone(delta)}>
              ({sign(delta)}{delta.toLocaleString()}{deltaPct != null && `, ${sign(deltaPct)}${deltaPct.toFixed(1)}%`})
            </span>
          </div>
          <div className="text-sm text-muted-foreground">
            {period.current} <span className="text-muted-foreground/70">vs</span> {period.previous}
          </div>
        </div>
      </div>
      {headline && <p className="mt-3 rounded-md bg-primary/10 px-3 py-2 text-sm font-medium">{headline}</p>}
    </div>
  );
}

/** The top contributors of one dimension: current, previous, change and share of the change. */
export function ContributorsTable({ contributors }: { contributors: WhyBreakdown['contributors'] }) {
  return (
    <div className="overflow-auto rounded-lg border border-border">
      <table className="min-w-full divide-y divide-border text-sm">
        <thead className="bg-muted">
          <tr>
            {['Value', 'Current', 'Previous', 'Δ', 'Share'].map((h) => (
              <th key={h} className="px-3 py-2 text-left font-semibold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {contributors.map((c) => (
            <tr key={c.value}>
              <td className="px-3 py-1.5 font-medium">{c.value}</td>
              <td className="px-3 py-1.5">{c.current.toLocaleString()}</td>
              <td className="px-3 py-1.5">{c.previous.toLocaleString()}</td>
              <td className={cn('px-3 py-1.5', changeTone(c.delta))}>{sign(c.delta)}{c.delta.toLocaleString()}</td>
              <td className="px-3 py-1.5">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-24 rounded-sm bg-accent">
                    <div className="h-2 rounded-sm bg-primary" style={{ width: `${Math.min(Math.abs(c.share_pct), 100)}%` }} />
                  </div>
                  <span className="text-xs text-muted-foreground">{c.share_pct.toFixed(1)}%</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
