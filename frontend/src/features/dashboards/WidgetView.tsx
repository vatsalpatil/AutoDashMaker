import { useContext, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { sendToAsk } from '@/lib/askHandoff';
import { DownloadMenu } from '@/components/common/DownloadMenu';
import { BarChart3, Download, ExternalLink, GripVertical, Maximize2, MessageSquare, Settings2, Table2, X } from 'lucide-react';
import { useMeasure } from '@/hooks/useMeasure';
import type { Widget } from '@/lib/types';
import { useWidgetData } from './useWidgetData';
import { useTableBodyHeight } from './useTableBodyHeight';
import { DashboardFilterProvider } from './dashboardFilters';
import { useWidgetFilter, WidgetFilter } from './WidgetFilter';
import { WidgetBody } from './WidgetBody';
import { AUTO_HEIGHT_TYPES, pivotPx } from './autoFit';
import { AutoHeightContext } from './autoHeightContext';
import { HowCalculated } from './HowCalculated';
import { DriversButton } from './DriversButton';
import { takeaway } from './takeaway';

const TITLE_SIZE_CLS: Record<string, string> = { sm: 'text-xs', md: 'text-sm', lg: 'text-base', xl: 'text-lg' };

export function SectionWidgetView({
  widget,
  editing,
  onRemove,
}: {
  widget: Widget;
  editing: boolean;
  onRemove: () => void;
}) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-lg border border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950">
      <div className="flex items-center justify-between gap-1 bg-blue-100 px-3 py-2 dark:bg-blue-900">
        <div className="flex min-w-0 items-center gap-1">
          {editing && (
            <span className="widget-drag-handle cursor-grab text-blue-400 hover:text-blue-600 dark:hover:text-blue-300" aria-label="Drag section">
              <GripVertical className="h-4 w-4" />
            </span>
          )}
          <span className="truncate text-sm font-bold uppercase tracking-wide text-blue-800 dark:text-blue-100">
            {widget.title ?? 'Section'}
          </span>
        </div>
        <button onClick={onRemove} className="shrink-0 text-blue-400 hover:text-destructive" aria-label="Remove section">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="flex-1" />
    </div>
  );
}

