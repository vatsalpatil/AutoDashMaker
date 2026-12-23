import { BadgeCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useApi } from '@/hooks/useApi';
import { factsPath, type ChartFacts } from './widgetInsight';

/** Trust details of a chart. Fetches on mount, so place it inside content that only mounts when opened. */
export function ChartFactsInfo({ chartId }: { chartId: string }) {
  const { data, error } = useApi<ChartFacts>(factsPath(chartId));
  if (error) return <p className="text-muted-foreground">Verification details are not available right now.</p>;
  if (!data) return <p className="text-muted-foreground">Checking the query…</p>;
  const metrics = data.metrics ?? [];
  return (
    <div className="space-y-1">
      {data.verified && <Badge variant="secondary"><BadgeCheck /> Verified query</Badge>}
      {metrics.length > 0 && <p><span className="text-muted-foreground">Defined metrics: </span>{metrics.map((m) => m.label || m.name).join(', ')}</p>}
      {data.as_of && <p><span className="text-muted-foreground">Data up to </span>{data.as_of}</p>}
    </div>
  );
}
