import { useState } from 'react';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { ResourceList } from '@/components/common/ResourceList';
import { Button, Card, TextInput } from '@/components/ui/kit';
import { useApi } from '@/hooks/useApi';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/utils';

interface Hook { id: string; name: string; prefix: string; dataset_id?: string | null; last_at?: string | null }

/** Secret URLs other apps POST rows to; each one fills its own dataset. */
export default function WebhookSettings() {
  const hooks = useApi<Hook[]>('/webhooks');
  const [name, setName] = useState('');
  const [url, setUrl] = useState<string | null>(null);
  const [create, creating] = useAsyncAction(async () => {
    const h = await api.post<{ path: string }>('/webhooks', { name });
    setUrl(window.location.origin + h.path);
    setName('');
    hooks.reload();
  });
  const [remove, removing] = useAsyncAction(async (h: Hook) => {
    if (!window.confirm(`Delete webhook "${h.name}"? Apps using its URL will stop working. Its dataset is kept.`)) return;
    await api.del(`/webhooks/${h.id}`);
    hooks.reload();
  });

  return (
    <Card padding={4}>
      <h2 className="font-semibold">Receive data (incoming webhooks)</h2>
      <p className="mb-3 text-sm text-muted-foreground">Another app sends JSON to a secret URL and the rows are added to a dataset with the same name.</p>
      <ErrorBanner message={creating.error ?? removing.error ?? hooks.error} />
      <ResourceList items={hooks.data ?? []} view="table" renderCard={() => null} empty={{ title: 'No webhooks yet' }}
        columns={[
          { header: 'Name', cell: (h) => <span className="font-medium">{h.name}</span> },
          { header: 'Key starts', className: 'text-muted-foreground', cell: (h) => `${h.prefix}…` },
          { header: 'Last rows', className: 'text-muted-foreground', cell: (h) => (h.last_at ? timeAgo(h.last_at) : 'nothing yet') },
          { header: 'Actions', align: 'right', cell: (h) => <Button variant="secondary" label="Delete" onClick={() => remove(h)} /> },
        ]} />
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <TextInput label="Name" value={name} onChange={setName} placeholder="e.g. shop orders" />
        <Button variant="primary" label="Create webhook" onClick={() => create()} isDisabled={creating.busy || !name.trim()} />
      </div>
      {url && (
        <div className="mt-3 rounded-md border border-primary/30 bg-primary/10 p-3 text-sm">
          <p className="font-medium">Copy this URL now; it is shown only once.</p>
          <code className="mt-1 block break-all">{url}</code>
          <code className="mt-2 block break-all text-xs text-muted-foreground">{`curl -X POST ${url} -d '[{"item":"tea","qty":2}]'`}</code>
        </div>
      )}
    </Card>
  );
}
