import { useState } from 'react';
import { useLocalStorage } from './useLocalStorage';

/** Client-side pages over a list; the rows-per-page choice is remembered for every list. */
export function usePaged<T>(items: T[]) {
  const [size, setSize] = useLocalStorage('list.pageSize', 10);
  const [wanted, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(wanted, pages - 1);   // the list may have shrunk (filter, delete)
  return {
    rows: items.slice(page * size, (page + 1) * size),
    pager: { page, size, total: items.length, onPage: setPage, onSize: (n: number) => { setSize(n); setPage(0); } },
  };
}