export function WidgetView({
  widget,
  editing,
  onRemove,
  onFullscreen,
  onSettings,
}: {
  widget: Widget;
  editing: boolean;
  onRemove: () => void;
  onFullscreen: () => void;
  onSettings: () => void;
}) {
  const { chart, data } = useWidgetData(widget.chart_id);
  const column = chart && chart.spec.type !== 'kpi' ? chart.spec.encoding.x : undefined;
  const own = useWidgetFilter(column, data);
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const [fit, setFit] = useState(true); // fit = auto-resize to widget; scroll = natural size + scroll
  const [bodyRef, bodySize] = useMeasure();
  // auto height: lists / tables report the height their content needs; the grid resizes the widget to it
  const reportHeight = useContext(AutoHeightContext);
  const auto = !!reportHeight && view === 'chart' && fit && AUTO_HEIGHT_TYPES.has(chart?.spec.type ?? '');
  const [contentRef, content] = useMeasure();
  const headRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLParagraphElement>(null);
  // tables and pivots keep filling their box: a table's needed height is measured, a pivot's follows from its row count
  const type = chart?.spec.type;
  const fills = type === 'table' || type === 'pivot';
  const [tableRef, tablePx] = useTableBodyHeight(auto && type === 'table');
  const pivotRows = data && type === 'pivot' ? new Set(data.rows.map((r) => r[String(chart!.spec.encoding.x)])).size : 0;
  const small = chart?.spec.options?.tableFontSize === 'xs' || widget.settings?.tableFontSize === 'xs';
  useEffect(() => {
    if (!auto) return;
    const chrome = (headRef.current?.offsetHeight ?? 28) + 4 + 24 + 12;   // header + gap, card + cell padding
    if (type === 'pivot') { if (pivotRows) reportHeight!(widget.id, pivotPx(pivotRows, small)); return; }
    const body = type === 'table' ? tablePx : content.h;
    const noteH = type === 'table' ? noteRef.current?.offsetHeight ?? 0 : 0;
    if (body > 0) reportHeight!(widget.id, body + chrome + noteH);
  }, [auto, content.h, tablePx, pivotRows, small, type, widget.id, reportHeight]);

  const navigate = useNavigate();
  const explain = () => { sendToAsk(`Why did ${chart?.name ?? widget.title} change? Compare the latest month with the one before and show the biggest drivers.${data?.sql ? ` The number comes from this query, so use its formula:\n${data.sql}` : ''}`); navigate('/ask'); };

  const bodyOverflow = view === 'table' ? 'overflow-auto' : fit ? 'overflow-hidden' : 'overflow-auto';
  const s = widget.settings ?? {};
  const shown = data ? own.apply(data) : data;   // the sentence must describe what the chart draws
  const note = view === 'chart' && chart && shown && s.takeaway !== false ? takeaway({ ...chart.spec, options: { ...chart.spec.options, ...s } }, shown.columns, shown.rows) : null;
  const titleOverride = typeof s.title === 'string' && s.title.trim() !== '' ? s.title : null;
  const titleCls = TITLE_SIZE_CLS[String(s.titleSize ?? 'md')] ?? 'text-sm';

  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card p-3 ">
      <div ref={headRef} className="mb-1 flex items-center justify-between gap-1">
        <div className="flex min-w-0 items-center gap-1">
          {editing && (
            <span className="widget-drag-handle cursor-grab text-muted-foreground/70 hover:text-muted-foreground" aria-label="Drag widget">
              <GripVertical className="h-4 w-4" />
            </span>
          )}
          <span className={`truncate font-semibold ${titleCls}`}>{titleOverride ?? chart?.name ?? (widget.title || 'Chart')}</span>
          {chart && data?.sql && <HowCalculated data={data} chartId={widget.chart_id} title={titleOverride ?? chart.name} type={chart.spec.type}
            x={chart.spec.encoding.x} y={chart.spec.encoding.y as string | undefined} />}
        </div>
        <div className="hidden shrink-0 items-center gap-1 group-hover:flex group-focus-within:flex has-[[data-popup-open]]:flex">
          {editing && (
            <button onClick={onSettings} className="text-muted-foreground/70 hover:text-blue-500" aria-label="Widget settings" title="Widget settings">
              <Settings2 className="h-4 w-4" />
            </button>
          )}
          {chart?.spec.type !== 'kpi' && (
            <button
              onClick={() => setView((v) => (v === 'chart' ? 'table' : 'chart'))}
              className="text-muted-foreground/70 hover:text-blue-500"
              aria-label="Toggle chart/table view"
              title={view === 'chart' ? 'Show as table' : 'Show as chart'}
            >
              {view === 'chart' ? <Table2 className="h-4 w-4" /> : <BarChart3 className="h-4 w-4" />}
            </button>
          )}
          {!!data?.rows.length && (
            <DownloadMenu columns={() => data.columns} rows={() => shown?.rows ?? data.rows} name={titleOverride ?? chart?.name ?? 'widget'}
              className="text-muted-foreground/70 hover:text-blue-500" />
          )}
          {column && own.values.length > 0 && <WidgetFilter column={column} values={own.values} hidden={own.hidden} setHidden={own.setHidden} />}
          {chart?.spec.type === 'kpi' && widget.chart_id && <DriversButton chartId={widget.chart_id} name={titleOverride ?? chart.name} />}
          {chart?.spec.type === 'kpi' && (
            <button onClick={explain} className="text-muted-foreground/70 hover:text-blue-500" aria-label="Explain this change" title="Explain this change">
              <MessageSquare className="h-4 w-4" />
            </button>
          )}
          {view === 'chart' && chart?.spec.type !== 'kpi' && (
            <button
              onClick={() => setFit((f) => !f)}
              className={`text-xs font-medium ${fit ? 'text-blue-500' : 'text-muted-foreground/70 hover:text-blue-500'}`}
              title={fit ? 'Auto-fit is on — chart fills the widget. Click for scrollable natural size.' : 'Scroll mode — click to auto-fit the widget.'}
            >
              {fit ? 'Fit' : 'Scroll'}
            </button>
          )}
          <button onClick={onFullscreen} className="text-muted-foreground/70 hover:text-blue-500" aria-label="Fullscreen widget">
            <Maximize2 className="h-4 w-4" />
          </button>
          <Link to={`/charts/${widget.chart_id}`} className="text-muted-foreground/70 hover:text-blue-500" aria-label="Open chart detail">
            <ExternalLink className="h-4 w-4" />
          </Link>
          <button onClick={onRemove} className="text-muted-foreground/70 hover:text-destructive" aria-label="Remove widget">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div ref={bodyRef} className={`min-h-0 flex-1 ${bodyOverflow}`}>
        <DashboardFilterProvider api={own.api}>
        {auto && !fills
          ? <div ref={contentRef}><WidgetBody widget={widget} view={view} fit={fit} naturalHeight /></div>
          : <div ref={tableRef} className="h-full"><WidgetBody widget={widget} height={bodySize.h} view={view} fit={fit} /></div>}
        </DashboardFilterProvider>
      </div>
      {note && <p ref={noteRef} className="truncate pt-1 text-xs text-muted-foreground" title={note}>{note}</p>}
    </div>
  );
}
