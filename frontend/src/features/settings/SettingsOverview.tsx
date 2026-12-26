import type { LucideIcon } from 'lucide-react';
import { ArrowRight } from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { loadPrefs } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type { AiProvider } from '@/lib/types';
import { SETTINGS_SECTIONS, type SettingsSectionId } from './settingsSections';

interface Channel { id: string; active: boolean; last_error?: string | null }
interface Hook { id: string }

interface Card { id: SettingsSectionId; status: string; detail?: string; tone?: 'ok' | 'warn' }

/** Settings landing page: one card per area with its live status. Click a card to open that area. */
export function SettingsOverview({ onOpen, showAccount }: { onOpen: (id: SettingsSectionId) => void; showAccount: boolean }) {
  const providers = useApi<AiProvider[]>('/ai/providers');
  const channels = useApi<Channel[]>('/channels');
  const hooks = useApi<Hook[]>('/webhooks');

  const active = providers.data?.find((p) => p.is_default) ?? providers.data?.[0];
  const badChannels = channels.data?.filter((c) => c.last_error).length ?? 0;
  const prefs = loadPrefs();

  const cards: Card[] = [
    {
      id: 'ai',
      status: providers.data == null ? 'Loading…' : active ? `${active.model}` : 'Not connected',
      detail: providers.data == null ? undefined : active ? `${providers.data.length} provider${providers.data.length === 1 ? '' : 's'} connected` : 'Add a provider to enable Ask',
      tone: providers.data && !active ? 'warn' : 'ok',
    },
    { id: 'usage', status: 'Track cost', detail: 'Tokens and requests per provider' },
    { id: 'connect', status: 'MCP access', detail: 'Let Claude, ChatGPT or Cursor query your data' },
    {
      id: 'integrations',
      status: channels.data == null ? 'Loading…' : `${channels.data.length} channel${channels.data.length === 1 ? '' : 's'}, ${hooks.data?.length ?? 0} webhook${hooks.data?.length === 1 ? '' : 's'}`,
      detail: badChannels ? `${badChannels} with a recent error` : undefined,
      tone: badChannels ? 'warn' : 'ok',
    },
    { id: 'appearance', status: `${prefs.mode[0].toUpperCase()}${prefs.mode.slice(1)} · ${prefs.accent}`, detail: `${Math.round(prefs.fontScale * 100)}% text · ${prefs.density}` },
    { id: 'account', status: 'Email and phone', detail: 'Verification and account deletion' },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {cards.filter((c) => c.id !== 'account' || showAccount).map((c) => {
        const meta = SETTINGS_SECTIONS.find((s) => s.id === c.id);
        if (!meta) return null;
        const Icon: LucideIcon = meta.icon;
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => onOpen(c.id)}
            className="group flex items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <Icon className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">{meta.label}</span>
                <ArrowRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
              </span>
              <span className={cn('mt-1 block truncate text-sm', c.tone === 'warn' ? 'text-destructive' : 'text-foreground')}>{c.status}</span>
              {c.detail && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{c.detail}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
