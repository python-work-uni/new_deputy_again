"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { AreaRecord, BusinessSettings, LocationRecord } from "@/lib/store";
import {
  AreaDeleteDialog,
  areaUsageCounts,
  areaUsageText,
  type AreaDeleteResult,
  type AreaOptionWithUsage,
} from "@/components/AreaManagement";

type TabKey = "profile" | "business" | "locations" | "areas";

interface LocationFormState {
  mode: "new" | "edit";
  id?: number;
  name: string;
  address: string;
  state: string;
}

interface AreaFormState {
  mode: "new" | "edit";
  id?: number;
  name: string;
  colour: string;
}

const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "profile", label: "Profile" },
  { key: "business", label: "Business" },
  { key: "locations", label: "Locations" },
  { key: "areas", label: "Areas" },
];

export function SettingsClient({
  initialSettings,
  initialLocations,
  initialAreas,
}: {
  initialSettings: BusinessSettings;
  initialLocations: LocationRecord[];
  initialAreas: AreaOptionWithUsage[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("profile");
  const [settings, setSettings] = useState(initialSettings);
  const [locations, setLocations] = useState(initialLocations);
  const [areas, setAreas] = useState<AreaOptionWithUsage[]>(initialAreas);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [locationForm, setLocationForm] = useState<LocationFormState | null>(null);
  const [areaForm, setAreaForm] = useState<AreaFormState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AreaOptionWithUsage | null>(null);

  function selectTab(tab: TabKey) {
    setActiveTab(tab);
    setError(null);
    setSavedMessage(null);
  }

  async function saveBusiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSavedMessage(null);
    setBusy(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = (await response.json()) as { settings?: BusinessSettings; error?: string };
      if (!response.ok || !data.settings) {
        setError(data.error ?? "Could not save business settings.");
        return;
      }
      setSettings(data.settings);
      setSavedMessage("Business settings saved.");
      router.refresh();
    } catch {
      setError("Network error: could not save business settings right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function saveLocation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!locationForm) return;
    setError(null);
    setSavedMessage(null);
    setBusy(true);
    try {
      const response = await fetch(
        locationForm.mode === "new" ? "/api/locations" : `/api/locations/${locationForm.id}`,
        {
          method: locationForm.mode === "new" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: locationForm.name,
            address: locationForm.address,
            state: locationForm.state,
          }),
        },
      );
      const data = (await response.json()) as { location?: LocationRecord; error?: string };
      if (!response.ok || !data.location) {
        setError(data.error ?? "Could not save location.");
        return;
      }
      const saved = data.location;
      setLocations((current) =>
        locationForm.mode === "new"
          ? [...current, saved]
          : current.map((item) => (item.id === saved.id ? saved : item)),
      );
      setLocationForm(null);
      setSavedMessage("Location saved.");
    } catch {
      setError("Network error: could not save location right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteLocation(location: LocationRecord) {
    setError(null);
    setSavedMessage(null);
    if (!window.confirm(`Delete ${location.name}?`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/locations/${location.id}`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not delete location.");
        return;
      }
      setLocations((current) => current.filter((item) => item.id !== location.id));
    } catch {
      setError("Network error: could not delete location right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshAreas() {
    try {
      const response = await fetch("/api/areas");
      if (!response.ok) return;
      const data = (await response.json().catch(() => ({}))) as {
        areas?: AreaOptionWithUsage[];
      };
      if (Array.isArray(data.areas)) setAreas(data.areas);
    } catch {
      // Keep the current local rows when a background refresh fails.
    }
  }

  async function saveArea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!areaForm) return;
    setError(null);
    setSavedMessage(null);
    setBusy(true);
    try {
      const response = await fetch(areaForm.mode === "new" ? "/api/areas" : `/api/areas/${areaForm.id}`, {
        method: areaForm.mode === "new" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: areaForm.name, colour: areaForm.colour }),
      });
      const data = (await response.json()) as { area?: AreaRecord; error?: string };
      if (!response.ok || !data.area) {
        setError(data.error ?? "Could not save area.");
        return;
      }
      const saved = data.area;
      setAreas((current) =>
        areaForm.mode === "new"
          ? [
              ...current,
              {
                ...saved,
                staffCount: 0,
                shiftCount: 0,
                clockSessionCount: 0,
                timesheetEntryCount: 0,
              },
            ]
          : current.map((item) =>
              item.id === saved.id
                ? {
                    ...item,
                    ...saved,
                    staffCount: item.staffCount,
                    shiftCount: item.shiftCount,
                    clockSessionCount: item.clockSessionCount,
                    timesheetEntryCount: item.timesheetEntryCount,
                  }
                : item,
            ),
      );
      setAreaForm(null);
      setSavedMessage("Area saved.");
      void refreshAreas();
    } catch {
      setError("Network error: could not save area right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  function handleAreaDeleted(result: AreaDeleteResult) {
    const target = deleteTarget;
    setDeleteTarget(null);
    setError(null);
    setSavedMessage(null);
    if (!target) {
      void refreshAreas();
      return;
    }
    const moved = areaUsageCounts(target);
    setAreas((current) =>
      current
        .filter((item) => item.id !== target.id)
        .map((item) =>
          result.replacementAreaId !== null && item.id === result.replacementAreaId
            ? {
                ...item,
                staffCount: Number(item.staffCount ?? 0) + moved.staffCount,
                shiftCount: Number(item.shiftCount ?? 0) + moved.shiftCount,
                clockSessionCount: Number(item.clockSessionCount ?? 0) + moved.clockSessionCount,
                timesheetEntryCount:
                  Number(item.timesheetEntryCount ?? 0) + moved.timesheetEntryCount,
              }
            : item,
        ),
    );
    void refreshAreas();
  }

  return (
    <div className="hl-page" data-testid="deputy-settings">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">Administration</span>
          <h1>Settings</h1>
          <p className="hl-subtitle">Business profile, locations and areas for {settings.businessName}.</p>
        </div>
      </div>

      {error ? (
        <p className="hl-alert" role="alert">
          {error}
        </p>
      ) : null}
      {savedMessage ? (
        <p className="hl-success" role="status">
          {savedMessage}
        </p>
      ) : null}

      <div className="hl-settings-layout">
        <div className="hl-settings-rail" role="tablist" aria-label="Settings sections" aria-orientation="vertical">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              className="hl-settings-tab"
              onClick={() => selectTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="hl-settings-panel">
          {activeTab === "profile" ? (
            <section className="hl-card" aria-labelledby="settings-profile-title">
              <h2 id="settings-profile-title" className="hl-card-title">
                Profile
              </h2>
              <p className="hl-meta hl-muted">
                Manage your own preferred name, phone number and password from your profile page.
              </p>
              <div>
                <a className="hl-btn hl-btn-secondary" href="/profile">
                  Open profile
                </a>
              </div>
            </section>
          ) : null}

          {activeTab === "business" ? (
            <section className="hl-card" aria-labelledby="settings-business-title">
              <h2 id="settings-business-title" className="hl-card-title">
                Business
              </h2>
              <form className="hl-stack" onSubmit={saveBusiness}>
                <div className="hl-form-grid">
                  <div className="hl-field">
                    <label className="hl-label" htmlFor="settings-business-name">
                      Business name
                    </label>
                    <input
                      id="settings-business-name"
                      className="hl-input"
                      value={settings.businessName}
                      onChange={(event) =>
                        setSettings((current) => ({ ...current, businessName: event.target.value }))
                      }
                    />
                  </div>
                  <div className="hl-field">
                    <label className="hl-label" htmlFor="settings-timezone">
                      Timezone
                    </label>
                    <input
                      id="settings-timezone"
                      className="hl-input"
                      value={settings.timezone}
                      onChange={(event) =>
                        setSettings((current) => ({ ...current, timezone: event.target.value }))
                      }
                    />
                  </div>
                  <div className="hl-field">
                    <label className="hl-label" htmlFor="settings-currency">
                      Currency
                    </label>
                    <input
                      id="settings-currency"
                      className="hl-input"
                      value={settings.currency}
                      onChange={(event) =>
                        setSettings((current) => ({ ...current, currency: event.target.value }))
                      }
                    />
                  </div>
                  <div className="hl-field">
                    <label className="hl-label" htmlFor="settings-week-start">
                      Week start
                    </label>
                    <select
                      id="settings-week-start"
                      className="hl-input"
                      value={settings.weekStart}
                      onChange={(event) =>
                        setSettings((current) => ({
                          ...current,
                          weekStart: event.target.value as BusinessSettings["weekStart"],
                        }))
                      }
                    >
                      {WEEKDAYS.map((day) => (
                        <option key={day} value={day}>
                          {day}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="hl-form-actions">
                  <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
                    Save business settings
                  </button>
                </div>
              </form>
            </section>
          ) : null}

          {activeTab === "locations" ? (
            <section className="hl-card" aria-labelledby="settings-locations-title">
              <div className="hl-row" style={{ justifyContent: "space-between" }}>
                <h2 id="settings-locations-title" className="hl-card-title">
                  Locations
                </h2>
                <button
                  type="button"
                  className="hl-btn hl-btn-primary"
                  onClick={() => {
                    setError(null);
                    setLocationForm({ mode: "new", name: "", address: "", state: "" });
                  }}
                >
                  Add location
                </button>
              </div>

              {locationForm ? (
                <form className="hl-stack" onSubmit={saveLocation} aria-label="Location form">
                  <div className="hl-form-grid">
                    <div className="hl-field">
                      <label className="hl-label" htmlFor="location-name">
                        Name
                      </label>
                      <input
                        id="location-name"
                        className="hl-input"
                        value={locationForm.name}
                        onChange={(event) =>
                          setLocationForm((current) =>
                            current ? { ...current, name: event.target.value } : current,
                          )
                        }
                      />
                    </div>
                    <div className="hl-field">
                      <label className="hl-label" htmlFor="location-address">
                        Address
                      </label>
                      <input
                        id="location-address"
                        className="hl-input"
                        value={locationForm.address}
                        onChange={(event) =>
                          setLocationForm((current) =>
                            current ? { ...current, address: event.target.value } : current,
                          )
                        }
                      />
                    </div>
                    <div className="hl-field">
                      <label className="hl-label" htmlFor="location-state">
                        State
                      </label>
                      <input
                        id="location-state"
                        className="hl-input"
                        value={locationForm.state}
                        onChange={(event) =>
                          setLocationForm((current) =>
                            current ? { ...current, state: event.target.value } : current,
                          )
                        }
                      />
                    </div>
                  </div>
                  <div className="hl-form-actions">
                    <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
                      Save location
                    </button>
                    <button
                      type="button"
                      className="hl-btn hl-btn-secondary"
                      onClick={() => setLocationForm(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : null}

              <ul className="hl-list">
                {locations.map((location) => (
                  <li className="hl-list-row" data-location-row key={location.id}>
                    <div>
                      <strong>{location.name}</strong>
                      <div className="hl-meta hl-muted">
                        {[location.address, location.state].filter(Boolean).join(", ") || "No address"}
                      </div>
                    </div>
                    <div className="hl-row">
                      <button
                        type="button"
                        className="hl-btn hl-btn-secondary hl-btn-small"
                        onClick={() => {
                          setError(null);
                          setLocationForm({
                            mode: "edit",
                            id: location.id,
                            name: location.name,
                            address: location.address,
                            state: location.state,
                          });
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="hl-btn hl-btn-danger hl-btn-small"
                        onClick={() => void deleteLocation(location)}
                        disabled={busy}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {activeTab === "areas" ? (
            <section className="hl-card" aria-labelledby="settings-areas-title">
              <div className="hl-row" style={{ justifyContent: "space-between" }}>
                <h2 id="settings-areas-title" className="hl-card-title">
                  Areas
                </h2>
                <button
                  type="button"
                  className="hl-btn hl-btn-primary"
                  onClick={() => {
                    setError(null);
                    setAreaForm({ mode: "new", name: "", colour: "#3d1cba" });
                  }}
                >
                  Add area
                </button>
              </div>

              {areaForm ? (
                <form className="hl-stack" onSubmit={saveArea} aria-label="Area form">
                  <div className="hl-form-grid">
                    <div className="hl-field">
                      <label className="hl-label" htmlFor="area-name">
                        Name
                      </label>
                      <input
                        id="area-name"
                        className="hl-input"
                        value={areaForm.name}
                        onChange={(event) =>
                          setAreaForm((current) =>
                            current ? { ...current, name: event.target.value } : current,
                          )
                        }
                      />
                    </div>
                    <div className="hl-field">
                      <label className="hl-label" htmlFor="area-colour">
                        Colour
                      </label>
                      <input
                        id="area-colour"
                        className="hl-input"
                        value={areaForm.colour}
                        onChange={(event) =>
                          setAreaForm((current) =>
                            current ? { ...current, colour: event.target.value } : current,
                          )
                        }
                      />
                    </div>
                  </div>
                  <div className="hl-form-actions">
                    <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
                      Save area
                    </button>
                    <button
                      type="button"
                      className="hl-btn hl-btn-secondary"
                      onClick={() => setAreaForm(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : null}

              <ul className="hl-list">
                {areas.map((area) => {
                  const counts = areaUsageCounts(area);
                  return (
                    <li
                      className="hl-list-row"
                      data-area-row
                      data-area-id={area.id}
                      data-staff-count={counts.staffCount}
                      data-shift-count={counts.shiftCount}
                      data-clock-session-count={counts.clockSessionCount}
                      data-timesheet-entry-count={counts.timesheetEntryCount}
                      key={area.id}
                    >
                      <div>
                        <span className="hl-swatch" style={{ backgroundColor: area.colour }} aria-hidden="true" />
                        <strong>{area.name}</strong>
                        <span className="hl-meta hl-muted"> · {area.colour}</span>
                        <div className="hl-meta hl-muted">{areaUsageText(area)}</div>
                      </div>
                      <div className="hl-row">
                        <button
                          type="button"
                          className="hl-btn hl-btn-secondary hl-btn-small"
                          onClick={() => {
                            setError(null);
                            setAreaForm({
                              mode: "edit",
                              id: area.id,
                              name: area.name,
                              colour: area.colour,
                            });
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="hl-btn hl-btn-danger hl-btn-small"
                          onClick={() => {
                            setError(null);
                            setSavedMessage(null);
                            setDeleteTarget(area);
                          }}
                          disabled={busy}
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
      {deleteTarget ? (
        <AreaDeleteDialog
          key={deleteTarget.id}
          area={deleteTarget}
          areas={areas}
          onClose={() => setDeleteTarget(null)}
          onDeleted={handleAreaDeleted}
        />
      ) : null}
    </div>
  );
}
