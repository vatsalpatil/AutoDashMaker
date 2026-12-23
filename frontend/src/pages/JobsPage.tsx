import { Link } from 'react-router-dom';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { Loading } from '@/components/common/Loading';
import { PageHeader } from '@/components/common/PageHeader';
import { ResourceList } from '@/components/common/ResourceList';
import { Badge } from '@/components/ui/kit';
import { useApi } from '@/hooks/useApi';
import type { Alert, Dataset } from '@/lib/types';
import { timeAgo } from '@/lib/utils';

interface Job { id: string; kind: string; name: string; to: string; every: number; last?: string | null; problem?: string | null; paused: boolean }
interface Report { id: string; name: string; schedule_minutes: number; active: boolean; last_run_at?: string | null; last_status?: string }
type Synced = Dataset & { auto_refresh?: boolean; expected_interval_minutes?: number | null; refreshed_at?: string | null; last_refresh_error?: string | null };

const every = (m: number) => (m >= 1440 && m % 1440 === 0 ? `${m / 1440} d` : m >= 60 && m % 60 === 0 ? `${m / 60} h` : `${m} min`);

/** Everything that runs on a schedule: when it last ran and whether it worked. */
export default function JobsPage() {
  const alerts = useApi<Alert[]>('/alerts');
  const reports = useApi<Report[]>('/reports');
  const datasets = useApi<Synced[]>('/datasets');
  const error = alerts.error ?? reports.error ?? datasets.error;
  if (!alerts.data || !reports.data || !datasets.data) return error ? <ErrorBanner message={error} /> : <Loading />;

  const jobs: Job[] = [
    ...datasets.data.filter((d) => d.auto_refresh).map((d) => ({ id: d.id, kind: 'Sync', name: d.name, to: `/datasets/${d.id}`, every: d.expected_interval_minutes ?? 0, last: d.refreshed_at, problem: d.last_refresh_error, paused: false })),
    ...alerts.data.map((a) => ({ id: a.id, kind: 'Alert', name: a.name, to: '/alerts', every: a.schedule_minutes, last: a.last_run_at, problem: a.last_status === 'error' ? 'The last check could not run' : null, paused: !a.active })),
    ...reports.data.map((r) => ({ id: r.id, kind: 'Report', name: r.name, to: '/reports', every: r.schedule_minutes, last: r.last_run_at, problem: r.last_status === 'error' ? 'The last run failed' : null, paused: !r.active })),
  ].sort((a, b) => Number(!!b.problem) - Number(!!a.problem));

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Scheduled jobs" description="Syncs, alerts and reports: when each last ran. Failing ones are listed first." />
      <ResourceList items={jobs} view="table" renderCard={() => null} empty={{ title: 'Nothing is scheduled', description: 'Turn on auto-refresh for a dataset, or create an alert or report.' }}
        columns={[
          { header: 'Type', cell: (j) => j.kind },
          { header: 'Name', cell: (j) => <Link to={j.to} className="font-medium text-primary hover:underline">{j.name}</Link> },
          { header: 'Every', cell: (j) => (j.every ? every(j.every) : '—') },
          { header: 'Last run', className: 'whitespace-nowrap', cell: (j) => (j.last ? timeAgo(j.last) : 'not yet') },
          { header: 'State', cell: (j) => (j.problem ? <><Badge variant="red" label="failing" /> <span className="text-xs text-muted-foreground">{j.problem}</span></> : j.paused ? <Badge variant="neutral" label="paused" /> : <Badge variant="green" label="ok" />) },
        ]} />
    </div>
  );
}
