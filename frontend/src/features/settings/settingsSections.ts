import type { LucideIcon } from 'lucide-react';
import { Bot, Gauge, LayoutGrid, Palette, Plug, UserRound, Webhook } from 'lucide-react';

export type SettingsSectionId = 'overview' | 'ai' | 'usage' | 'connect' | 'integrations' | 'appearance' | 'account';

export interface SettingsSection {
  id: SettingsSectionId;
  label: string;
  group: 'Home' | 'AI & data' | 'Workspace' | 'Personal';
  icon: LucideIcon;
  title: string;
  description: string;
  account?: boolean;
}

/** Every settings section, in sidebar order. `account` sections only show when sign-in is on. */
export const SETTINGS_SECTIONS: SettingsSection[] = [
  {
    id: 'overview', label: 'Overview', group: 'Home', icon: LayoutGrid,
    title: 'Settings',
    description: 'Everything that configures this workspace and your own preferences.',
  },
  {
    id: 'ai', label: 'AI models', group: 'AI & data', icon: Bot,
    title: 'AI models',
    description: 'Choose and key the providers that power Ask, chart suggestions and dashboard generation.',
  },
  {
    id: 'usage', label: 'AI usage', group: 'AI & data', icon: Gauge,
    title: 'AI usage',
    description: 'Tokens and requests per provider and feature, so you can watch cost and limits.',
  },
  {
    id: 'connect', label: 'Connect your AI', group: 'Workspace', icon: Plug,
    title: 'Connect your AI',
    description: 'Let external AI tools such as Claude, ChatGPT or Cursor query this workspace through MCP.',
  },
  {
    id: 'integrations', label: 'Integrations', group: 'Workspace', icon: Webhook,
    title: 'Integrations',
    description: 'Send alerts and reports to other apps, and receive rows from them through webhooks.',
  },
  {
    id: 'appearance', label: 'Appearance', group: 'Personal', icon: Palette,
    title: 'Appearance',
    description: 'Theme and colours for the whole app. Applies on this device.',
  },
  {
    id: 'account', label: 'Account', group: 'Personal', icon: UserRound, account: true,
    title: 'Account',
    description: 'Your verified email and mobile number, and account deletion.',
  },
];

export const SETTINGS_GROUPS: SettingsSection['group'][] = ['Home', 'AI & data', 'Workspace', 'Personal'];

export function findSection(id: string): SettingsSection | undefined {
  return SETTINGS_SECTIONS.find((s) => s.id === id);
}
