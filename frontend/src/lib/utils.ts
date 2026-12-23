import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** A time the server sent: it stores UTC but writes it without a zone, which `new Date` would read as local time. */
export function serverDate(iso: string): Date {
  return new Date(/[zZ]$|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`);
}

/** "5 min ago" for server timestamps. */
export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return '—';
  const t = serverDate(iso).getTime();
  if (Number.isNaN(t)) return '—';
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

/** '2025-12' or '2025-12-01' -> 'Dec 2025'; `back` steps that many months earlier. */
export function monthName(period: string, back = 0): string {
  const [y, m] = period.split('-').map(Number);
  return new Date(y, m - 1 - back, 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

/** '2023-10-01T00:00:00' -> '2023-10-01' (a database date that arrives as a midnight timestamp); anything else is returned unchanged. */
export const plainDate = (s: string): string => s.replace(/^(\d{4}-\d{2}-\d{2})T00:00:00(?:\.0+)?$/, '$1');

export function fmt(n: unknown): string {
  if (n === null || n === undefined) return '—';
  if (typeof n === 'number') return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return plainDate(String(n));
}

/** '1 row', '2,500 rows' */
export function countLabel(n: number, word: string): string {
  return `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
}
