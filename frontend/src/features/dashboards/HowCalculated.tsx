import { Info } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { QueryResult } from '@/lib/types';
import { ChartFactsInfo } from './ChartFactsInfo';

/** Where a widget's numbers come from: whether the query is verified, the exact query and how many rows it returned. */
export function HowCalculated({ data, chartId }: { data: QueryResult; chartId?: string | null }) {
  return (
    <Popover>
      <PopoverTrigger className="text-muted-foreground/70 hover:text-blue-500" aria-label="How is this calculated" title="How is this calculated">
        <Info className="h-4 w-4" />
      </PopoverTrigger>
      <PopoverContent className="w-96 max-w-[90vw] space-y-2 text-xs" align="end">
        <p className="font-semibold">How this is calculated</p>
        {chartId && <ChartFactsInfo chartId={chartId} />}
        <p><span className="text-muted-foreground">Rows returned: </span>{data.row_count.toLocaleString()} (before dashboard filters)</p>
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-2 font-mono">{data.sql}</pre>
      </PopoverContent>
    </Popover>
  );
}
