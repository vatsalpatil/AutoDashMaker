import { Download } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { EXPORT_FORMATS, exportRows } from '@/lib/exportRows';

/** One Download button with a format list, used by tables and dashboard widgets alike. */
export function DownloadMenu({ columns, rows, name, label, disabled, className }: {
  columns: () => string[];
  rows: () => Record<string, unknown>[];   // read on click, so filters and sort applied since render are honoured
  name?: string;
  label?: string;      // omit for an icon-only trigger
  disabled?: boolean;
  className?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={className} disabled={disabled} aria-label="Download" title="Download">
        <Download className="size-4" />{label}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {EXPORT_FORMATS.map(([format, text]) => (
          <DropdownMenuItem key={format} onClick={() => exportRows(format, columns(), rows(), name)}>{text}</DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
