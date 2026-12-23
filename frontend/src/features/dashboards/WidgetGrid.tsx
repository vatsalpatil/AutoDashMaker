import { useCallback, useEffect, useRef } from 'react';
import { Responsive, type Layout } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import { useMeasure } from '@/hooks/useMeasure';
import type { Widget } from '@/lib/types';
import { ContentCard, isContent } from './ContentCards';
import { WidgetView } from './WidgetView';
import { MobileStack } from './MobileStack';
import { useResizePush } from './resizePush';
import { InsertLine, useDropInsert } from './dropInsert';
import { groupOf, type WidgetGroups } from './widgetGroups';
import { BoxFrames, boxesOf, isLocked } from './widgetBoxes';
import { closeGaps, evenBottoms, fitLayout, rowHeights, rowsFor } from './autoFit';
import { AutoHeightContext } from './autoHeightContext';

/** The draggable / resizable 12-column grid of widgets for one dashboard page. */
export function WidgetGrid({ widgets, layout, editing, onLayoutChange, onAutoFit, onRemove, onFullscreen, onSettings, groups: g, plainSelect = false, dropSize, onDropWidget, gridX = 2, gridY = 4 }: {
  /** Save auto-fitted heights while viewing (omit to turn auto height off). */
  onAutoFit?: (layout: Layout[]) => void;
  groups: WidgetGroups;
  dropSize?: { w: number; h: number } | null;   // set while a parked widget is dragged from the editor's tray
  onDropWidget?: (layout: Layout[], item: Layout) => void;
  plainSelect?: boolean;   // full editor: a plain click selects (Ctrl/Shift adds); inline: only Ctrl/Shift
  gridX?: number;
  gridY?: number;
  widgets: Widget[];
  layout: Layout[];
  editing: boolean;
  onLayoutChange: (layout: Layout[]) => void;
  onRemove: (id: string) => void;
  onFullscreen: (w: Widget) => void;
  onSettings: (w: Widget) => void;
}) {
  const [ref, { w: width }] = useMeasure();
  const push = useResizePush(12 * gridX);
  const canvas = useRef<HTMLDivElement>(null);
  const ins = useDropInsert(12 * gridX, (e) => {
    const r = canvas.current?.getBoundingClientRect();
    return r && e ? { x: (e.clientX - r.left) / (r.width / (12 * gridX)), y: (e.clientY - r.top) / (92 / gridY) } : null;
  });
  // auto height: gather the widgets' reports, then fit them all at once (one save, no flicker)
  const wanted = useRef(new Map<string, number>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(layout);
  latest.current = layout;
  const report = useCallback((id: string, px: number) => {
    const rowPx = 92 / gridY;
    const cur = latest.current.find((l) => l.i === id);
    const rows = rowsFor(px, rowPx, 13 * gridY);   // at most 13 stored rows; longer content scrolls inside
    if (!cur) return;
    wanted.current.set(id, rows);   // kept for every report: a row's height is the tallest need in it
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const next = fitLayout(latest.current, rowHeights(latest.current, wanted.current, 4 * gridY));
      if (next) onAutoFit?.(next.map((c) => ({ ...latest.current.find((l) => l.i === c.i)!, y: c.y, h: c.h })));
    }, 500);
  }, [gridY, onAutoFit]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const boxes = boxesOf(widgets);
  const byId = new Map(widgets.map((w) => [w.id, w]));
  const gridLayout = editing ? layout.map((l) => (byId.get(l.i) && isLocked(byId.get(l.i)!) ? { ...l, static: true } : l)) : evenBottoms(closeGaps(layout), 2 * gridY);
  if (widgets.length === 0 && !editing) {
    return (
      <div className="rounded-lg border border-dashed border-input p-8 text-center text-sm text-muted-foreground">
        <p className="font-medium text-foreground">This page is empty</p>
        <p className="mt-1">Use <b>Add widget</b> to place a saved chart, a key number, a text note or a section heading, or <b>Edit with AI</b> to describe what you want to see.</p>
      </div>
    );
  }
  const phone = !editing && width > 0 && width < 640;
  return (
    // measured with a ResizeObserver: the sidebar opening/closing resizes the container without a window resize
    <AutoHeightContext.Provider value={!editing && !phone && onAutoFit ? report : null}>
    <div ref={ref} className="min-w-0">
    <div ref={canvas} className={`relative ${editing ? 'min-h-[60vh]' : ''}`}>
    {editing && width > 0 && <InsertLine hint={ins.hint} colW={width / (12 * gridX)} rowH={92 / gridY} />}
    {editing && width > 0 && <BoxFrames boxes={boxes} layout={layout} colW={width / (12 * gridX)} rowH={92 / gridY} />}
    {phone && <MobileStack widgets={widgets} layout={layout} cols={12 * gridX} rowPx={92 / gridY} onFullscreen={onFullscreen} />}
    {width > 0 && !phone && <Responsive
      width={width}
      className="layout"
      layouts={{ lg: gridLayout }}
      breakpoints={{ lg: 0 }}
      cols={{ lg: 12 * gridX }}
      rowHeight={92 / gridY}   // one stored row = 92 px whatever the snap; gaps come from each cell's padding
      margin={[0, 0]}
      draggableHandle=".widget-drag-handle"
      resizeHandles={['se', 'e', 's', 'w']}
      compactType={null}            // widgets stay where you put them: nothing jumps up to fill gaps
      preventCollision={false}
      allowOverlap   // nothing moves while dragging; dropInsert / resizePush open space themselves
      draggableCancel="button, input, textarea, select, a"
      useCSSTransforms
      isDraggable={editing}
      isResizable={editing}
      isDroppable={editing && !!onDropWidget}
      droppingItem={{ i: '__drop__', w: dropSize?.w ?? 6 * gridX, h: dropSize?.h ?? 3 * gridY }}
      onDrop={(l: Layout[], item: Layout | undefined) => item && onDropWidget?.(l.filter((x) => x.i !== '__drop__'), item)}
      onDragStart={ins.onDragStart}
      onDrag={ins.onDrag}
      onDragStop={(l, o, n, p, e) => { g.onDragStop(l, o, n); ins.onDragStop(l, o, n, p, e); }}
      onResizeStart={push.onResizeStart}
      onResize={push.onResize}
      onLayoutChange={(l) => onLayoutChange(g.applyGroupMove(ins.apply(l, g.hasMates)))}
    >
      {widgets.map((w) => (
        <div key={w.id}
          // Ctrl/Shift + click selects for grouping; selected = solid ring, grouped = dashed outline
          onClickCapture={(e) => {
            if (!editing) return;
            const add = e.ctrlKey || e.metaKey || e.shiftKey;
            if (add) { e.preventDefault(); e.stopPropagation(); g.toggle(w.id); }
            else if (plainSelect && !(e.target as HTMLElement).closest('button, a, input, textarea, select')) g.select([w.id]);
          }}
          className={`p-1.5 ${editing && g.selected.has(w.id) ? '[&>*]:ring-2 [&>*]:ring-primary' : editing && groupOf(w) ? '[&>*]:outline-dashed [&>*]:outline-1 [&>*]:outline-primary/50' : ''}`}>
          {isContent(w)
            ? <ContentCard widget={w} editing={editing} onRemove={() => onRemove(w.id)} onEdit={() => onSettings(w)} />
            : <WidgetView widget={w} editing={editing} onRemove={() => onRemove(w.id)} onFullscreen={() => onFullscreen(w)} onSettings={() => onSettings(w)} />}
        </div>
      ))}
    </Responsive>}
    </div>
    </div>
    </AutoHeightContext.Provider>
  );
}
