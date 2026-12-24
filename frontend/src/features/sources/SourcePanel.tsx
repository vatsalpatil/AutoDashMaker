import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Info, X } from 'lucide-react';
import { Button, Card, Collapsible, TextArea, TextInput } from '@/components/ui/kit';
import { SelectField as Select } from '@/components/common/SelectField';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { api } from '@/lib/api';
import type { Source } from '@/lib/types';
import { cn } from '@/lib/utils';
import { FileField } from './FileField';
import { SourceTypeCards } from './SourceTypeCards';
import { SOURCE_SCHEMAS, buildPayload, defaultValues, familyOf, schemaOf, valuesFromSource, type Field } from './sourceSchemas';
import { FamilySwitch } from './FamilySwitch';
import { FormRows } from './FormRows';
import { CATALOG } from './sourceCatalog';

type Values = Record<string, Record<string, string>>;

/** Add / edit a connection, inline on the Data Sources page. The form is rendered from SOURCE_SCHEMAS, one set of values per source type. */
export function SourcePanel({ open, editing, onClose, onSaved, onFile }: {
  open: boolean;
  editing: Source | null;
  onClose: () => void;
  onSaved: () => void;
  /** 'Upload a file' in the picker: hand the chosen file to the page's upload flow */
  onFile?: (file: File) => void;
}) {
  const [type, setType] = useState('postgres');
  const [values, setValues] = useState<Values>({});
  const [picked, setPicked] = useState(false);
  const [test, setTest] = useState<{ ok: boolean; text: string } | null>(null);
  const top = useRef<HTMLDivElement>(null);

  // fresh form (or the saved source's values) every time the dialog opens
  useEffect(() => {
    if (!open) return;
    const all: Values = {};
    for (const s of SOURCE_SCHEMAS) all[s.id] = editing?.type === s.id ? valuesFromSource(s, editing) : defaultValues(s);
    setValues(all);
    setType(editing?.type ?? 'postgres');
    setPicked(Boolean(editing));
    setTest(null);
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [open, editing]);

  const schema = schemaOf(type)!;
  const current = values[type] ?? {};
  const set = (key: string, v: string) => setValues((all) => ({ ...all, [type]: { ...all[type], [key]: v } }));
  const connectable = schema.fields.length > 0;
  const family = familyOf(type);
  /** Switch engine/style inside a family, carrying over what was already typed (name, host, user…). */
  const switchTo = (next: string) => {
    setValues((all) => {
      const carried = Object.fromEntries(Object.entries(all[type] ?? {}).filter(([k, v]) => v && k !== 'port' && k in (all[next] ?? {})));
      return { ...all, [next]: { ...all[next], ...carried } };
    });
    setType(next);
    setTest(null);
  };

  const [runTest, testState] = useAsyncAction(async () => {
    setTest(null);
    try {
      const r = await api.post<{ ok?: boolean; detail?: string }>('/sources/test', buildPayload(schema, current, editing));
      setTest({ ok: r.ok !== false, text: r.detail ?? (r.ok === false ? 'Connection failed' : 'Connection OK') });
    } catch (e) {
      setTest({ ok: false, text: (e as Error).message });
    }
  });
  const [save, saveState] = useAsyncAction(async () => {
    const payload = buildPayload(schema, current, editing);
    if (editing) await api.patch(`/sources/${editing.id}`, payload);
    else await api.post('/sources', payload);
    onSaved();
    onClose();
  });

  const renderField = (f: Field) => {
    const common = { label: f.label, value: current[f.key] ?? '' };
    if (f.kind === 'file') return <FileField key={f.key} label={f.label} value={common.value} accept={f.accept} onChange={(v) => set(f.key, v)} />;
    if (f.kind === 'select') {
      return (
        <Select key={f.key} {...common} onChange={(e) => set(f.key, e.target.value)}>
          {f.options?.map((o) => <option key={o} value={o}>{o || 'Server default'}</option>)}
        </Select>
      );
    }
    if (f.kind === 'textarea') return <TextArea key={f.key} {...common} rows={3} onChange={(v) => set(f.key, v)} />;
    return (
      <TextInput key={f.key} {...common} type={f.kind === 'password' ? 'password' : 'text'}
        placeholder={f.kind === 'password' && editing ? '••••••' : f.placeholder} onChange={(v) => set(f.key, v)} />
    );
  };

  if (!open) return null;
  const icon = picked ? CATALOG.find((c) => c.id === type || family?.members.some((m) => m.id === c.id))?.icon : null;
  const heading = editing ? `Edit ${editing.name}` : picked ? `Connect ${family ? `a ${family.title}` : schema.label}` : 'Add data';
  return (
    <Card padding={0}>
      <div ref={top} className={cn('flex flex-col gap-3 p-4', picked && 'mx-auto w-full max-w-3xl')}>
        <div className="flex items-center gap-2.5">
          {picked && !editing && (
            <button type="button" aria-label="Choose a different source type" title="Back to all sources" onClick={() => setPicked(false)} className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"><ArrowLeft className="size-4" /></button>
          )}
          {icon && <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary [&>svg]:size-4">{icon}</span>}
          <h2 className="flex-1 text-base font-semibold">{heading}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"><X className="size-4" /></button>
        </div>

        {!picked ? <SourceTypeCards onPick={(id) => { setType(id); setPicked(true); }} onFile={onFile && ((f) => { onClose(); onFile(f); })} /> : <>
        {family && <FamilySwitch family={family} value={type} onChange={switchTo} disabled={Boolean(editing)} />}
        {schema.note && <p className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary">{schema.note}</p>}
        {connectable && <FormRows>{schema.fields.filter((f) => !f.advanced).map(renderField)}</FormRows>}
        {schema.fields.some((f) => f.advanced) && (
          <Collapsible key={`${type}-${editing?.id ?? 'new'}`} trigger="Advanced (SSL, paging and other options)" defaultOpen={Boolean(editing?.config?.ssl_mode || editing?.config?.ssl_ca)}>
            <FormRows>{schema.fields.filter((f) => f.advanced).map(renderField)}</FormRows>
          </Collapsible>
        )}
        {(schema.hint || (editing && schema.fields.some((f) => f.kind === 'password'))) && (
          <p className="flex gap-2 text-xs text-muted-foreground">
            <Info className="mt-px size-3.5 shrink-0" />
            <span>{schema.hint} {editing && schema.fields.some((f) => f.kind === 'password') && 'Leave password blank to keep the stored one.'}</span>
          </p>
        )}

        {(test || saveState.error || testState.error) && (
          <p className={cn('rounded-md px-3 py-1.5 text-xs', test?.ok ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive')}>
            {test?.text ?? saveState.error ?? testState.error}
          </p>
        )}

        <div className="flex items-center gap-2 border-t pt-3">
          {connectable && <Button variant="secondary" label={testState.busy ? 'Testing…' : 'Test connection'} onClick={() => runTest()} isDisabled={testState.busy} />}
          <span className="flex-1" />
          <Button variant="ghost" label="Cancel" onClick={onClose} />
          {connectable && <Button variant="primary" label={editing ? 'Save changes' : 'Create'} onClick={() => save()} isDisabled={saveState.busy} />}
        </div>
        </>}
      </div>
    </Card>
  );
}
