import { useEffect, useState } from 'react';
import { DatasetMetaDialog, type DatasetMeta } from '@/features/datasets/DatasetMetaDialog';
import { api } from '@/lib/api';
import { SheetPicker } from './SheetPicker';

const WORKBOOK = /\.(xlsx|xls|xlsb|ods)$/i;

/** Name + folder for a file being added; a workbook with several sheets also asks which ones to add. */
export function UploadDialog({ file, onClose, onUpload }: {
  file: File | null;
  onClose: () => void;
  onUpload: (file: File, meta: DatasetMeta, sheets?: string[]) => Promise<unknown>;
}) {
  const [sheets, setSheets] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    setSheets([]); setPicked([]); setProblem(null); setReading(false);
    if (!file || !WORKBOOK.test(file.name)) return;
    let stale = false;
    setReading(true);
    api.upload<{ sheets: string[] }>('/sources/inspect', file)
      .then((r) => { if (!stale) { setSheets(r.sheets); setPicked(r.sheets); } })
      .catch((e: Error) => { if (!stale) setProblem(e.message); })
      .finally(() => { if (!stale) setReading(false); });
    return () => { stale = true; };
  }, [file]);

  return (
    <DatasetMetaDialog open={!!file} title="Add dataset" submitLabel="Upload"
      hint={file ? `${file.name} · name it the way you talk about it, and file it in a folder if you like.` : undefined}
      initial={{ name: file?.name.replace(/\.[^.]+$/, '') ?? '', folder: '' }}
      onClose={onClose}
      onSubmit={async (meta) => {
        if (reading) throw new Error('Still reading the sheets, try again in a moment.');
        if (sheets.length > 1 && picked.length === 0) throw new Error('Pick at least one sheet.');
        await onUpload(file!, meta, sheets.length > 1 ? picked : undefined);
      }}>
      {reading && <p className="text-xs text-muted-foreground">Reading sheets…</p>}
      {problem && <p className="text-xs text-destructive">{problem}</p>}
      {sheets.length > 1 && <SheetPicker sheets={sheets} picked={picked} onChange={setPicked} />}
    </DatasetMetaDialog>
  );
}
