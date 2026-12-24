import type { Source } from '@/lib/types';
import { APP_SCHEMAS } from './appSchemas';

/**
 * Declarative description of every connection type. The add/edit dialog renders a form from this, so a new
 * source type is one entry here (fields + how they map to the API config), not a new form component.
 */

export type BadgeKind = 'neutral' | 'blue' | 'green' | 'success' | 'purple' | 'warning';

export interface Field {
  key: string;
  label: string;
  kind?: 'text' | 'password' | 'select' | 'textarea' | 'file';
  /** file fields: accepted extensions for the picker */
  accept?: string;
  /** shown in the collapsible "SSL / TLS" section instead of the main form */
  advanced?: boolean;
  placeholder?: string;
  options?: string[];
  default?: string;
}

export interface SourceSchema {
  id: string;
  label: string;
  badge: BadgeKind;
  fields: Field[];
  /** two-column form (databases) instead of a single column */
  grid?: boolean;
  /** helper text under the form */
  hint?: string;
  /** highlighted instruction box above the form */
  note?: string;
  /** form values -> `config` object sent to the API */
  toConfig?: (v: Record<string, string>) => Record<string, unknown>;
}

const nameField: Field = { key: 'name', label: 'Name' };

const SSL_MODES: Record<string, string[]> = {
  mysql: ['', 'DISABLED', 'PREFERRED', 'REQUIRED', 'VERIFY_CA', 'VERIFY_IDENTITY'],
  postgres: ['', 'disable', 'require', 'verify-ca', 'verify-full'],
};
const CERT_ACCEPT = '.pem,.crt,.cer,.key,.ca,.p12';
const SSL_KEYS = ['ssl_mode', 'ssl_ca', 'ssl_cert', 'ssl_key'] as const;

const database = (id: string, label: string, port: string, badge: BadgeKind): SourceSchema => ({
  id, label, badge, grid: true,
  hint: id === 'mysql' ? 'Database(s): one name, several separated by commas, or * for every database on the server. With several, tables are listed as database.table.' : undefined,
  fields: [
    nameField,
    { key: 'connection_url', label: 'Connection string (paste it and skip the fields below)', kind: 'password',
      placeholder: id === 'mysql' ? 'mysql://user:password@host:3306/database' : 'postgresql://user:password@host:5432/database' },
    { key: 'host', label: 'Host', default: 'localhost' },
    { key: 'port', label: 'Port', default: port },
    id === 'mysql'
      ? { key: 'database', label: 'Database(s)', placeholder: 'sales, marketing  or  *  for all' }
      : { key: 'database', label: 'Database' },
    { key: 'user', label: 'User' },
    { key: 'password', label: 'Password', kind: 'password' },
    { key: 'ssl_mode', label: 'SSL mode (blank = server default)', kind: 'select', options: SSL_MODES[id], advanced: true },
    { key: 'ssl_ca', label: 'CA certificate (.pem)', kind: 'file', accept: CERT_ACCEPT, advanced: true },
    { key: 'ssl_cert', label: 'Client certificate', kind: 'file', accept: CERT_ACCEPT, advanced: true },
    { key: 'ssl_key', label: 'Client key', kind: 'file', accept: CERT_ACCEPT, advanced: true },
  ],
  toConfig: (v) => ({
    // a pasted connection string wins: the server splits it into these same fields
    ...(v.connection_url ? { connection_url: v.connection_url.trim() }
      : { host: v.host, port: Number(v.port) || Number(port), database: v.database, user: v.user, password: v.password }),
    ...Object.fromEntries(SSL_KEYS.filter((k) => v[k]).map((k) => [k, v[k]])),  // only the TLS options that are set
  }),
});

