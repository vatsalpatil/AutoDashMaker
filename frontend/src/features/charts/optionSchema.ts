import type { ChartType } from '@/lib/types';
import { PALETTES } from './palettes';
import { kindOf } from './chartKinds';
import type { Opts } from './format';
import { BAR_STYLES } from './render/Bar3D';
import { FILL_STYLES } from './render/fills';

export * from './optionBuilders';
import { CART, PREPARED, STD, VISUAL, col, colf, numf, sel, sld, sw, txt, type Field, type Section, type Tab } from './optionBuilders';
import { ELEMENT_SECTIONS, LIST_SECTIONS } from './optionSections';

const NUMBER_FORMATS: [string, string][] = [['auto', 'Auto'], ['compact', 'Compact (1.2K)'], ['decimal', 'Decimal (1,234.5)'], ['currency', 'Currency'], ['indian', 'Indian (₹ L / Cr)'], ['ratio', 'Ratio (3.2 : 1)'], ['percent', 'Percent']];

export const TABS: Tab[] = [
  {
    id: 'style', label: 'Style', sections: [
      { id: 'look', label: 'Look', fields: [
        sel('palette', 'Colour palette', PALETTES.map((p) => [p.id, p.label]), { for: [...STD, 'scatter', 'histogram', 'part', 'radar', 'sunburst', 'sankey'] }),
        col('seriesColor', 'Override first series colour', { for: [...STD, 'scatter', 'histogram', 'radar'] }),
        sel('background', 'Panel background', [['none', 'None'], ['card', 'Card'], ['muted', 'Muted'], ['gradient', 'Accent gradient']]),
        sw('showLegend', 'Legend', { for: [...STD, 'scatter', 'pie', 'radar'] }),
        sel('legendPosition', 'Legend position', [['bottom', 'Bottom'], ['top', 'Top']], { for: [...STD, 'scatter', 'pie', 'radar'], when: (o) => o.showLegend !== false }),
        sw('showTooltip', 'Tooltip on hover', { for: VISUAL }),
        sel('tooltipIndicator', 'Tooltip marker', [['dot', 'Dot'], ['line', 'Line'], ['dashed', 'Dashed line']], { for: VISUAL, when: (o) => o.showTooltip !== false }),
        sw('tooltipCursor', 'Hover guide line / highlight', { for: ['bar', 'line', 'area', 'composed', 'scatter'], when: (o) => o.showTooltip !== false }),
        sw('animate', 'Animation', { for: VISUAL }),
        sw('glow', 'Glow effect', { for: ['line', 'area', 'composed', 'radar'] }),
        sw('rangeSelect', 'Range selector (last 7 / 30 / 90 points)', { for: ['bar', 'line', 'area', 'composed'] }),
        sw('trendBadge', 'Trend badge (change vs previous point)', { for: ['bar', 'line', 'area', 'composed'] }),
      ] },
      { id: 'fill', label: 'Fill', fields: [
        sel('fillStyle', 'Fill style', FILL_STYLES, { for: ['bar', 'area', 'composed', 'pie', 'radar'] }),
      ] },
      { id: 'bars', label: 'Bars', fields: [
        sw('horizontal', 'Horizontal bars', { for: ['bar'] }),
        sw('stacked', 'Stacked', { for: ['bar', 'area'] }),
        sw('barBackground', 'Track behind bars', { for: ['bar'] }),
        sel('barStyle', 'Bar style (3D)', BAR_STYLES, { for: ['bar', 'composed'], when: (o) => o.horizontal !== true && o.stacked !== true }),
        sw('percentStack', '100% stacked', { for: ['bar', 'area'], when: (o) => o.stacked === true }),
        sld('barRadius', 'Corner radius', 0, 16, 1, { for: ['bar', 'composed'] }),
        sld('barSize', 'Bar thickness (0 = auto)', 0, 80, 2, { for: ['bar', 'composed'] }),
      ] },
      { id: 'lines', label: 'Lines & areas', fields: [
        sel('curve', 'Line style', [['monotone', 'Smooth'], ['natural', 'Natural'], ['basis', 'Rounded (basis)'], ['bump', 'Bump'], ['linear', 'Straight'], ['step', 'Stepped'], ['stepBefore', 'Step before'], ['stepAfter', 'Step after']], { for: ['line', 'area', 'composed'] }),
        sld('lineWidth', 'Line width', 1, 6, 0.5, { for: ['line', 'area', 'composed', 'radar'] }),
        sw('dots', 'Show points', { for: ['line', 'area', 'composed', 'radar'] }),
        numf('forecastPoints', 'Forecast: last N points / N to add (0 = off)', { for: ['line', 'area', 'composed'], placeholder: '0' }),
        sel('forecastMode', 'Forecast mode', [['tail', 'Mark the last points as forecast'], ['project', 'Project the trend forward']], { for: ['line', 'area', 'composed'], when: (o) => Number(o.forecastPoints) > 0 }),
        sw('forecastShade', 'Shade the forecast zone', { for: ['line', 'area', 'composed'], when: (o) => Number(o.forecastPoints) > 0 }),
        sel('dotStyle', 'Point style', [['solid', 'Solid'], ['ring', 'Ring']], { for: ['line', 'area', 'composed'], when: (o) => o.dots === true }),
        sld('fillOpacity', 'Fill opacity', 0.05, 1, 0.05, { for: ['area', 'radar'] }),
      ] },
      { id: 'radar', label: 'Radar', fields: [
        sel('radarGrid', 'Grid shape', [['polygon', 'Polygon'], ['circle', 'Circle'], ['none', 'None']], { for: ['radar'] }),
      ] },
      { id: 'scatter', label: 'Points', fields: [
        sld('dotSize', 'Point size', 3, 30, 1, { for: ['scatter'] }),
        sld('dotOpacity', 'Point opacity', 0.1, 1, 0.05, { for: ['scatter'] }),
      ] },
      { id: 'waterfall', label: 'Waterfall', fields: [
        col('increaseColor', 'Increase colour', { for: ['waterfall'] }),
        col('decreaseColor', 'Decrease colour', { for: ['waterfall'] }),
        col('totalColor', 'Total colour', { for: ['waterfall'] }),
        sw('showTotal', 'Show total bar', { for: ['waterfall'] }),
        sld('barRadius', 'Corner radius', 0, 16, 1, { for: ['waterfall', 'histogram'] }),
      ] },
      { id: 'histogram', label: 'Histogram', fields: [
        numf('binCount', 'Number of buckets (blank = automatic)', { for: ['histogram'], placeholder: 'auto' }),
      ] },
      { id: 'boxplot', label: 'Box plot', fields: [
        sel('whisker', 'Whiskers', [['iqr', '1.5 × interquartile range'], ['minmax', 'Min / max']], { for: ['boxplot'] }),
        sel('boxPoints', 'Show points', [['outliers', 'Outliers only'], ['none', 'None'], ['all', 'All points']], { for: ['boxplot'] }),
        sw('showMean', 'Mean marker (◇)', { for: ['boxplot'] }),
        sel('boxLabels', 'Value labels', [['median', 'Median only'], ['all', 'Min, Q1, median, Q3, max'], ['none', 'None']], { for: ['boxplot'] }),
      ] },
      ...ELEMENT_SECTIONS,
      { id: 'pie', label: 'Pie / donut', fields: [
        sld('minSlicePercent', 'Fold slices under this % into "Other"', 0, 20, 1, { for: ['pie'] }),
        sw('donut', 'Donut', { for: ['pie'] }),
        sld('innerRadius', 'Hole size %', 20, 85, 5, { for: ['pie'], when: (o) => o.donut === true }),
        sld('padAngle', 'Slice gap', 0, 10, 1, { for: ['pie'] }),
        sld('startAngle', 'Start angle', 0, 360, 15, { for: ['pie'] }),
        sw('semi', 'Half circle (gauge)', { for: ['pie'] }),
        sld('cornerRadius', 'Slice corner radius', 0, 20, 1, { for: ['pie'] }),
        sel('centerLabel', 'Centre label', [['none', 'None'], ['total', 'Total'], ['custom', 'Custom text']], { for: ['pie'], when: (o) => o.donut === true }),
        txt('centerText', 'Centre text', { for: ['pie'], when: (o) => o.donut === true && o.centerLabel === 'custom' }),
        sw('funnelPyramid', 'Reverse (pyramid)', { for: ['funnel'] }),
      ] },
      { id: 'kpi', label: 'KPI card', fields: [
        sld('valueFontSize', 'Value size', 20, 120, 2, { for: ['kpi'] }),
        col('valueColor', 'Value colour', { for: ['kpi'] }),
        sw('showLabel', 'Show label', { for: ['kpi'] }),
        txt('valueRules', 'Colour rules: <50:#dc2626; >=50:#16a34a', { for: ['kpi'], placeholder: '<50:#dc2626; >=80:#16a34a' }),
        sel('kpiAlign', 'Alignment', [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']], { for: ['kpi'] }),
        sw('showDelta', 'Change vs previous row', { for: ['kpi'] }),
        sw('showPrevious', 'Show previous value', { for: ['kpi'] }),
        colf('previousColumn', 'Previous value column (same row)', { for: ['kpi'], when: (o) => o.showPrevious === true || o.showDelta === true }),
        txt('previousLabel', 'Previous period name', { for: ['kpi'], placeholder: 'previous (e.g. day before)', when: (o) => o.showPrevious === true || o.showDelta === true }),
        sel('deltaGood', 'Increase is…', [['up', 'Good'], ['down', 'Bad']], { for: ['kpi'], when: (o) => o.showDelta === true }),
        sw('showSparkline', 'Sparkline', { for: ['kpi'] }),
        sel('percentOf', 'Show a percentage', [['none', 'No'], ['column', 'Of another column in the result'], ['fixed', 'Of a fixed target']], { for: ['kpi'] }),
        txt('percentColumn', 'Column to divide by', { for: ['kpi'], when: (o) => o.percentOf === 'column', placeholder: 'blank = first other number column' }),
        numf('percentBase', 'Target value', { for: ['kpi'], when: (o) => o.percentOf === 'fixed', placeholder: 'e.g. 1000000' }),
        txt('percentLabel', 'Percentage label', { for: ['kpi'], when: (o) => o.percentOf === 'column' || o.percentOf === 'fixed', placeholder: 'of target' }),
        sld('percentDecimals', 'Percentage decimals', 0, 3, 1, { for: ['kpi'], when: (o) => o.percentOf === 'column' || o.percentOf === 'fixed' }),
        sw('percentMain', 'Show the percentage as the main number', { for: ['kpi'], when: (o) => o.percentOf === 'column' || o.percentOf === 'fixed' }),
      ] },
      ...LIST_SECTIONS,
      { id: 'table', label: 'Table', fields: [
        sel('tableFontSize', 'Text size', [['xs', 'Small'], ['sm', 'Medium'], ['md', 'Large']], { for: ['table', 'pivot', 'timebreak'] }),
        sel('tableDensity', 'Density', [['compact', 'Compact'], ['comfortable', 'Comfortable']], { for: ['table', 'pivot', 'timebreak'] }),
        sw('tableStriped', 'Striped rows', { for: ['table', 'pivot'] }),
        sw('tableSmart', 'Smart cell styling (badges, ▲▼ change, differences)', { for: ['table'] }),
        txt('tableColumnColors', 'Column colours (column=heat or blue, green, amber, red, purple)', { for: ['table'], placeholder: 'e.g. revenue=heat; margin=green' }),
        colf('tableRowColorBy', 'Colour rows by', { for: ['table'] }),
        sel('tableChangeOn', 'Positive / negative colour', [['auto', 'Automatic'], ['text', 'On the number'], ['cell', 'On the cell'], ['both', 'Both'], ['none', 'No colour']], { for: ['table', 'pivot'] }),
        sel('tableArrow', 'Change arrow', [['triangle', '▲ ▼ Triangles'], ['line', '↑ ↓ Arrows'], ['diagonal', '↗ ↘ Trend'], ['sign', '+ − Sign only'], ['none', 'None']], { for: ['table', 'pivot'] }),
        txt('tableGroupBy', 'Group rows by (column names, comma separated)', { for: ['table'], placeholder: 'e.g. region, category' }),
        sel('pivotAgg', 'Aggregate values by', [['sum', 'Sum'], ['avg', 'Average'], ['count', 'Count'], ['min', 'Min'], ['max', 'Max']], { for: ['pivot', 'timebreak'] }),
        sw('pivotRowTotals', 'Row totals', { for: ['pivot'] }),
        sw('pivotColTotals', 'Column totals', { for: ['pivot'] }),
        sw('pivotHeatmap', 'Heatmap shading', { for: ['pivot', 'timebreak'] }),
        sw('pivotBands', 'Colour related columns (same first word)', { for: ['pivot'] }),
        colf('growthColumn', 'Colour by growth vs column', { for: ['treemap'] }),
        colf('tbSplit', 'Split columns by', { for: ['timebreak'] }),
        sel('tbOpen', 'Start with', [['year', 'Years'], ['month', 'Months of every year']], { for: ['timebreak'] }),
        sel('tbPageSize', 'Rows per page', [['20', '20'], ['50', '50'], ['100', '100'], ['200', '200']], { for: ['timebreak'] }),
      ] },
    ],
  },
  {
    id: 'axes', label: 'Axes', sections: [
      { id: 'axes', label: 'Axes & grid', fields: [
        sw('showXAxis', 'X axis', { for: [...STD, 'histogram', 'waterfall'] }),
        sw('showYAxis', 'Y axis', { for: [...STD, 'histogram', 'waterfall'] }),
        sel('grid', 'Grid lines', [['horizontal', 'Horizontal'], ['vertical', 'Vertical'], ['both', 'Both'], ['none', 'None']], { for: CART }),
        sel('axisFontSize', 'Axis text size', [['xs', 'Small'], ['sm', 'Medium'], ['md', 'Large']], { for: [...STD, 'scatter', 'histogram', 'waterfall'] }),
        sld('xTickAngle', 'X label angle', -90, 90, 15, { for: STD }),
        txt('xLabel', 'X axis title', { for: STD }),
        txt('yLabel', 'Y axis title', { for: STD }),
      ] },
      { id: 'scale', label: 'Scale', fields: [
        numf('yMin', 'Y minimum', { for: [...STD, 'waterfall', 'boxplot'], placeholder: 'auto' }),
        numf('yMax', 'Y maximum', { for: [...STD, 'waterfall', 'boxplot'], placeholder: 'auto' }),
        sel('yScale', 'Y scale', [['linear', 'Linear'], ['sqrt', 'Square root'], ['log', 'Logarithmic']], { for: [...STD, 'waterfall'] }),
        sw('unpinZero', 'Do not force the axis to start at zero', { for: STD }),
        numf('tickCount', 'Number of Y ticks (blank = auto)', { for: [...STD, 'waterfall', 'boxplot'], placeholder: 'auto' }),
        sw('dualAxis', '2nd measure on right axis', { for: ['line', 'bar', 'area', 'composed'] }),
      ] },
      { id: 'ref', label: 'Reference line', fields: [
        numf('refValue', 'Value', { for: [...STD, 'waterfall', 'boxplot'], placeholder: 'none' }),
        txt('refLabel', 'Label', { for: [...STD, 'waterfall', 'boxplot'], when: (o) => o.refValue !== undefined && o.refValue !== '' }),
      ] },
    ],
  },
  {
    id: 'labels', label: 'Labels', sections: [
      { id: 'text', label: 'Heading', fields: [
        txt('chartTitle', 'Chart title'),
        txt('chartSubtitle', 'Subtitle'),
        sel('titleSize', 'Title size', [['sm', 'Small'], ['md', 'Medium'], ['lg', 'Large'], ['xl', 'Extra large']], { when: (o) => !!o.chartTitle }),
        sel('titleAlign', 'Title alignment', [['left', 'Left'], ['center', 'Centre']], { when: (o) => !!o.chartTitle }),
        col('titleColor', 'Title colour', { when: (o) => !!o.chartTitle }),
      ] },
      { id: 'data-labels', label: 'Data labels', fields: [
        sel('dataLabels', 'Show values on chart', [['none', 'None'], ['some', 'Some (when not crowded)'], ['all', 'All']], { for: STD }),
        sw('showDataLabels', 'Show values on chart', { for: ['funnel', 'waterfall', 'sankey', 'sunburst'] }),
        sel('pieLabels', 'Slice labels', [['name', 'Name'], ['value', 'Value'], ['percent', 'Percent'], ['none', 'None']], { for: ['pie', 'sunburst'] }),
      ] },
      { id: 'format', label: 'Number format', fields: [
        sel('numberFormat', 'Format', NUMBER_FORMATS),
        numf('decimals', 'Decimals', { placeholder: 'auto' }),
        txt('currency', 'Currency code', { when: (o) => o.numberFormat === 'currency', placeholder: 'USD' }),
        txt('prefix', 'Prefix'),
        txt('suffix', 'Suffix'),
      ] },
    ],
  },
  {
    id: 'data', label: 'Data', sections: [
      { id: 'transform', label: 'Prepare data', fields: [
        sel('agg', 'Aggregate by X', [['none', 'None (raw rows)'], ['sum', 'Sum'], ['avg', 'Average'], ['count', 'Count'], ['min', 'Min'], ['max', 'Max']], { for: PREPARED }),
        sel('sortBy', 'Sort by', [['none', 'Query order'], ['x', 'X / category'], ['value', 'Value']], { for: PREPARED }),
        sel('sortDir', 'Direction', [['desc', 'High → low'], ['asc', 'Low → high']], { for: PREPARED, when: (o) => o.sortBy === 'x' || o.sortBy === 'value' }),
        numf('limit', 'Top N (0 = all)', { for: [...PREPARED, 'ranked'], placeholder: '0' }),
        sel('missing', 'Replace missing values with', [['zero', 'Zero'], ['gap', 'Nothing (a gap in the line)'], ['interpolate', 'A straight line across']], { for: ['line', 'area', 'composed', 'bar'] }),
        sw('cumulative', 'Running total', { for: ['line', 'area', 'bar'] }),
        sw('trendline', 'Trend line', { for: ['line', 'area', 'bar', 'scatter'] }),
      ] },
    ],
  },
];

/** Defaults the renderers assume when an option is unset (also what the panel shows). */
export const DEFAULTS: Opts = {
  palette: 'theme', background: 'none', showLegend: true, legendPosition: 'bottom', showTooltip: true, animate: true,
  barStyle: 'flat', forecastMode: 'tail', forecastShade: true, tooltipIndicator: 'dot', tooltipCursor: true, glow: false, rangeSelect: false, trendBadge: false, dotStyle: 'solid', centerLabel: 'none', radarGrid: 'polygon',
  curve: 'monotone', lineWidth: 2, dots: false, fillOpacity: 0.3, gradient: true, barRadius: 4, dotSize: 8, dotOpacity: 0.8,
  innerRadius: 55, valueFontSize: 48, percentOf: 'none', percentDecimals: 1, showLabel: true, kpiAlign: 'center', deltaGood: 'up',
  tableFontSize: 'sm', tableDensity: 'compact', tableSmart: true, tableChangeOn: 'auto', tableArrow: 'triangle', pivotAgg: 'sum', pivotRowTotals: true, pivotColTotals: true, pivotHeatmap: false, pivotBands: true,
  showXAxis: true, showYAxis: true, grid: 'horizontal', axisFontSize: 'sm', xTickAngle: 0, numberFormat: 'auto',
  agg: 'none', sortBy: 'none', sortDir: 'desc', limit: 0, pieLabels: 'name', showDataLabels: false,
  // ranked / groups / reconcile parts are on unless turned off
  rankOrder: 'desc', showRank: true, showBar: true, showKey: true, showGrowth: true, growthDecimals: 0, groupLayout: 'auto', groupMaxItems: 0,
  showSummary: true, showHints: true, showValues: true, showVerdict: true, showTiles: true, reconStart: 'auto',
  ruleFill: 'text', dataBars: false, wrapText: false, showTotalsRow: true, titleSize: 'sm', titleAlign: 'left',
  gaugeThickness: 22, gaugeValueSize: 24, showMinMax: true, showRangeLabel: true, progressHeight: 20, progressValueSize: 30, showGoal: true, showStatus: true,
  tileLabelSize: 12, showTileGrowth: true, showTotal: true, showMean: true, tileGap: 2, tileRadius: 4,
  nodeWidth: 10, linkOpacity: 0.3, showNodeLabels: true, labelSize: 11, sbHole: 12, sbInner: 45, sbOuter: 78, sbOuterOpacity: 0.65,
};

const matches = (f: Field, type: ChartType) => !f.for || f.for.includes(type) || f.for.includes(kindOf(type).family);

/** Sections of a tab that have at least one field for this chart type, with only the applicable fields. */
export function sectionsFor(tab: Tab, type: ChartType): Section[] {
  return tab.sections
    .map((s) => ({ ...s, fields: s.fields.filter((f) => matches(f, type)) }))
    .filter((s) => s.fields.length > 0);
}

/** Older charts stored a few options under different names/types; read them as the current ones. */
export function normalizeOptions(raw: Opts | undefined): Opts {
  const o: Opts = { ...(raw ?? {}) };
  if (o.curve === undefined && o.curved === false) o.curve = 'linear';
  if (o.grid === undefined && o.showGrid === false) o.grid = 'none';
  if (typeof o.pieLabels === 'boolean') o.pieLabels = o.pieLabels ? 'name' : 'none';
  if (o.palette === 'default') o.palette = 'theme';
  if (o.fillStyle === undefined && o.gradient === false) o.fillStyle = 'solid';   // the old "Gradient fill" switch
  return o;
}

/** Options with defaults filled in, for rendering. */
export const resolveOptions = (raw: Opts | undefined): Opts => ({ ...DEFAULTS, ...normalizeOptions(raw) });
