"use client";

import { useDeputyPreferences } from "@/lib/deputy-preferences";

function PreferenceSwitch({
  id,
  label,
  checked,
  disabled = false,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className="dep-switch"
      data-testid={id}
      onClick={() => onChange(!checked)}
    >
      <span className="dep-switch-thumb" aria-hidden="true" />
    </button>
  );
}

export function PreferencesClient() {
  const { prefs, update } = useDeputyPreferences();

  return (
    <div className="dep-preferences" data-testid="deputy-preferences">
      <section className="dep-settings-section" aria-labelledby="pref-theme-title">
        <h2 id="pref-theme-title" className="dep-micro-header">
          Theme
        </h2>
        <div className="dep-settings-row">
          <div className="dep-settings-copy">
            <span className="dep-settings-title">Override theme</span>
            <span className="dep-settings-help">
              When on, the app will not use the system wide theme settings
            </span>
          </div>
          <PreferenceSwitch
            id="deputy-theme-override"
            label="Override theme"
            checked={prefs.overrideTheme}
            onChange={(checked) => update({ overrideTheme: checked })}
          />
        </div>
        <div className="dep-settings-row">
          <div className="dep-settings-copy">
            <span className="dep-settings-title">Dark theme</span>
          </div>
          <PreferenceSwitch
            id="deputy-dark-theme"
            label="Dark theme"
            checked={prefs.darkTheme}
            disabled={!prefs.overrideTheme}
            onChange={(checked) => update({ darkTheme: checked })}
          />
        </div>
      </section>

      <section className="dep-settings-section" aria-labelledby="pref-time-title">
        <h2 id="pref-time-title" className="dep-micro-header">
          Time
        </h2>
        <div className="dep-settings-row">
          <div className="dep-settings-copy">
            <span className="dep-settings-title">
              Show my shifts in the device&apos;s time zone
            </span>
            <span className="dep-settings-help">
              When on, your shifts will display in the device&apos;s time zone. When off, shifts
              will show in the time zone of the shift&apos;s location.{" "}
              <a href="#pref-time-note" className="dep-link">
                Learn more.
              </a>
            </span>
          </div>
          <PreferenceSwitch
            id="deputy-device-timezone"
            label="Show my shifts in the device's time zone"
            checked={prefs.deviceTimezone}
            onChange={(checked) => update({ deviceTimezone: checked })}
          />
        </div>
        <p id="pref-time-note" className="dep-settings-note">
          Shift times on the mobile roster currently follow the business time zone.
        </p>
      </section>

      <section className="dep-settings-section" aria-labelledby="pref-festive-title">
        <h2 id="pref-festive-title" className="dep-micro-header">
          Festive
        </h2>
        <div className="dep-settings-row">
          <div className="dep-settings-copy">
            <span className="dep-settings-title">❄️ Snow</span>
          </div>
          <PreferenceSwitch
            id="deputy-snow"
            label="Snow"
            checked={prefs.snow}
            onChange={(checked) => update({ snow: checked })}
          />
        </div>
        <div className="dep-settings-row">
          <div className="dep-settings-copy">
            <span className="dep-settings-title">💡 Lights</span>
          </div>
          <PreferenceSwitch
            id="deputy-lights"
            label="Lights"
            checked={prefs.lights}
            onChange={(checked) => update({ lights: checked })}
          />
        </div>
      </section>
    </div>
  );
}
