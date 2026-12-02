import { createSignal, createEffect } from 'solid-js';
import type { Accessor, Setter } from 'solid-js';
import styles from './perf.module.css';

export interface Settings {
  renderDialog: boolean;
  renderMenu: boolean;
  renderPopover: boolean;
  renderPreviewCard: boolean;
  renderTooltip: boolean;
}

export const defaultSettings: Settings = {
  renderDialog: true,
  renderMenu: true,
  renderPopover: true,
  renderPreviewCard: true,
  renderTooltip: true,
};

const settingsStorageKey = 'base-ui:perf-settings';

const settingRows: Array<{ key: keyof Settings; label: string }> = [
  { key: 'renderDialog', label: 'Dialog' },
  { key: 'renderMenu', label: 'Menu' },
  { key: 'renderPopover', label: 'Popover' },
  { key: 'renderPreviewCard', label: 'Preview Card' },
  { key: 'renderTooltip', label: 'Tooltip' },
];

interface SettingsPanelProps {
  settings: Settings;
  onChange: Setter<Settings>;
}

function normalizeSettings(value: unknown): Settings {
  if (!value || typeof value !== 'object') {
    return defaultSettings;
  }

  const record = value as Partial<Settings>;
  return {
    renderDialog:
      typeof record.renderDialog === 'boolean' ? record.renderDialog : defaultSettings.renderDialog,
    renderMenu:
      typeof record.renderMenu === 'boolean' ? record.renderMenu : defaultSettings.renderMenu,
    renderPopover:
      typeof record.renderPopover === 'boolean'
        ? record.renderPopover
        : defaultSettings.renderPopover,
    renderPreviewCard:
      typeof record.renderPreviewCard === 'boolean'
        ? record.renderPreviewCard
        : defaultSettings.renderPreviewCard,
    renderTooltip:
      typeof record.renderTooltip === 'boolean'
        ? record.renderTooltip
        : defaultSettings.renderTooltip,
  };
}

function readStoredSettings(): Settings {
  if (typeof window === 'undefined') {
    return defaultSettings;
  }

  try {
    const raw = window.localStorage.getItem(settingsStorageKey);
    return raw ? normalizeSettings(JSON.parse(raw)) : defaultSettings;
  } catch {
    return defaultSettings;
  }
}

export function usePersistedSettings(): [Accessor<Settings>, Setter<Settings>] {
  const [settings, setSettings] = createSignal<Settings>(readStoredSettings());

  createEffect(settings, (value) => {
    try {
      window.localStorage.setItem(settingsStorageKey, JSON.stringify(value));
    } catch {
      // Ignore write failures (storage might be unavailable).
    }
  });

  return [settings, setSettings];
}

export function SettingsPanel(props: SettingsPanelProps) {
  return (
    <fieldset class={styles.settingsPanel}>
      <legend class={styles.settingsLegend}>Render components</legend>
      <div class={styles.settingsGrid}>
        {settingRows.map((row) => (
          <label class={styles.settingsRow}>
            <input
              type="checkbox"
              class={styles.settingsCheckbox}
              checked={props.settings[row.key]}
              onChange={(event) => {
                const nextChecked = event.currentTarget.checked;
                props.onChange((prev) => ({
                  ...prev,
                  [row.key]: nextChecked,
                }));
              }}
            />
            <span>{row.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