export const SOURCE_SCHEMAS: SourceSchema[] = [
  ...APP_SCHEMAS,
  database('postgres', 'PostgreSQL', '5432', 'blue'),
  database('mysql', 'MySQL', '3306', 'warning'),
  {
    id: 'databricks', label: 'Databricks', badge: 'warning', grid: true,
    fields: [
      nameField,
      { key: 'host', label: 'Server hostname', placeholder: 'adb-1234.5.azuredatabricks.net' },
      { key: 'warehouse_id', label: 'SQL warehouse HTTP path', placeholder: '/sql/1.0/warehouses/abc123' },
      { key: 'token', label: 'Access token', kind: 'password' },
      { key: 'catalog', label: 'Catalog (blank = all)', placeholder: 'main' },
      { key: 'schema', label: 'Schema (blank = all)' },
    ],
    hint: 'In Databricks: SQL Warehouses → your warehouse → Connection details. Create a token under Settings → Developer. Tables are copied into Dashtor.',
    toConfig: (v) => ({ host: v.host, warehouse_id: v.warehouse_id, token: v.token, catalog: v.catalog || undefined, schema: v.schema || undefined }),
  },
  {
    id: 'powerbi', label: 'Power BI', badge: 'warning', grid: true,
    fields: [
      nameField,
      { key: 'workspace_id', label: 'Workspace ID', placeholder: 'from the URL: /groups/<id>/' },
      { key: 'tenant_id', label: 'Tenant ID' },
      { key: 'client_id', label: 'Client (app) ID' },
      { key: 'client_secret', label: 'Client secret', kind: 'password' },
      { key: 'access_token', label: 'Or: access token (expires in about 1 hour)', kind: 'password' },
    ],
    hint: 'Register an app in Microsoft Entra, allow service principals to use Power BI APIs, and add it to the workspace as Member. Up to 100,000 rows per table.',
    toConfig: (v) => ({ workspace_id: v.workspace_id || undefined, tenant_id: v.tenant_id || undefined, client_id: v.client_id || undefined,
      client_secret: v.client_secret || undefined, access_token: v.access_token || undefined }),
  },
  {
    id: 's3', label: 'Cloud storage', badge: 'blue', grid: true,
    fields: [
      nameField,
      { key: 'url', label: 'Bucket and folder', placeholder: 's3://my-bucket/exports' },
      { key: 'access_key', label: 'Access key ID (blank = public bucket)' },
      { key: 'secret_key', label: 'Secret access key', kind: 'password' },
      { key: 'endpoint', label: 'Endpoint (blank = Amazon S3)', placeholder: 'https://<account>.r2.cloudflarestorage.com' },
      { key: 'region', label: 'Region (blank = automatic)', placeholder: 'ap-south-1' },
    ],
    hint: 'Amazon S3, Cloudflare R2, Google Cloud Storage (HMAC key, endpoint https://storage.googleapis.com), MinIO, Backblaze B2, Wasabi, DigitalOcean Spaces. Use a read-only key. For Amazon S3 enter the bucket\'s region (blank means us-east-1). Files are copied into Dashtor.',
    toConfig: (v) => ({ url: v.url, access_key: v.access_key || undefined, secret_key: v.secret_key || undefined,
      endpoint: v.endpoint || undefined, region: v.region || undefined }),
  },
  {
    id: 'sqlite', label: 'SQLite', badge: 'green',
    fields: [nameField, { key: 'path', label: 'File path (absolute)', placeholder: 'C:/data/mydb.sqlite' }],
    hint: 'Absolute path to the .sqlite/.db file on the server.',
    toConfig: (v) => ({ path: v.path }),
  },
  {
    id: 'url', label: 'Direct URL', badge: 'blue',
    fields: [nameField, { key: 'url', label: 'File URL', placeholder: 'https://example.com/data.csv' }],
    hint: 'Direct link to a CSV, Parquet, JSON, or Excel file.',
    toConfig: (v) => ({ url: v.url, name: v.name }),
  },
  {
    id: 'gsheets', label: 'Google Sheets', badge: 'green',
    fields: [nameField, { key: 'url', label: 'Google Sheets link', placeholder: 'https://docs.google.com/spreadsheets/d/…' }],
    note: 'Share the sheet as Anyone with the link → Viewer, then paste the link below.',
    toConfig: (v) => ({ url: v.url, name: v.name }),
  },
  {
    id: 'rest', label: 'REST API', badge: 'purple',
    fields: [
      nameField,
      { key: 'url', label: 'URL' },
      { key: 'method', label: 'Method', kind: 'select', options: ['GET', 'POST', 'PUT', 'DELETE'], default: 'GET' },
      { key: 'headers', label: 'Headers (JSON)', kind: 'textarea', default: '{}' },
      { key: 'body', label: 'Body (optional, for POST)', kind: 'textarea' },
      { key: 'record_path', label: 'Record path (blank = detect automatically)' },
      { key: 'pagination', label: 'Pages', kind: 'select', options: ['auto', 'none', 'offset', 'page', 'cursor', 'next_link'], default: 'auto', advanced: true },
      { key: 'max_pages', label: 'Max pages', default: '50', advanced: true },
    ],
    hint: 'Multi-page APIs are followed automatically (next links, cursors, skip/limit). Tip: build and test the request in the API Studio first.',
    toConfig: (v) => {
      let headers: Record<string, string> = {};
      try { headers = JSON.parse(v.headers || '{}'); } catch { throw new Error('Headers must be valid JSON'); }
      return { url: v.url, method: v.method, headers, body: v.body || undefined, record_path: v.record_path || undefined, flatten_sep: '_',
        pagination: { mode: v.pagination || 'auto', max_pages: Number(v.max_pages) || 50 } };
    },
  },
  {
    id: 'websocket', label: 'WebSocket stream', badge: 'warning',
    fields: [
      nameField,
      { key: 'url', label: 'Stream URL', placeholder: 'wss://stream.example.com/feed' },
      { key: 'subscribe', label: 'Subscribe message (optional, sent after connecting)', kind: 'textarea', placeholder: '{"op":"subscribe","channel":"trades"}' },
      { key: 'seconds', label: 'Capture seconds (max 60)', default: '10' },
      { key: 'max_messages', label: 'Max messages (max 50,000)', default: '1000' },
      { key: 'record_path', label: 'Record path (blank = detect automatically)', advanced: true },
    ],
    hint: 'Each import or refresh captures a snapshot of the feed. Set a refresh interval on the dataset to keep it current.',
    toConfig: (v) => ({ url: v.url, subscribe: v.subscribe || undefined, seconds: Number(v.seconds) || 10,
      max_messages: Number(v.max_messages) || 1000, record_path: v.record_path || undefined, name: v.name }),
  },
  { id: 'file', label: 'File', badge: 'success', fields: [], note: 'Files are added directly via the drag & drop file uploader box above.' },
  {
    id: 'graphql', label: 'GraphQL', badge: 'purple',
    fields: [
      nameField,
      { key: 'url', label: 'Endpoint', placeholder: 'https://api.example.com/graphql' },
      { key: 'query', label: 'Query', kind: 'textarea', placeholder: '{ products { id name price } }' },
      { key: 'variables', label: 'Variables (JSON)', kind: 'textarea', default: '{}' },
      { key: 'headers', label: 'Headers (JSON)', kind: 'textarea', default: '{}' },
      { key: 'record_path', label: 'Record path (blank = detect automatically)' },
    ],
    hint: 'Tip: explore the schema and test the query in the API Studio, then save it as a refreshable source.',
    toConfig: (v) => {
      const parse = (text: string, what: string) => { try { return JSON.parse(text || '{}'); } catch { throw new Error(`${what} must be valid JSON`); } };
      return { url: v.url, query: v.query, variables: parse(v.variables, 'Variables'), headers: parse(v.headers, 'Headers'), record_path: v.record_path || undefined, flatten_sep: '_' };
    },
  },
];

