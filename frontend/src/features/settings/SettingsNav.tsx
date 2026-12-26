import { cn } from '@/lib/utils';
import { SETTINGS_GROUPS, type SettingsSection, type SettingsSectionId } from './settingsSections';

interface Props {
  sections: SettingsSection[];
  active: SettingsSectionId;
  onSelect: (id: SettingsSectionId) => void;
}

/** Settings navigation: a grouped sidebar on desktop, a scrolling chip row on small screens. */
export function SettingsNav({ sections, active, onSelect }: Props) {
  return (
    <nav aria-label="Settings sections" className="flex gap-1 overflow-x-auto md:sticky md:top-4 md:w-56 md:shrink-0 md:flex-col md:overflow-visible">
      {SETTINGS_GROUPS.map((group) => {
        const items = sections.filter((s) => s.group === group);
        if (!items.length) return null;
        return (
          <div key={group} className="flex gap-1 md:flex-col md:gap-0.5 md:pb-3">
            <div className="hidden px-2.5 pb-1 pt-2 text-xs font-medium text-muted-foreground md:block">{group}</div>
            {items.map((s) => {
              const Icon = s.icon;
              const on = s.id === active;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-current={on ? 'page' : undefined}
                  onClick={() => onSelect(s.id)}
                  className={cn(
                    'flex shrink-0 items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors',
                    'hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    on ? 'bg-accent font-medium text-accent-foreground' : 'text-muted-foreground',
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {s.label}
                </button>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
