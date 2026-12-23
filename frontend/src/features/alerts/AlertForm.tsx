import { useEffect, useState } from 'react';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { SelectField } from '@/components/common/SelectField';
import { Button, Card, TextArea, TextInput } from '@/components/ui/kit';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { api } from '@/lib/api';
import type { AlertIn } from '@/lib/api-schema';
import type { Alert, Dataset } from '@/lib/types';
import { OPERATORS } from './alertOps';

const EMPTY = { name: '', dataset_id: '', metric_sql: '', operator: 'gt', threshold: '', schedule_minutes: '60' };

/** "Create alert" card: a name, the dataset, a one-number SQL metric, a rule and a schedule. */
export function AlertForm({ datasets, onCreated, edit, onCancel }: { datasets: Dataset[]; onCreated: () => void; edit?: Alert; onCancel?: () => void }) {
  const [form, setForm] = useState(() => (edit
    ? { name: edit.name, dataset_id: edit.dataset_id ?? '', metric_sql: edit.metric_sql, operator: edit.operator, threshold: String(edit.threshold), schedule_minutes: String(edit.schedule_minutes) }
    : EMPTY));
  const set = (patch: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...patch }));
  useEffect(() => { if (!edit && !form.dataset_id && datasets.length > 0) set({ dataset_id: datasets[0].id }); }, [datasets, form.dataset_id]);

  const [note, setNote] = useState<string | null>(null);
  const [create, { busy, error }] = useAsyncAction(async () => {
    // typed from the backend model (lib/api-schema.ts is generated): a renamed field fails the build, not production
    const body: AlertIn = { ...form, threshold: Number(form.threshold), schedule_minutes: Number(form.schedule_minutes) };
    if (edit) {
      await api.patch(`/alerts/${edit.id}`, { ...body, dataset_id: form.dataset_id || null, active: edit.active });
      onCreated();
      return;
    }
    const saved = await api.post<{ note?: string }>('/alerts', body);
    setNote(saved.note ?? null);   // e.g. the text value's spelling was matched to the data
    set({ name: '', metric_sql: '', threshold: '' });
    onCreated();
  });

  return (
    <Card padding={4}>
      <h2 className="mb-3 font-semibold">{edit ? `Edit ${edit.name}` : 'Create alert'}</h2>
      <ErrorBanner message={error} />
      {note && <p className="mb-3 rounded-lg bg-info/10 px-3 py-2 text-sm text-info">Alert saved. {note}</p>}
      <div className="grid gap-3 md:grid-cols-2">
        <TextInput label="Name" value={form.name} onChange={(v) => set({ name: v })} placeholder="e.g. Refund spike" />
        <SelectField label="Dataset" value={form.dataset_id} onChange={(e) => set({ dataset_id: e.target.value })}>
          {datasets.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </SelectField>
        <div className="md:col-span-2">
          <TextArea label="Metric SQL" value={form.metric_sql} onChange={(v) => set({ metric_sql: v })} rows={2}
            placeholder="SELECT COUNT(*) FROM orders WHERE status='refunded'" />
          <p className="mt-1 text-xs text-muted-foreground">A single SELECT returning one numeric value.</p>
        </div>
        <SelectField label="Operator" value={form.operator} onChange={(e) => set({ operator: e.target.value })}>
          {OPERATORS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </SelectField>
        <div className="grid grid-cols-2 gap-3">
          <TextInput label="Threshold" value={form.threshold} onChange={(v) => set({ threshold: v })} placeholder="e.g. 100" />
          <TextInput label="Schedule (minutes)" value={form.schedule_minutes} onChange={(v) => set({ schedule_minutes: v })} placeholder="60" />
        </div>
      </div>
      <div className="mt-4">
        <Button variant="primary" label={busy ? 'Saving…' : edit ? 'Save changes' : 'Create alert'} onClick={() => create()}
          isDisabled={busy || !form.name.trim() || (!edit && !form.dataset_id) || !form.metric_sql.trim() || !form.threshold} />
        {onCancel && <Button className="ml-2" variant="secondary" label="Cancel" onClick={onCancel} />}
      </div>
    </Card>
  );
}
