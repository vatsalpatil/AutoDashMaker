import { useMemo, useState } from 'react';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { Loading } from '@/components/common/Loading';
import { PageHeader } from '@/components/common/PageHeader';
import { useFieldFilters, type FieldDef } from '@/components/common/useFieldFilters';
import { EmptyState } from '@/components/ui/kit';
import { AlertForm } from '@/features/alerts/AlertForm';
import { AlertsTable } from '@/features/alerts/AlertsTable';
import { useApi } from '@/hooks/useApi';
import type { Alert, Dataset } from '@/lib/types';

const status = (a: Alert) => a.last_status ?? 'never run';

/** Metric alerts: create, run, pause, inspect history; ReUI filters narrow the list. */
export default function AlertsPage() {
  const alerts = useApi<Alert[]>('/alerts');
  const datasets = useApi<Dataset[]>('/datasets').data ?? [];
  const names = useMemo(() => new Map(datasets.map((d) => [d.id, d.name])), [datasets]);

  const fields = useMemo<FieldDef<Alert>[]>(() => [
    { id: 'name', label: 'Name', type: 'text', get: (a) => a.name },
    { id: 'status', label: 'Status', type: 'select', get: status, options: ['ok', 'triggered', 'error', 'never run'].map((v) => ({ value: v, label: v })) },
    { id: 'dataset', label: 'Dataset', type: 'select', get: (a) => a.dataset_id, options: datasets.map((d) => ({ value: d.id, label: d.name })) },
    { id: 'state', label: 'State', type: 'select', get: (a) => (a.active ? 'active' : 'paused'), options: [{ value: 'active', label: 'Active' }, { value: 'paused', label: 'Paused' }] },
  ], [datasets]);
  const filters = useFieldFilters(fields);
  const [editing, setEditing] = useState<string | null>(null);

  if (!alerts.data) return alerts.error ? <ErrorBanner message={alerts.error} /> : <Loading />;
  const shown = filters.apply(alerts.data);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Alerts" description="Get notified when a metric crosses a line you care about." />
      <AlertForm datasets={datasets} onCreated={alerts.reload} />
      <div className="flex flex-wrap items-center gap-2">{filters.bar}</div>
      {editing && <AlertForm key={editing} edit={alerts.data.find((a) => a.id === editing)} datasets={datasets} onCreated={() => { setEditing(null); alerts.reload(); }} onCancel={() => setEditing(null)} />}
      {alerts.data.length === 0
        ? <EmptyState title="No alerts yet" description="An alert watches one number (a metric or a query result) on a schedule and notifies you when it crosses a threshold, e.g. daily revenue below 1,000. Pick a dataset, set the condition in the form above, then press Create." />
        : <AlertsTable alerts={shown} datasetName={(id) => names.get(id ?? '')} onChanged={alerts.reload} onEdit={setEditing} />}
    </div>
  );
}
