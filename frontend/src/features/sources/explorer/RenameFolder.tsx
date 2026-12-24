import { useState } from 'react';
import { FolderPen } from 'lucide-react';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { Button, Dialog, TextInput } from '@/components/ui/kit';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { api } from '@/lib/api';

/** Rename or move a whole folder; '/' nests it under another one, empty puts its contents at the top. */
export function RenameFolder({ path, onDone }: { path: string; onDone: (newPath: string) => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(path);
  const [save, { busy, error }] = useAsyncAction(async () => {
    await api.post('/datasets/folders/rename', { folder: path, new_name: value.trim() });
    setOpen(false);
    onDone(value.split('/').map((p) => p.trim()).filter(Boolean).join('/'));
  });
  return (
    <>
      <Button variant="ghost" label="Rename or move folder" icon={<FolderPen className="size-4" />} onClick={() => { setValue(path); setOpen(true); }} />
      <Dialog isOpen={open} onOpenChange={(o) => !busy && setOpen(o)}>
        <form className="flex w-[26rem] max-w-full flex-col gap-4 p-6" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <h2 className="text-lg font-semibold">Rename or move “{path}”</h2>
          <ErrorBanner message={error} />
          <TextInput label="Folder path" value={value} onChange={setValue} isDisabled={busy} autoFocus placeholder="e.g. Project/Sales" />
          <p className="text-xs text-muted-foreground">Use / to nest it inside another folder. Leave empty to move everything to the top. Charts and dashboards keep working.</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" label="Cancel" onClick={() => setOpen(false)} isDisabled={busy} />
            <Button type="submit" variant="primary" label={busy ? 'Saving…' : 'Save'} isDisabled={busy} />
          </div>
        </form>
      </Dialog>
    </>
  );
}
