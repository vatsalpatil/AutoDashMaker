import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bot, Braces, FolderTree, GitMerge, Maximize2, Minimize2, Plus } from 'lucide-react';
import { BlendDialog } from '@/components/BlendDialog';
import { RelationshipsPanel } from '@/components/RelationshipsPanel';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { UnderlineTabs } from '@/components/common/ListControls';
import { Loading } from '@/components/common/Loading';
import { useFieldFilters, type FieldDef } from '@/components/common/useFieldFilters';
import { PageHeader } from '@/components/common/PageHeader';
import { UploadDropzone } from '@/components/common/UploadDropzone';
import { Button } from '@/components/ui/kit';
import { SourceExplorer } from '@/features/sources/explorer/SourceExplorer';
import { UploadDialog } from '@/features/sources/UploadDialog';
import { AiConnectDialog } from '@/features/sources/AiConnectDialog';
import { ImportTablesDialog } from '@/features/sources/ImportTablesDialog';
import { SourcePanel } from '@/features/sources/SourcePanel';
import { useSources } from '@/features/sources/useSources';
import { FULLSCREEN_OVERLAY, useFullscreen } from '@/hooks/useFullscreen';
import { useListView } from '@/hooks/useListView';
import type { Dataset, Source } from '@/lib/types';
import { api } from '@/lib/api';
import { DatasetMetaDialog } from '@/features/datasets/DatasetMetaDialog';

type Tab = 'explorer' | 'relationships';

const DATASET_FIELDS: FieldDef<Dataset>[] = [
  { id: 'name', label: 'Name', type: 'text', get: (d) => d.name },
  { id: 'kind', label: 'Kind', type: 'text', get: (d) => d.kind },
  { id: 'rows', label: 'Rows', type: 'number', get: (d) => d.row_count },
  { id: 'folder', label: 'Folder', type: 'text', get: (d) => d.folder ?? '' },
];

/** A folder explorer over connections and datasets, plus relationships. Thin: logic is in features/sources. */
export default function SourcesPage() {
  const s = useSources();
  const list = useListView();
  const filters = useFieldFilters(DATASET_FIELDS);
  const [tab, setTab] = useState<Tab>('explorer');
  const [dialog, setDialog] = useState<{ open: boolean; editing: Source | null }>({ open: false, editing: null });
  const [params, setParams] = useSearchParams();
  const addType = params.get('add');   // deep link from an AI assistant
  const [blendOpen, setBlendOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [importing, setImporting] = useState<{ source: Source; object?: string } | null>(null);
  const full = useFullscreen<HTMLDivElement>();
  const [pendingFile, setPendingFile] = useState<File | null>(null);   // dropped file waiting for its name + folder
  const [editing, setEditing] = useState<Dataset | null>(null);

  if (!s.sources || !s.datasets) return s.error ? <ErrorBanner message={s.error} /> : <Loading />;

  return (
    <div ref={full.ref} className={`flex flex-col gap-6 ${full.active ? 'h-screen overflow-auto bg-background p-6' : ''} ${full.pseudo ? FULLSCREEN_OVERLAY : ''}`}>
      <PageHeader
        title="Data Sources"
        description="Manage your datasets, upload local files, or connect external databases and APIs."
        actions={
          <>
            <Button variant="ghost" icon={full.active ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />} aria-label={full.active ? 'Exit full screen' : 'Full screen'} onClick={full.toggle} />
            <Link to="/sources/studio" className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-card px-3 text-sm font-medium hover:bg-accent"><Braces className="h-4 w-4 text-primary" /> API Studio</Link>
            {s.datasets.length >= 2 && <Button variant="secondary" label="Blend datasets" icon={<GitMerge className="h-4 w-4" />} onClick={() => setBlendOpen(true)} />}
            <Button variant="secondary" label="Set up with your AI" icon={<Bot className="h-4 w-4" />} onClick={() => setAiOpen(true)} />
            <Button variant="primary" label="Add data" icon={<Plus className="h-4 w-4" />} onClick={() => setDialog({ open: true, editing: null })} />
          </>
        }
      />
      <ErrorBanner message={s.error} />

      <SourcePanel open={dialog.open || Boolean(addType)} editing={dialog.editing} initialType={addType}
        onClose={() => { setDialog({ open: false, editing: null }); if (addType) setParams({}, { replace: true }); }} onSaved={s.reload} onFile={setPendingFile} />

      {!dialog.open && !addType && <UploadDropzone onFile={(f) => { if (!pendingFile && !s.uploading) setPendingFile(f); }} busy={s.uploading} title="Drag a CSV, Parquet, Excel, or JSON file here" busyTitle="Uploading and ingesting dataset…" />}

      <div className="border-b pb-3">
        <UnderlineTabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'explorer', label: 'Explorer', icon: <FolderTree className="h-4 w-4" />, count: s.datasets.length },
            { id: 'relationships', label: 'Relationships', icon: <GitMerge className="h-4 w-4" /> },
          ]}
        />
      </div>

      {tab === 'relationships' ? <RelationshipsPanel datasets={s.datasets} /> : (
        <SourceExplorer
          sources={s.sources}
          datasets={s.datasets}
          list={list}
          filter={filters.apply}
          filterBar={filters.bar}
          refreshing={s.refreshing}
          onRefresh={s.refreshDataset}
          onRemove={s.removeDataset}
          onEdit={setEditing}
          onEditSource={(src) => setDialog({ open: true, editing: src })}
          onRemoveSource={s.removeSource}
          onChanged={s.reload}
          onImport={(source, object) => setImporting({ source, object })}
        />
      )}

      <ImportTablesDialog source={importing?.source ?? null} preselect={importing?.object} onClose={() => setImporting(null)} onImported={s.reload} />
      <AiConnectDialog open={aiOpen} onClose={() => setAiOpen(false)} />
      <UploadDialog file={pendingFile} onClose={() => setPendingFile(null)} onUpload={s.upload} />
      <DatasetMetaDialog open={!!editing} title="Rename or move dataset" submitLabel="Save" withDescription
        hint="The new name works right away in Ask and SQL. Saved charts and dashboards keep working."
        initial={{ name: editing?.name ?? '', folder: editing?.folder ?? '', description: editing?.description ?? '' }}
        onClose={() => setEditing(null)}
        onSubmit={async (m) => { await api.patch(`/datasets/${editing!.id}`, m); s.reload(); }} />
      <BlendDialog isOpen={blendOpen} onClose={() => setBlendOpen(false)} datasets={s.datasets} />
    </div>
  );
}
