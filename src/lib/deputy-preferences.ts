"use client";

import { useEffect, useState } from "react";

export interface DeputyPreferences {
  overrideTheme: boolean;
  darkTheme: boolean;
  deviceTimezone: boolean;
  snow: boolean;
  lights: boolean;
}

export type DeputyTheme = "dark" | "light";

const STORAGE_KEY = "harbourline.deputy.preferences.v1";
const CHANGE_EVENT = "harbourline:deputy-preferences";

export const DEFAULT_DEPUTY_PREFERENCES: DeputyPreferences = {
  overrideTheme: false,
  darkTheme: false,
  deviceTimezone: true,
  snow: false,
  lights: false,
};

function normalise(raw: unknown): DeputyPreferences {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_DEPUTY_PREFERENCES };
  const source = raw as Partial<Record<keyof DeputyPreferences, unknown>>;
  return {
    overrideTheme: source.overrideTheme === true,
    darkTheme: source.darkTheme === true,
    deviceTimezone: source.deviceTimezone !== false,
    snow: source.snow === true,
    lights: source.lights === true,
  };
}

export function readDeputyPreferences(): DeputyPreferences {
  if (typeof window === "undefined") return { ...DEFAULT_DEPUTY_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DEPUTY_PREFERENCES };
    return normalise(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_DEPUTY_PREFERENCES };
  }
}

export function saveDeputyPreferences(next: DeputyPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Preferences are a progressive enhancement; keep the in-memory state working.
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: next }));
}

function systemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function resolveDeputyTheme(prefs: DeputyPreferences, systemDark = false): DeputyTheme {
  if (prefs.overrideTheme) return prefs.darkTheme ? "dark" : "light";
  return systemDark ? "dark" : "light";
}

export function useDeputyPreferences(): {
  prefs: DeputyPreferences;
  theme: DeputyTheme;
  update: (patch: Partial<DeputyPreferences>) => void;
} {
  const [prefs, setPrefs] = useState<DeputyPreferences>({ ...DEFAULT_DEPUTY_PREFERENCES });
  const [systemDark, setSystemDark] = useState(false);

  useEffect(() => {
    // Sync from localStorage/media query after mount to avoid SSR hydration mismatch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPrefs(readDeputyPreferences());
    setSystemDark(systemPrefersDark());
    function sync() {
      setPrefs(readDeputyPreferences());
      setSystemDark(systemPrefersDark());
    }
    function handleStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY) sync();
    }
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", handleStorage);
    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    media?.addEventListener("change", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", handleStorage);
      media?.removeEventListener("change", sync);
    };
  }, []);

  function update(patch: Partial<DeputyPreferences>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    saveDeputyPreferences(next);
  }

  return { prefs, theme: resolveDeputyTheme(prefs, systemDark), update };
}
