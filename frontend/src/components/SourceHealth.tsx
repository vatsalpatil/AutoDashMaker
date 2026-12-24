import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card } from '@/components/ui/kit';
import { RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { Pager } from '@/components/common/Pager';
import { ResourceList } from '@/components/common/ResourceList';
import type { ListViewMode } from '@/hooks/useListView';
import type { SourceHealthItem } from '@/lib/types';

const PER_PAGE = 6;

/** Live connectivity of saved connections (uploaded files have nothing to reach), one page at a time so only those are tested, plus auto-refresh state and the last refresh error. */
export function SourceHealth({ view }: { view: ListViewMode }) {
  const [items, setItems] = useState<SourceHealthItem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  const load = useCallback(() => {
    setBusy(true);
    api.get<{ sources: SourceHealthItem[]; total: number }>(`/sources/health?files=false&limit=${PER_PAGE}&offset=${page * PER_PAGE}`)
      .then((r) => { setItems(r.sources); setTotal(r.total); })
      .catch(() => setItems([]))
      .finally(() => setBusy(false));
  }, [page]);
  useEffect(load, [load]);

  if (items === null || items.length === 0) return null;
  const down = items.filter((s) => s.connection && !s.connection.ok).length;

  return (
    <Card padding={4}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">Connection health</h2>
            <Badge variant={down ? 'red' : 'green'} label={down ? `${down} unreachable` : 'all reachable'} />
          </div>
          <Button variant="secondary" label={busy ? 'Checking…' : 'Re-check'} isDisabled={busy}
            icon={<RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />} onClick={load} />
        </div>
        <ResourceList items={items} view={view} empty={{ title: 'No connections' }}
          columns={[
            { header: 'Connection', cell: (s) => <span className="font-medium">{s.name}</span> },
            { header: 'Type', cell: (s) => s.type },
            { header: 'State', cell: (s) => (s.connection
              ? <Badge variant={s.connection.ok ? 'green' : 'red'} label={s.connection.ok ? 'online' : 'offline'} />
              : <Badge variant="neutral" label="unchecked" />) },
            { header: 'Datasets', className: 'tabular-nums', cell: (s) => `${s.dataset_count}${s.auto_refresh_datasets > 0 ? ` (${s.auto_refresh_datasets} auto-refreshing)` : ''}` },
            { header: 'Response', className: 'tabular-nums', cell: (s) => (s.connection?.latency_ms != null ? `${Math.round(s.connection.latency_ms)} ms` : '—') },
            { header: 'Problem', cell: (s) => ((!s.connection || s.connection.ok) && !s.last_refresh_error ? '' : (
              <span className="text-xs">
                {s.connection && !s.connection.ok && <span className="text-destructive">{s.connection.detail}</span>}
                {s.last_refresh_error && <span className="text-warning"> Last refresh failed: {s.last_refresh_error}</span>}
              </span>
            )) },
          ]} />
        <Pager page={page} size={PER_PAGE} total={total} onPage={setPage} />
      </div>
    </Card>
  );
}