export const schemaOf = (type: string) => SOURCE_SCHEMAS.find((s) => s.id === type);
export const typeLabel = (type: string) => schemaOf(type)?.label ?? type;
export const typeBadge = (type: string): BadgeKind => schemaOf(type)?.badge ?? 'neutral';

/** Empty form values for a schema (field defaults applied). */
export function defaultValues(schema: SourceSchema): Record<string, string> {
  return Object.fromEntries(schema.fields.map((f) => [f.key, f.default ?? '']));
}

/** Form values for editing a saved source (passwords are never sent back, so they start blank). */
export function valuesFromSource(schema: SourceSchema, source: Source): Record<string, string> {
  const cfg = source.config ?? {};
  const values = defaultValues(schema);
  for (const f of schema.fields) {
    const paging = (cfg.pagination ?? {}) as Record<string, unknown>;   // REST: {mode, max_pages} is two form fields
    const raw = f.key === 'pagination' ? paging.mode : f.key === 'max_pages' ? paging.max_pages : cfg[f.key];
    if (f.key === 'name') values.name = source.name;
    else if (f.kind === 'password') values[f.key] = '';
    else if (raw !== undefined && raw !== null) values[f.key] = typeof raw === 'object' ? JSON.stringify(raw, null, 2) : String(raw);
  }
  return values;
}

/** The `{name, type, config}` body for POST/PATCH /sources and POST /sources/test. */
export function buildPayload(schema: SourceSchema, values: Record<string, string>, editing?: Source | null) {
  const config = schema.toConfig?.(values) ?? {};
  // editing a source with a secret left blank keeps the stored one
  for (const f of editing ? schema.fields : []) {
    if (f.kind === 'password' && !config[f.key] && !config.connection_url && editing?.config?.[f.key]) config[f.key] = editing.config[f.key];
  }
  return { name: values.name, type: schema.id, config, source_id: editing?.id };
}

/** Types that are one choice for the user: same form shape, picked with a switch inside the form (Database: engine, Web API: style). */
export const FAMILIES = [
  { id: 'database', title: 'database', switchLabel: 'Engine', members: [
    { id: 'postgres', label: 'PostgreSQL', note: 'also Supabase, Neon, Redshift, CockroachDB' },
    { id: 'mysql', label: 'MySQL', note: 'also MariaDB, TiDB, PlanetScale' },
  ] },
  { id: 'api', title: 'web API', switchLabel: 'Style', members: [
    { id: 'rest', label: 'REST / JSON', note: 'GET or POST, records found automatically' },
    { id: 'graphql', label: 'GraphQL', note: 'one query against a GraphQL endpoint' },
  ] },
] as const;

export const familyOf = (type: string) => FAMILIES.find((f) => f.members.some((m) => m.id === type));
