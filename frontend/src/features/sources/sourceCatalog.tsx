import { CreditCard, Github, ShoppingCart, Users, BarChart3, Database, FileUp, Link2, Radio, Sheet, Warehouse, Cloud, Braces } from 'lucide-react';

/** What the "Add data" picker offers. Only sources that work today belong here: a planned one is not listed. */
export interface CatalogEntry {
  /** id of the SOURCE_SCHEMAS form it opens */
  id: string;
  title: string;
  blurb: string;
  category: 'Files' | 'Databases' | 'Warehouses & BI' | 'Cloud storage' | 'APIs & streams' | 'Payments & shop' | 'CRM & developer';
  icon: React.ReactNode;
  tags?: string[];
  /** extra words the search box should find this entry by */
  also?: string;
}

export const CATALOG: CatalogEntry[] = [
  { id: 'file', title: 'Upload a file', blurb: 'From your computer', category: 'Files', icon: <FileUp />, tags: ['CSV', 'Excel', 'Parquet', 'JSON'] },
  { id: 'gsheets', title: 'Google Sheets', blurb: 'A sheet shared as "anyone with the link"', category: 'Files', icon: <Sheet /> },
  { id: 'url', title: 'File from a link', blurb: 'A public URL to a data file', category: 'Files', icon: <Link2 /> },
  { id: 'postgres', title: 'Database', blurb: 'Copy tables in, or query them live', category: 'Databases', icon: <Database />, tags: ['PostgreSQL', 'MySQL'],
    also: 'supabase neon redshift cockroachdb mariadb tidb planetscale' },
  { id: 's3', title: 'Cloud storage', blurb: 'Files and partitioned folders in a bucket', category: 'Cloud storage', icon: <Cloud />, tags: ['S3', 'R2', 'GCS', 'MinIO'],
    also: 'amazon aws cloudflare google backblaze wasabi digitalocean spaces data lake' },
  { id: 'databricks', title: 'Databricks', blurb: 'Tables from a SQL warehouse', category: 'Warehouses & BI', icon: <Warehouse /> },
  { id: 'powerbi', title: 'Power BI', blurb: 'Tables of a semantic model', category: 'Warehouses & BI', icon: <BarChart3 /> },
  { id: 'razorpay', title: 'Razorpay', blurb: 'Payments, orders and refunds', category: 'Payments & shop', icon: <CreditCard />, also: 'finance india' },
  { id: 'stripe', title: 'Stripe', blurb: 'Charges, invoices, subscriptions', category: 'Payments & shop', icon: <CreditCard />, also: 'finance billing' },
  { id: 'woocommerce', title: 'WooCommerce', blurb: 'Orders, products, customers', category: 'Payments & shop', icon: <ShoppingCart />, also: 'ecommerce wordpress' },
  { id: 'hubspot', title: 'HubSpot', blurb: 'Contacts, companies, deals, tickets', category: 'CRM & developer', icon: <Users />, also: 'sales marketing' },
  { id: 'github', title: 'GitHub', blurb: 'Repositories, issues, commits', category: 'CRM & developer', icon: <Github />, also: 'code' },
  { id: 'rest', title: 'REST or GraphQL API', blurb: 'Records from a web API, all pages', category: 'APIs & streams', icon: <Braces />, also: 'graphql json webhook' },
  { id: 'websocket', title: 'WebSocket stream', blurb: 'Snapshot of a live feed', category: 'APIs & streams', icon: <Radio />, also: 'real-time realtime' },
];

export const CATEGORIES = [...new Set(CATALOG.map((e) => e.category))];

export function searchCatalog(query: string, category: string | null): CatalogEntry[] {
  const q = query.trim().toLowerCase();
  return CATALOG.filter((e) => (!category || e.category === category)
    && (!q || [e.title, e.blurb, e.category, ...(e.tags ?? []), e.also ?? ''].join(' ').toLowerCase().includes(q)));
}
