import type { Field, SourceSchema } from './sourceSchemas';

/** Forms for business apps. The server side of each is one entry in backend/app/connectors/app_specs.py. */
const app = (id: string, label: string, fields: Field[], hint: string): SourceSchema => ({
  id, label, badge: 'purple',
  fields: [{ key: 'name', label: 'Name' }, ...fields],
  hint: `${hint} Data is copied into Dashtor; set auto-refresh on a dataset to keep it current.`,
  toConfig: (v) => Object.fromEntries(fields.map((f) => [f.key, v[f.key]?.trim() || undefined])),
});

const secret = (key: string, label: string): Field => ({ key, label, kind: 'password' });

export const APP_SCHEMAS: SourceSchema[] = [
  app('razorpay', 'Razorpay', [{ key: 'key_id', label: 'Key ID', placeholder: 'rzp_live_…' }, secret('key_secret', 'Key secret')],
    'Razorpay Dashboard → Account & Settings → API keys. Amounts are in paise (divide by 100 for rupees). Payments, orders and refunds.'),
  app('stripe', 'Stripe', [secret('api_key', 'Restricted key (read only)')],
    'Stripe Dashboard → Developers → API keys → create a restricted key with read access. Amounts are in the smallest currency unit (cents).'),
  app('hubspot', 'HubSpot', [secret('token', 'Service key / access token')],
    'Give the key read access to contacts, companies, deals and tickets.'),
  app('github', 'GitHub', [secret('token', 'Personal access token'), { key: 'repo', label: 'Repository (optional)', placeholder: 'owner/name' }],
    'A read-only token. Name a repository to also import its issues and commits.'),
  app('woocommerce', 'WooCommerce', [{ key: 'store_url', label: 'Store address', placeholder: 'https://shop.example.com' },
    { key: 'consumer_key', label: 'Consumer key', placeholder: 'ck_…' }, secret('consumer_secret', 'Consumer secret')],
    'WooCommerce → Settings → Advanced → REST API → add a key with Read permission.'),
];
