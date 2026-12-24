import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { Button, Card, Collapsible, TextArea, TextInput } from '@/components/ui/kit';
import { SelectField as Select } from '@/components/common/SelectField';
import { useAsyncAction } from '@/hooks/useAsyncAction';
import { api } from '@/lib/api';
import type { Source } from '@/lib/types';
import { cn } from '@/lib/utils';
import { FileField } from './FileField';
import { SourceHelp } from './SourceHelp';
import { SourceSplit } from './SourceSplit';
import { SourceGallery } from './SourceGallery';
import { SourcePicker } from './SourcePicker';
import { SOURCE_SCHEMAS, buildPayload, defaultValues, familyOf, schemaOf, valuesFromSource, type Field } from './sourceSchemas';
import { FamilySwitch } from './FamilySwitch';
import { FormRows } from './FormRows';
import { CATALOG } from './sourceCatalog';

type Values = Record<string, Record<string, string>>;
const ACCEPT = '.csv,.tsv,.txt,.xlsx,.xls,.xlsb,.ods,.parquet,.json,.jsonl';

/** Adding: the source list beside the form. Editing one connection: the form alone. */
function Layout({ split, picked, list, children }: { split: boolean; picked: boolean; list: React.ReactNode; children: React.ReactNode }) {
  return split ? <SourceSplit list={list} picked={picked}>{children}</SourceSplit> : <div className="@container">{children}</div>;
}

/** Add / edit a connection, inline on the Data Sources page. The form is rendered from SOURCE_SCHEMAS, one set of values per source type. */
export function SourcePanel({ open, editing, initialType, onClose, onSaved, onFile }: {
  open: boolean;
  editing: Source | null;
  /** open straight on this source's form (link from an AI assistant: /sources?add=stripe) */
  initialType?: string | null;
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
  const fileInput = useRef<HTMLInputElement>(null);

  // fresh form (or the saved source's values) every time the dialog opens
  useEffect(() => {
    if (!open) return;
    const all: Values = {};
    for (const s of SOURCE_SCHEMAS) all[s.id] = editing?.type === s.id ? valuesFromSource(s, editing) : defaultValues(s);
    setValues(all);
    const start = editing?.type ?? (initialType && schemaOf(initialType) ? initialType : null);
    setType(start ?? 'postgres');
    setPicked(Boolean(start));
    setTest(null);
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [open, editing, initialType]);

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
  /** "Upload a file" opens the file chooser straight away; every other source opens its form. */
  const pick = (id: string) => {
    if (id === 'file' && onFile) return fileInput.current?.click();
    setType(id); setPicked(true); setTest(null);
  };
  const chosen = picked ? CATALOG.find((c) => c.id === type || family?.members.some((m) => m.id === c.id))?.id ?? null : null;
  const icon = picked ? CATALOG.find((c) => c.id === type || family?.members.some((m) => m.id === c.id))?.icon : null;
  const heading = `${editing ? 'Connection' : 'Connect'} ${family ? `a ${family.title}` : schema.label}`;
  return (
    <Card padding={0}>
      <div ref={top} className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-2.5">
          <h2 className="flex-1 text-base font-semibold">{editing ? `Edit ${editing.name}` : 'Add data'}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"><X className="size-4" /></button>
        </div>

        <Layout split={!editing} picked={picked} list={
          <SourcePicker selected={chosen} onPick={pick} />
        }>
        {!picked ? (
          <SourceGallery onPick={pick} />
        ) : <div className="grid items-start gap-4 @3xl:grid-cols-[minmax(0,1fr)_18rem] @6xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-3">
        <div className="flex items-center gap-2.5">
          {!editing && (
            <button type="button" aria-label="Back to all sources" onClick={() => setPicked(false)} className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground lg:hidden"><ArrowLeft className="size-4" /></button>
          )}
          {icon && <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary [&>svg]:size-4">{icon}</span>}
          <h3 className="text-sm font-semibold">{heading}</h3>
        </div>
        {family && <FamilySwitch family={family} value={type} onChange={switchTo} disabled={Boolean(editing)} />}
        {schema.note && <p className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary">{schema.note}</p>}
        {connectable && <FormRows>{schema.fields.filter((f) => !f.advanced).map(renderField)}</FormRows>}
        {schema.fields.some((f) => f.advanced) && (
          <Collapsible key={`${type}-${editing?.id ?? 'new'}`} trigger="Advanced (SSL, paging and other options)" defaultOpen={Boolean(editing?.config?.ssl_mode || editing?.config?.ssl_ca)}>
            <FormRows>{schema.fields.filter((f) => f.advanced).map(renderField)}</FormRows>
          </Collapsible>
        )}
        {editing && schema.fields.some((f) => f.kind === 'password') && <p className="text-xs text-muted-foreground">Leave password blank to keep the stored one.</p>}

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
        </div>
        <SourceHelp entry={CATALOG.find((c) => c.id === chosen)} type={type} label={schema.label} hint={schema.hint} askAi={!editing && connectable} />
        </div>}
        </Layout>
        <input ref={fileInput} type="file" accept={ACCEPT} className="hidden" aria-hidden tabIndex={-1}
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { onClose(); onFile?.(f); } }} />
      </div>
    </Card>
  );
}
