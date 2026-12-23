import { useState } from 'react';
import { History, Pause, Pencil, Play, Trash2 } from 'lucide-react';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { IconButton } from '@/components/common/IconButton';
import { Loading } from '@/components/common/Loading';
import { ResourceList, type ListColumn } from '@/components/common/ResourceList';
import { Badge } from '@/components/ui/kit';
import { Sparkline } from '@/features/metrics/Sparkline';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { api } from '@/lib/api';
import type { Alert, AlertRun, AlertRunResult } from '@/lib/types';
import { fmt, serverDate, timeAgo } from '@/lib/utils';
import { StatusBadge, ruleText } from './alertOps';

/** All alerts as one table: status, rule, last value and trend, row actions, and each row's run history. */
export function AlertsTable({ alerts, datasetName, onChanged, onEdit }: { alerts: Alert[]; datasetName: (id?: string) => string | undefined; onChanged: () => void; onEdit: (id: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [runs, setRuns] = useState<AlertRun[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [act, { busy, error }] = useAsyncAction(async (a: Alert, what: 'run' | 'toggle' | 'delete' | 'history') => {
    setMessage(null);
    if (what === 'history') {
      if (open === a.id) return setOpen(null);
      setOpen(a.id);
      setRuns(null);
      return setRuns(await api.get<AlertRun[]>(`/alerts/${a.id}/runs`));
    }
    if (what === 'delete') {
      if (!window.confirm(`Delete alert "${a.name}"?`)) return;
      await api.del(`/alerts/${a.id}`);
    } else {
      const r = await api.post<AlertRunResult>(`/alerts/${a.id}/${what}`);
      if (what === 'run') setMessage(`${a.name}: ${r.status.toUpperCase()}, ${r.message ?? `value ${fmt(r.value)}`}`);
    }
    onChanged();
  });

  const columns: ListColumn<Alert>[] = [
    { header: 'Name', cell: (a) => <><span className="font-medium">{a.name}</span>{!a.active && <Badge className="ml-2" variant="neutral" label="paused" />}</> },
    { header: 'Status', cell: (a) => <StatusBadge status={a.last_status} /> },
    // what it watches: its dataset, else the first table its query reads
    { header: 'Table', className: 'text-muted-foreground', cell: (a) => datasetName(a.dataset_id) ?? a.metric_sql.match(/\bfrom\s+"?([\w.]+)/i)?.[1] ?? '—' },
    { header: 'Rule', cell: (a) => ruleText(a.operator, fmt(a.threshold)) },
    { header: 'Every', className: 'whitespace-nowrap', cell: (a) => `${a.schedule_minutes} min` },
    { header: 'Last value', align: 'right', className: 'tabular-nums font-medium', cell: (a) => (a.last_value == null ? '—' : fmt(a.last_value)) },
    { header: 'Trend', cell: (a) => <Sparkline values={a.history ?? []} className="h-6 w-20" /> },
    { header: 'Last run', className: 'whitespace-nowrap text-muted-foreground', cell: (a) => (a.last_run_at ? <span title={serverDate(a.last_run_at).toLocaleString()}>{timeAgo(a.last_run_at)}</span> : 'not yet') },
    {
      header: 'Actions', align: 'right', className: 'whitespace-nowrap', cell: (a) => (
        <div className="flex justify-end gap-1">
          <IconButton title="Run now" disabled={busy} onClick={() => act(a, 'run')}><Play className="size-4" /></IconButton>
          <IconButton title={a.active ? 'Pause' : 'Activate'} onClick={() => act(a, 'toggle')}>{a.active ? <Pause className="size-4" /> : <Play className="size-4 text-primary" />}</IconButton>
          <IconButton title="Edit" onClick={() => onEdit(a.id)}><Pencil className="size-4" /></IconButton>
          <IconButton title="History" onClick={() => act(a, 'history')}><History className="size-4" /></IconButton>
          <IconButton title="Delete alert" danger onClick={() => act(a, 'delete')}><Trash2 className="size-4" /></IconButton>
        </div>
      ),
    },
  ];
  const history: ListColumn<AlertRun>[] = [
    { header: 'Time', cell: (r) => serverDate(r.ran_at ?? r.created_at ?? '').toLocaleString() },
    { header: 'Value', align: 'right', cell: (r) => fmt(r.value) },
    { header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
    { header: 'Message', className: 'text-muted-foreground', cell: (r) => r.message ?? '' },
  ];

  return (
    <>
      <ErrorBanner message={error} />
      {message && <p className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary">{message}</p>}
      <ResourceList items={alerts} view="table" columns={columns} renderCard={() => null} empty={{ title: 'No alerts match the filters' }}
        expanded={(a) => open !== a.id ? null : !runs ? <Loading compact /> : <ResourceList items={runs} view="table" columns={history} renderCard={() => null} empty={{ title: 'No runs yet' }} />} />
    </>
  );
}
