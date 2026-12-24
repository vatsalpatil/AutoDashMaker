import { cn, fmt } from '@/lib/utils';
import { ARROWS, decorate, type ArrowStyle, type ChangeOn, type Meaning, type Tone } from '@/lib/tableSemantics';

const TEXT: Record<Tone, string> = { good: 'text-success', bad: 'text-destructive', warn: 'text-warning', info: 'text-primary', muted: 'text-muted-foreground/60' };
const BADGE: Record<Tone, string> = {
  good: 'border-success/30 bg-success/10 text-success', bad: 'border-destructive/30 bg-destructive/10 text-destructive',
  warn: 'border-warning/30 bg-warning/10 text-warning', info: 'border-primary/30 bg-primary/10 text-primary', muted: 'text-muted-foreground',
};

/** A table value styled by what its column means: badge, ▲▼ change, tinted gap, quiet zero. */
export function SmartValue({ meaning, column, value, format = fmt, changeOn = 'text', arrow = 'triangle' }: {
  meaning: Meaning;
  column: string;
  value: unknown;
  format?: (v: unknown) => string;
  /** positive / negative values: colour on the text, the cell (painted by the table), both or neither */
  changeOn?: ChangeOn;
  arrow?: ArrowStyle;
}) {
  const d = decorate(meaning, column, value);
  if (d.badge) return <span className={cn('inline-block max-w-full truncate rounded-md border px-1.5 text-[11px] font-medium leading-5', BADGE[d.tone!])}>{String(value)}</span>;
  if (meaning === 'status' || meaning === 'text') return <>{value === null || value === undefined || value === '' ? '—' : String(value)}</>;
  const shown = value === null || value === undefined || value === '' ? '—' : format(value);
  const signed = meaning === 'change' || meaning === 'gap';
  const coloured = !signed || changeOn === 'text' || changeOn === 'both';
  const mark = d.arrow ? (ARROWS[arrow] ?? ARROWS.triangle)[d.arrow === '▲' ? 0 : 1] : '';
  return (
    <span className={cn(d.tone && (coloured || d.tone === 'muted') && TEXT[d.tone], d.tint && changeOn === 'text' && 'rounded bg-destructive/10 px-1.5 font-medium')}>
      {mark && <span className={cn('mr-1', arrow === 'triangle' && 'text-[9px]')}>{mark}</span>}{shown}
    </span>
  );
}
