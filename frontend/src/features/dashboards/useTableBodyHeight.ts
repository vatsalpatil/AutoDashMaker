import { useCallback, useEffect, useState } from 'react';

/**
 * The height a data grid's widget body needs, read from what is rendered: everything around the rows (toolbar, page bar)
 * plus the table itself (header, rows, totals). 0 until the grid has drawn. A row-count formula drifted whenever the grid
 * changed, leaving an empty strip under short tables.
 */
export function useTableBodyHeight(enabled: boolean) {
  const [body, setBody] = useState<HTMLDivElement | null>(null);
  const [px, setPx] = useState(0);
  const ref = useCallback((node: HTMLDivElement | null) => setBody(node), []);

  useEffect(() => {
    if (!body || !enabled) return;
    const watched = new Set<Element>();
    const measure = () => {
      const table = body.querySelector<HTMLElement>('[data-slot="data-grid-table"]');
      const viewport = table?.closest<HTMLElement>('[data-slot="scroll-area-viewport"]');
      if (!table || !viewport) return;
      for (const el of [table, viewport]) if (!watched.has(el)) { watched.add(el); sizes.observe(el); }
      setPx(Math.ceil(body.clientHeight - viewport.clientHeight + table.offsetHeight));
    };
    const sizes = new ResizeObserver(measure);
    const drawn = new MutationObserver(measure);   // the grid appears after its data has loaded
    sizes.observe(body);
    drawn.observe(body, { childList: true, subtree: true });
    measure();
    return () => { sizes.disconnect(); drawn.disconnect(); };
  }, [body, enabled]);

  return [ref, px] as const;
}
