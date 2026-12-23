import { ChangeSummary, ContributorsTable, changeTone } from '@/components/common/ChangeBreakdown';
import { Loading } from '@/components/common/Loading';
import { useApi } from '@/hooks/useApi';
import { driversPath, signed, type ChartDrivers } from './widgetInsight';

/** Row count vs average per row, then the top contributors of each dimension. */
export function DriversView({ chartId }: { chartId: string }) {
  const { data, error } = useApi<ChartDrivers>(driversPath(chartId));
  if (error) return <p className="text-muted-foreground">Couldn't work out the drivers. {error}</p>;
  if (!data) return <Loading compact />;
  if (!data.available) return <p className="text-muted-foreground">{data.reason}</p>;
  const split = data.volume_price;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ChangeSummary metric={data.grain === 'month' ? 'Latest month vs the month before' : data.metric} current={data.current} previous={data.previous} delta={data.delta}
        deltaPct={data.delta_pct} period={data.period} headline={data.headline} />
      {split && (
        <div className="grid grid-cols-2 gap-2">
          {([['From more or fewer rows', split.volume], ['From average per row', split.price]] as const).map(([label, value]) => (
            <div key={label} className="rounded-lg border border-border p-3">
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className={`text-lg font-semibold ${changeTone(value)}`}>{signed(value)}</div>
            </div>
          ))}
        </div>
      )}
      {(data.breakdowns ?? []).map((b) => (
        <section key={b.dimension}>
          <h3 className="mb-2 font-semibold">By {b.dimension}</h3>
          <ContributorsTable contributors={b.contributors} />
        </section>
      ))}
      {data.caveat && <p className="text-muted-foreground">Note: {data.caveat}</p>}
    </div>
  );
}
