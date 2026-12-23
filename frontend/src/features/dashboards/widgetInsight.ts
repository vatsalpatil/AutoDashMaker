/** Response shapes and small pure helpers for a widget's facts and drivers. */
import type { WhyBreakdown } from '../../lib/types/ai';

export interface ChartFacts {
  verified: boolean;
  metrics: { name: string; label: string }[];
  as_of: string | null;
  date_column: string | null;
}

export type ChartDrivers =
  | { available: false; reason: string }
  | {
      available: true;
      metric: string;
      grain?: 'month';   // set for monthly KPI cards: the periods are calendar months, not "last N days"
      period: { current: string; previous: string };
      current: number;
      previous: number;
      delta: number;
      delta_pct: number | null;
      headline: string | null;
      breakdowns: WhyBreakdown[];
      caveat: string;
      volume_price: { volume: number; price: number } | null;
    };

export const DRIVER_DAYS = 30;
export const factsPath = (chartId: string) => `/charts/${encodeURIComponent(chartId)}/facts`;
export const driversPath = (chartId: string, days = DRIVER_DAYS) => `/charts/${encodeURIComponent(chartId)}/drivers?days=${days}`;

/** A number with an explicit sign, so a rise reads "+120" rather than "120". */
export const signed = (n: number) => `${n > 0 ? '+' : ''}${n.toLocaleString()}`;
