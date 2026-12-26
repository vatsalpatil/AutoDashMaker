import { Suspense } from 'react';
import { Loading } from '@/components/common/Loading';
import AiSettings from '@/features/ai/AiSettings';
import AiUsagePanel from '@/features/ai/usage/AiUsagePanel';
import ChannelSettings from '@/features/settings/ChannelSettings';
import WebhookSettings from '@/features/settings/WebhookSettings';
import { useAuth } from '@/features/auth/AuthProvider';
import AccountSettings from '@/features/settings/AccountSettings';
import ConnectAiSettings from '@/features/settings/connect-ai/ConnectAiSettings';
import ThemeSettings from '@/features/settings/ThemeSettings';
import { SettingsNav } from '@/features/settings/SettingsNav';
import { SettingsOverview } from '@/features/settings/SettingsOverview';
import { SETTINGS_SECTIONS, findSection, type SettingsSectionId } from '@/features/settings/settingsSections';
import { useLocalStorage } from '@/hooks/useLocalStorage';

/** Settings: grouped sidebar, an overview landing page, and one area at a time. The last area you used is remembered. */
export default function SettingsPage() {
  const { enabled } = useAuth();
  const sections = SETTINGS_SECTIONS.filter((s) => !s.account || enabled);
  const [saved, setSaved] = useLocalStorage<SettingsSectionId>('settings.tab', 'overview');
  const active: SettingsSectionId = sections.some((s) => s.id === saved) ? saved : 'overview';
  const current = findSection(active) ?? sections[0];
  const Icon = current.icon;
  const isOverview = active === 'overview';

  return (
    <div className="flex flex-col gap-6 md:flex-row md:gap-10">
      <SettingsNav sections={sections} active={active} onSelect={setSaved} />
      <section className="min-w-0 flex-1 max-w-4xl" aria-labelledby="settings-section-title">
        {isOverview ? (
          <header className="mb-6 border-b pb-5">
            <h1 id="settings-section-title" className="text-xl font-semibold tracking-tight">{current.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{current.description}</p>
          </header>
        ) : (
          <header className="mb-6 flex items-start gap-3 border-b pb-5">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <Icon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <h1 id="settings-section-title" className="text-xl font-semibold tracking-tight">{current.title}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{current.description}</p>
            </div>
          </header>
        )}
        <Suspense fallback={<Loading />}>
          {isOverview && <SettingsOverview onOpen={setSaved} showAccount={!!enabled} />}
          {active === 'ai' && <AiSettings />}
          {active === 'usage' && <AiUsagePanel />}
          {active === 'connect' && <ConnectAiSettings />}
          {active === 'integrations' && <div className="flex flex-col gap-6"><ChannelSettings /><WebhookSettings /></div>}
          {active === 'appearance' && <ThemeSettings />}
          {active === 'account' && <AccountSettings />}
        </Suspense>
      </section>
    </div>
  );
}
