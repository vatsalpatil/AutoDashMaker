import { useState } from 'react';
import { Download, History, Pause, Play, Trash2 } from 'lucide-react';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { IconButton } from '@/components/common/IconButton';
import { Loading } from '@/components/common/Loading';
import { ResourceList, type ListColumn } from '@/components/common/ResourceList';
import { Badge } from '@/components/ui/kit';
import { StatusBadge } from '@/features/alerts/alertOps';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { api } from '@/lib/api';
import { downloadFile } from '@/lib/auth';
import { serverDate, timeAgo } from '@/lib/utils';
import type { Report, ReportRun } from './types';

const every = (m: number) => (m % 10080 === 0 ? `${m / 10080} week(s)` : m % 1440 === 0 ? `${m / 1440} day(s)` : m % 60 === 0 ? `${m / 60} hour(s)` : `${m} min`);

/** All scheduled reports as one table; a row opens to its last runs with CSV downloads. */
export function ReportsTable({ reports, onChanged }: { reports: Report[]; onChanged: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [runs, setRuns] = useState<ReportRun[] | null>(null);
  const load = async (id: string) => setRuns(await api.get<ReportRun[]>(`/reports/${id}/runs`));
  const [act, { busy, error }] = useAsyncAction(async (r: Report, what: 'run' | 'toggle' | 'delete' | 'runs') => {
    if (what === 'runs') {
      if (open === r.id) return setOpen(null);
      setOpen(r.id);
      setRuns(null);
      return load(r.id);
    }
    if (what === 'delete') {
      if (!window.confirm(`Delete report "${r.name}" and its saved files?`)) return;
      await api.del(`/reports/${r.id}`);
    } else if (what === 'toggle') await api.patch(`/reports/${r.id}`, { ...r, active: !r.active });
    else {
      await api.post(`/reports/${r.id}/run`);
      if (open === r.id) await load(r.id);
    }
    onChanged();
  });

  const columns: ListColumn<Report>[] = [
    { header: 'Name', cell: (r) => <><span className="font-medium" title={r.sql}>{r.name}</span>{!r.active && <Badge className="ml-2" variant="neutral" label="paused" />}{r.webhook_url && <Badge className="ml-2" variant="neutral" label="webhook" />}</> },
    { header: 'Status', cell: (r) => <StatusBadge status={r.last_status === 'never' ? undefined : r.last_status} /> },
    { header: 'Every', className: 'whitespace-nowrap', cell: (r) => every(r.schedule_minutes) },
    { header: 'Rows', align: 'right', className: 'tabular-nums', cell: (r) => (r.last_run_at ? (r.last_rows ?? 0).toLocaleString() : '—') },
    { header: 'Last run', className: 'whitespace-nowrap text-muted-foreground', cell: (r) => (r.last_run_at ? <span title={serverDate(r.last_run_at).toLocaleString()}>{timeAgo(r.last_run_at)}</span> : 'not yet') },
    {
      header: 'Actions', align: 'right', className: 'whitespace-nowrap', cell: (r) => (
        <div className="flex justify-end gap-1">
          <IconButton title="Run now" disabled={busy} onClick={() => act(r, 'run')}><Play className="size-4" /></IconButton>
          <IconButton title={r.active ? 'Pause' : 'Activate'} onClick={() => act(r, 'toggle')}>{r.active ? <Pause className="size-4" /> : <Play className="size-4 text-primary" />}</IconButton>
          <IconButton title="Runs and downloads" onClick={() => act(r, 'runs')}><History className="size-4" /></IconButton>
          <IconButton title="Delete report" danger onClick={() => act(r, 'delete')}><Trash2 className="size-4" /></IconButton>
        </div>
      ),
    },
  ];
  const history: ListColumn<ReportRun>[] = [
    { header: 'Time', cell: (r) => serverDate(r.created_at).toLocaleString() },
    { header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
    { header: 'Rows', align: 'right', cell: (r) => r.row_count.toLocaleString() },
    { header: 'Message', className: 'text-muted-foreground', cell: (r) => r.message },
    { header: 'File', align: 'right', cell: (r) => r.file_name && <button onClick={() => void downloadFile(`/api/reports/runs/${r.id}/download`, r.file_name)} className="inline-flex items-center gap-1 text-primary hover:underline"><Download className="size-3.5" /> CSV</button> },
  ];

  return (
    <>
      <ErrorBanner message={error} />
      <ResourceList items={reports} view="table" columns={columns} renderCard={() => null} empty={{ title: 'No reports yet' }}
        expanded={(r) => open !== r.id ? null : !runs ? <Loading compact /> : <ResourceList items={runs} view="table" columns={history} renderCard={() => null} empty={{ title: 'No runs yet' }} />} />
    </>
  );
}
