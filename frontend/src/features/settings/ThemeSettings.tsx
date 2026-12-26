import { useEffect, useRef, useState } from 'react';
import { PreviewSelect } from './PreviewSelect';
import { SelectField } from '@/components/common/SelectField';
import { Sun, Moon, Monitor } from 'lucide-react';
import { SettingsBlock, SettingRow } from './ui/SettingsBlock';
import {
  ACCENTS,
  FONTS,
  FONT_MAX,
  FONT_MIN,
  FAMILIES,
  familyOf,
  swatchOf,
  applyPrefs,
  loadPrefs,
  savePrefs,
  type FontFamily,
  type ThemeMode,
  type ThemePrefs,
} from '@/lib/theme';

const MODES: { value: ThemeMode; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
];

/** Settings → Appearance. Preferences are stored on this device and apply instantly. */
export default function ThemeSettings() {
  const [prefs, setPrefs] = useState<ThemePrefs>(() => loadPrefs());

  useEffect(() => {
    applyPrefs(prefs);
  }, []);

  const prefsRef = useRef(prefs);   // latest committed prefs: hover previews restore to this, never to a stale render
  const update = (patch: Partial<ThemePrefs>) => {
    const next = { ...prefsRef.current, ...patch };
    prefsRef.current = next;
    setPrefs(next);
    applyPrefs(next);
    savePrefs(next);
  };

  return (
    <div className="flex flex-col gap-6">
      <SettingsBlock title="Mode" description="Light, dark, or follow your system.">
        <SettingRow label="Theme mode">
          <Segmented label="" value={prefs.mode} options={MODES.map((m) => m.value)} labels={Object.fromEntries(MODES.map((m) => [m.value, m.label]))}
            icons={Object.fromEntries(MODES.map((m) => [m.value, m.Icon]))} onChange={(mode) => update({ mode })} />
        </SettingRow>
        <SettingRow label="Colour theme" hint="The palette used for surfaces and text.">
          <PreviewSelect
            className=""
            label=""
            value={familyOf(prefs.preset)?.id ?? ''}
            groups={[{ options: FAMILIES.map((f) => ({ value: f.id, label: f.name, swatch: <Dots colors={[swatchOf(f.light, 0), swatchOf(f.light, 1), swatchOf(f.dark, 0)]} /> })) }]}
            onChange={(id) => { const f = FAMILIES.find((x) => x.id === id); if (f) update({ preset: f.light }); }}
            onPreview={(id) => { const f = FAMILIES.find((x) => x.id === id); applyPrefs(f ? { ...prefsRef.current, preset: f.light } : prefsRef.current); }}
          />
        </SettingRow>
        <SettingRow label="Accent colour" hint="Buttons, links and highlights.">
          <PreviewSelect
            className=""
            label=""
            value={prefs.accent}
            groups={[{ options: ACCENTS.map((a) => ({ value: a.name, label: a.name[0].toUpperCase() + a.name.slice(1), swatch: <Dots colors={[a.hex]} /> })) }]}
            onChange={(name) => update({ accent: name as ThemePrefs['accent'] })}
            onPreview={(name) => applyPrefs(name ? { ...prefsRef.current, accent: name as ThemePrefs['accent'] } : prefsRef.current)}
          />
        </SettingRow>
      </SettingsBlock>

      <SettingsBlock title="Text" description="Typeface and size across the app.">
        <SettingRow label="Font">
          <div className="w-56">
            <SelectField label="" value={prefs.font} onChange={(e) => update({ font: e.target.value as FontFamily })}>
              {FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </SelectField>
          </div>
        </SettingRow>
        <SettingRow label="Text size" hint={`${Math.round(prefs.fontScale * 100)}% of default`}>
          <div className="flex w-56 items-center gap-3">
            <input
              aria-label="Text size"
              type="range"
              min={FONT_MIN}
              max={FONT_MAX}
              step={0.01}
              value={prefs.fontScale}
              onChange={(e) => update({ fontScale: Number(e.target.value) })}
              className="w-full accent-foreground"
            />
            <button type="button" onClick={() => update({ fontScale: 1 })} className="shrink-0 text-xs text-muted-foreground hover:text-foreground">Reset</button>
          </div>
        </SettingRow>
      </SettingsBlock>

      <SettingsBlock title="Layout" description="How much space content takes and how rounded it looks.">
        <SettingRow label="Density" hint="Compact fits more rows on screen.">
          <Segmented label="" value={prefs.density} options={['comfortable', 'compact'] as const} onChange={(density) => update({ density })} />
        </SettingRow>
        <SettingRow label="Corner radius">
          <Segmented label="" value={prefs.radius} options={['sharp', 'rounded', 'round'] as const} onChange={(radius) => update({ radius })} />
        </SettingRow>
      </SettingsBlock>
    </div>
  );
}

/** Single-choice pill toggle used by the appearance rows. */
function Segmented<T extends string>({ value, options, labels, icons, onChange }: {
  label: string;
  value: T;
  options: readonly T[];
  labels?: Record<string, string>;
  icons?: Record<string, typeof Sun>;
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex max-w-full flex-wrap rounded-lg border bg-muted p-1">
      {options.map((o) => {
        const Icon = icons?.[o];
        return (
          <button
            key={o}
            type="button"
            onClick={() => onChange(o)}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors ${value === o ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {Icon && <Icon className="size-4" aria-hidden />}
            {labels?.[o] ?? o}
          </button>
        );
      })}
    </div>
  );
}

function Dots({ colors }: { colors: string[] }) {
  return (
    <span className="flex gap-1">
      {colors.map((c, i) => <span key={i} className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ backgroundColor: c }} />)}
    </span>
  );
}
