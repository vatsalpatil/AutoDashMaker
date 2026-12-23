import { useState } from 'react';
import { ListTree } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DriversView } from './DriversView';

/** "What drove this" on a KPI widget: a dialog with the change split into its drivers. Needs no AI. */
export function DriversButton({ chartId, name }: { chartId: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="text-muted-foreground/70 hover:text-blue-500" aria-label="What drove this" title="What drove this">
        <ListTree className="h-4 w-4" />
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogTitle className="pr-8">What drove this: {name}</DialogTitle>
        <DialogDescription>From the chart's saved query. Dashboard filters are not applied.</DialogDescription>
        {open && <DriversView chartId={chartId} />}
      </DialogContent>
    </Dialog>
  );
}
