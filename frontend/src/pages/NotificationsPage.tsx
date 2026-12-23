import { useState } from 'react';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { Loading } from '@/components/common/Loading';
import { PageHeader } from '@/components/common/PageHeader';
import { ResourceList } from '@/components/common/ResourceList';
import { Badge, Button } from '@/components/ui/kit';
import { useApi } from '@/hooks/useApi';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { api } from '@/lib/api';
import type { AppNotification } from '@/lib/types';
import { countLabel, timeAgo } from '@/lib/utils';

/** Every notification, one card per alert / report / sync source, newest first. */
function group(list: AppNotification[]) {
  const groups = new Map<string, AppNotification[]>();
  for (const n of list) {
    const key = n.alert_id ?? n.message.replace(/^(Report ready — |Sync failed for )/, '').split(':')[0];
    groups.set(key, [...(groups.get(key) ?? []), n]);
  }
  return [...groups.entries()];
}

export default function NotificationsPage() {
  const list = useApi<AppNotification[]>('/alerts/notifications/list');
  const [open, setOpen] = useState<string | null>(null);
  const [markRead, marking] = useAsyncAction(async (ids: string[]) => {
    await api.post('/alerts/notifications/read-many', { ids });
    list.reload();
  });
  if (!list.data) return list.error ? <ErrorBanner message={list.error} /> : <Loading />;
  const unread = list.data.filter((n) => !n.read).map((n) => n.id);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Notifications" description={`${countLabel(unread.length, 'unread message')}, grouped by what sent them.`} />
      <ErrorBanner message={marking.error} />
      {unread.length > 0 && <div><Button variant="secondary" label="Mark all read" onClick={() => markRead(unread)} isDisabled={marking.busy} /></div>}
      <ResourceList items={group(list.data).map(([id, items]) => ({ id, items, fresh: items.filter((n) => !n.read).map((n) => n.id) }))} view="table" renderCard={() => null}
        empty={{ title: 'Nothing yet', description: 'Alerts, reports and sync failures appear here.' }}
        columns={[
          { header: 'Latest message', cell: (g) => <span className="font-medium">{g.items[0].message}</span> },
          { header: 'New', align: 'right', cell: (g) => (g.fresh.length ? <Badge variant="red" label={String(g.fresh.length)} /> : '—') },
          { header: 'Total', align: 'right', className: 'tabular-nums', cell: (g) => g.items.length.toLocaleString() },
          { header: 'Last', className: 'whitespace-nowrap text-muted-foreground', cell: (g) => timeAgo(g.items[0].created_at) },
          { header: 'Actions', align: 'right', className: 'whitespace-nowrap', cell: (g) => (
            <div className="flex justify-end gap-2">
              {g.items.length > 1 && <Button variant="secondary" label={open === g.id ? 'Hide' : 'Show all'} onClick={() => setOpen(open === g.id ? null : g.id)} />}
              {g.fresh.length > 0 && <Button variant="secondary" label="Mark read" onClick={() => markRead(g.fresh)} isDisabled={marking.busy} />}
            </div>
          ) },
        ]}
        expanded={(g) => open !== g.id ? null : <ul className="space-y-1 text-xs text-muted-foreground">{g.items.slice(0, 100).map((n) => <li key={n.id}>{timeAgo(n.created_at)} · {n.message}</li>)}</ul>} />
    </div>
  );
}
