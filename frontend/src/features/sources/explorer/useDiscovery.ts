import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import type { Discovery } from './explorerModel';

/** Asks a source for its tables the first time its folder is opened (a live call), and again on `rescan`. */
export function useDiscovery(expanded: string[], sourceIds: string[]) {
  const [found, setFound] = useState<Discovery>({});
  const asked = useRef(new Set<string>());

  const rescan = useCallback(async (id: string) => {
    asked.current.add(id);
    setFound((f) => ({ ...f, [id]: { items: f[id]?.items, loading: true } }));
    try {
      const r = await api.get<{ items: { name: string }[] }>(`/sources/${id}/discover`);
      setFound((f) => ({ ...f, [id]: { items: r.items } }));
    } catch (e) {
      setFound((f) => ({ ...f, [id]: { error: (e as Error).message } }));
    }
  }, []);

  useEffect(() => {
    for (const id of sourceIds) {
      if (expanded.includes(`src:${id}`) && !asked.current.has(id)) rescan(id);
    }
  }, [expanded, sourceIds, rescan]);

  return { found, rescan };
}
