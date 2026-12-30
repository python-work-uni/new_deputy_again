"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { formatPersonName } from "@/lib/names";
import type { AreaRecord, LocationRecord, StaffRecord } from "@/lib/store";

interface StaffFormState {
  firstName: string;
  lastName: string;
  preferredName: string;
  email: string;
  phone: string;
  employmentType: string;
  startDate: string;
  primaryLocationId: string;
  areaId: string;
  hourlyRate: string;
  annualLeaveDays: string;
  sickLeaveDays: string;
  role: string;
}

type EditingState = { mode: "new" } | { mode: "edit"; id: number } | null;

function blankForm(locations: LocationRecord[], areas: AreaRecord[]): StaffFormState {
  return {
    firstName: "",
    lastName: "",
    preferredName: "",
    email: "",
    phone: "",
    employmentType: "casual",
    startDate: "",
    primaryLocationId: locations[0] ? String(locations[0].id) : "",
    areaId: areas[0] ? String(areas[0].id) : "",
    hourlyRate: "",
    annualLeaveDays: "0",
    sickLeaveDays: "0",
    role: "employee",
  };
}

function formFromStaff(staff: StaffRecord): StaffFormState {
  return {
    firstName: staff.firstName,
    lastName: staff.lastName,
    preferredName: staff.preferredName,
    email: staff.email,
    phone: staff.phone,
    employmentType: staff.employmentType,
    startDate: staff.startDate,
    primaryLocationId: String(staff.primaryLocationId),
    areaId: String(staff.areaId),
    hourlyRate: (staff.hourlyRateCents / 100).toFixed(2),
    annualLeaveDays: String(staff.annualLeaveDays),
    sickLeaveDays: String(staff.sickLeaveDays),
    role: staff.role,
  };
}

export function StaffClient({
  initialStaff,
  initialLocations,
  initialAreas,
}: {
  initialStaff: StaffRecord[];
  initialLocations: LocationRecord[];
  initialAreas: AreaRecord[];
}) {
  const [staff, setStaff] = useState(initialStaff);
  const [locations] = useState(initialLocations);
  const [areas] = useState(initialAreas);
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [areaFilter, setAreaFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [editing, setEditing] = useState<EditingState>(null);
  const [form, setForm] = useState<StaffFormState>(() => blankForm(initialLocations, initialAreas));
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const busyRef = useRef(false);
  const mutationVersionRef = useRef(0);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    function update() {
      setIsMobile(media.matches);
    }
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function refreshStaff() {
      if (busyRef.current) return;
      const versionAtStart = mutationVersionRef.current;
      try {
        const response = await fetch("/api/staff", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json().catch(() => ({}))) as { staff?: StaffRecord[] };
        if (cancelled || busyRef.current) return;
        if (mutationVersionRef.current !== versionAtStart) return;
        if (Array.isArray(data.staff)) setStaff(data.staff);
      } catch {
        // Background refresh is best-effort; existing list remains usable.
      }
    }
    const timer = window.setInterval(() => void refreshStaff(), 1000);
    const handleVisibility = () => {
      if (!document.hidden) void refreshStaff();
    };
    window.addEventListener("focus", handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", handleVisibility);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return staff.filter((person) => {
      if (needle) {
        const haystack = `${formatPersonName(person.firstName, person.lastName)} ${person.preferredName} ${person.email}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      if (locationFilter && String(person.primaryLocationId) !== locationFilter) return false;
      if (areaFilter && String(person.areaId) !== areaFilter) return false;
      if (statusFilter === "active" && !person.active) return false;
      if (statusFilter === "inactive" && person.active) return false;
      return true;
    });
  }, [staff, search, locationFilter, areaFilter, statusFilter]);

  function openNew() {
    setError(null);
    setStatusMessage(null);
    setForm(blankForm(locations, areas));
    setEditing({ mode: "new" });
  }

  function openEdit(person: StaffRecord) {
    setError(null);
    setStatusMessage(null);
    setForm(formFromStaff(person));
    setEditing({ mode: "edit", id: person.id });
  }

  function updateField<K extends keyof StaffFormState>(key: K, value: StaffFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setError(null);
    setStatusMessage(null);

    const rate = Number(form.hourlyRate);
    const annualLeaveDays = Number(form.annualLeaveDays);
    const sickLeaveDays = Number(form.sickLeaveDays);
    if (!Number.isFinite(rate) || form.hourlyRate.trim() === "") {
      setError("Hourly rate must be a valid AUD amount.");
      return;
    }
    if (!Number.isFinite(annualLeaveDays) || !Number.isFinite(sickLeaveDays)) {
      setError("Leave balances must be numbers.");
      return;
    }

    const payload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      preferredName: form.preferredName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      employmentType: form.employmentType,
      startDate: form.startDate,
      primaryLocationId: Number(form.primaryLocationId),
      areaId: Number(form.areaId),
      hourlyRateCents: Math.round(rate * 100),
      annualLeaveDays: Math.round(annualLeaveDays),
      sickLeaveDays: Math.round(sickLeaveDays),
      role: form.role,
    };

    busyRef.current = true;
    setBusy(true);
    try {
      const response = await fetch(
        editing.mode === "new" ? "/api/staff" : `/api/staff/${editing.id}`,
        {
          method: editing.mode === "new" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = (await response.json()) as { staff?: StaffRecord; error?: string };
      if (!response.ok || !data.staff) {
        setError(data.error ?? "Could not save staff member.");
        return;
      }
      const saved = data.staff;
      mutationVersionRef.current += 1;
      setStaff((current) =>
        editing.mode === "new"
          ? [...current, saved]
          : current.map((item) => (item.id === saved.id ? saved : item)),
      );
      setEditing(null);
      setStatusMessage("Staff member saved.");
    } catch {
      setError("Network error: could not save staff member right now. Check your connection.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function toggleActive(person: StaffRecord) {
    setError(null);
    setStatusMessage(null);
    if (person.active) {
      // Let the click event finish before the native prompt blocks the UI thread.
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 0);
      });
      const confirmed = window.confirm(
        `Deactivate ${formatPersonName(person.firstName, person.lastName)}? They will no longer be able to sign in.`,
      );
      if (!confirmed) return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const response = await fetch(`/api/staff/${person.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !person.active }),
      });
      const data = (await response.json()) as { staff?: StaffRecord; error?: string };
      if (!response.ok || !data.staff) {
        setError(data.error ?? "Could not update staff status.");
        return;
      }
      const saved = data.staff;
      mutationVersionRef.current += 1;
      setStaff((current) => current.map((item) => (item.id === saved.id ? saved : item)));
      setStatusMessage(
        saved.active ? "Staff member reactivated." : "Staff member deactivated.",
      );
    } catch {
      setError("Network error: could not update staff status right now. Check your connection.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const editingStaff =
    editing?.mode === "edit"
      ? staff.find((person) => person.id === editing.id) ?? null
      : null;
  const assignedCategoryName = editingStaff?.payCategoryName ?? null;

  return (
    <div className="hl-page" data-testid="deputy-staff">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">People</span>
          <h1>Staff</h1>
          <p className="hl-subtitle">Directory, employment details, pay rates and access.</p>
        </div>
        <button type="button" className="hl-btn hl-btn-primary" onClick={openNew}>
          Add staff
        </button>
      </div>

      {error ? (
        <p className="hl-alert" role="alert">
          {error}
        </p>
      ) : null}
      {statusMessage ? (
        <p className="hl-success" role="status">
          {statusMessage}
        </p>
      ) : null}

      {isMobile ? (
        <div className="hl-staff-mobile-actions">
          <button type="button" className="hl-btn hl-btn-primary" onClick={openNew}>
            Add staff
          </button>
        </div>
      ) : null}

      {editing ? (
        <section className="hl-card" aria-labelledby="staff-form-title">
          <h2 id="staff-form-title" className="hl-card-title">
            {editing.mode === "new" ? "Add staff" : "Edit staff"}
          </h2>
          <form className="hl-stack" onSubmit={handleSave}>
            <div className="hl-form-grid">
              <div className="hl-field">
                <label className="hl-label" htmlFor="staff-first-name">
                  First name
                </label>
                <input
                  id="staff-first-name"
                  className="hl-input"
                  value={form.firstName}
                  onChange={(event) => updateField("firstName", event.target.value)}
                />
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="staff-last-name">
                  Last name
                </label>
                <input
                  id="staff-last-name"
                  className="hl-input"
                  value={form.lastName}
                  onChange={(event) => updateField("lastName", event.target.value)}
                />
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="staff-preferred-name">
                  Preferred name
                </label>
                <input
                  id="staff-preferred-name"
                  className="hl-input"
                  value={form.preferredName}
                  onChange={(event) => updateField("preferredName", event.target.value)}
                />
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="staff-email">
                  Email
                </label>
                <input
                  id="staff-email"
                  type="email"
                  className="hl-input"
                  value={form.email}
                  onChange={(event) => updateField("email", event.target.value)}
                />
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="staff-phone">
                  Phone
                </label>
                <input
                  id="staff-phone"
                  className="hl-input"
                  value={form.phone}
                  onChange={(event) => updateField("phone", event.target.value)}
                />
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="staff-employment-type">
                  Employment type
                </label>
                <select
                  id="staff-employment-type"
                  className="hl-input"
                  value={form.employmentType}
                  onChange={(event) => updateField("employmentType", event.target.value)}
                >
                  <option value="full-time">full-time</option>
                  <option value="part-time">part-time</option>
                  <option value="casual">casual</option>
                </select>
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="staff-start-date">
                  Start date
                </label>
                <input
                  id="staff-start-date"
                  type="date"
                  className="hl-input"
                  value={form.startDate}
                  onChange={(event) => updateField("startDate", event.target.value)}
                />
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="staff-primary-location">
                  Primary location
                </label>
                <select
                  id="staff-primary-location"
                  className="hl-input"
                  value={form.primaryLocationId}
                  onChange={(event) => updateField("primaryLocationId", event.target.value)}
                >
                  {locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="staff-area">
                  Area
                </label>
                <select
                  id="staff-area"
                  className="hl-input"
                  value={form.areaId}
                  onChange={(event) => updateField("areaId", event.target.value)}
                >
                  {areas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="staff-hourly-rate">
                  Hourly rate (AUD)
                </label>
                <input
                  id="staff-hourly-rate"
                  inputMode="decimal"
                  className="hl-input"
                  value={form.hourlyRate}
                  onChange={(event) => updateField("hourlyRate", event.target.value)}
                  disabled={Boolean(assignedCategoryName)}
                  readOnly={Boolean(assignedCategoryName)}
                />
                {assignedCategoryName ? (
                  <div className="hl-staff-rate-category">
                    <span className="hl-meta hl-muted" data-testid="staff-assigned-category">
                      Assigned pay category: <strong>{assignedCategoryName}</strong>
                    </span>
                    <span className="hl-meta hl-muted" data-testid="staff-rate-category-guidance">
                      Hourly rate is controlled by category {assignedCategoryName}. Edit the pay
                      category or unassign the employee to change this rate.
                    </span>
                  </div>
                ) : null}
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="staff-annual-leave">
                  Annual leave balance (days)
                </label>
                <input
                  id="staff-annual-leave"
                  type="number"
                  min={0}
                  className="hl-input"
                  value={form.annualLeaveDays}
                  onChange={(event) => updateField("annualLeaveDays", event.target.value)}
                />
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="staff-sick-leave">
                  Sick leave balance (days)
                </label>
                <input
                  id="staff-sick-leave"
                  type="number"
                  min={0}
                  className="hl-input"
                  value={form.sickLeaveDays}
                  onChange={(event) => updateField("sickLeaveDays", event.target.value)}
                />
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="staff-role">
                  Role
                </label>
                <select
                  id="staff-role"
                  className="hl-input"
                  value={form.role}
                  onChange={(event) => updateField("role", event.target.value)}
                >
                  <option value="employee">employee</option>
                  <option value="manager">manager</option>
                </select>
              </div>
            </div>
            <div className="hl-form-actions">
              <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
                Save
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                onClick={() => {
                  setEditing(null);
                  setError(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="hl-card" aria-labelledby="staff-directory-title">
        <h2 id="staff-directory-title" className="hl-card-title">
          Staff directory
        </h2>
        <div className="hl-form-grid">
          <div className="hl-field">
            <label className="hl-label" htmlFor="staff-search">
              Search staff
            </label>
            <input
              id="staff-search"
              type="search"
              className="hl-input"
              placeholder="Name or email"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="staff-filter-location">
              Filter by location
            </label>
            <select
              id="staff-filter-location"
              className="hl-input"
              value={locationFilter}
              onChange={(event) => setLocationFilter(event.target.value)}
            >
              <option value="">All locations</option>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="staff-filter-area">
              Filter by area
            </label>
            <select
              id="staff-filter-area"
              className="hl-input"
              value={areaFilter}
              onChange={(event) => setAreaFilter(event.target.value)}
            >
              <option value="">All areas</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </div>
          <div className="hl-field">
            <label className="hl-label" htmlFor="staff-filter-status">
              Filter by status
            </label>
            <select
              id="staff-filter-status"
              className="hl-input"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        <div className="hl-table-wrap hl-staff-table">
          <table className="hl-table">
            <thead>
              <tr>
                <th>Staff</th>
                <th>Email</th>
                <th>Role</th>
                <th>Area · Location</th>
                <th>Rate</th>
                <th>Category</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((person) => {
                const area = areas.find((item) => item.id === person.areaId);
                const location = locations.find((item) => item.id === person.primaryLocationId);
                return (
                  <tr key={person.id}>
                    <td>
                      <strong data-testid="staff-name">
                        {formatPersonName(person.firstName, person.lastName)}
                      </strong>
                    </td>
                    <td>{person.email}</td>
                    <td>{person.role === "manager" ? "Manager" : "Employee"}</td>
                    <td>
                      {area?.name ?? "—"} · {location?.name ?? "—"}
                    </td>
                    <td>A${(person.hourlyRateCents / 100).toFixed(2)}</td>
                    <td>
                      <span data-testid="staff-category">
                        {person.payCategoryName ?? "Unassigned"}
                      </span>
                    </td>
                    <td>
                      <span className={`hl-pill ${person.active ? "hl-pill-approved" : "hl-pill-neutral"}`}>
                        {person.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <div className="hl-row">
                        <button
                          type="button"
                          className="hl-btn hl-btn-secondary hl-btn-small"
                          onClick={() => openEdit(person)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className={`hl-btn hl-btn-small ${person.active ? "hl-btn-danger" : "hl-btn-mint"}`}
                          onClick={() => void toggleActive(person)}
                          disabled={busy}
                        >
                          {person.active ? "Deactivate" : "Reactivate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <span className="hl-meta hl-muted">No staff match these filters.</span>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        {isMobile ? (
        <div className="hl-staff-cards">
          {filtered.map((person) => {
            const area = areas.find((item) => item.id === person.areaId);
            const location = locations.find((item) => item.id === person.primaryLocationId);
            return (
              <article
                key={person.id}
                className="dep-card hl-staff-card"
                data-testid="staff-card"
                data-staff-id={person.id}
                data-active={person.active ? "true" : "false"}
              >
                <div className="hl-staff-card-head">
                  <div className="hl-staff-card-copy">
                    <strong data-testid="staff-name">
                      {formatPersonName(person.firstName, person.lastName)}
                    </strong>
                    <span>{person.email}</span>
                  </div>
                  <span
                    className={`dep-status-pill ${
                      person.active ? "dep-status-approved" : "dep-status-unavailable"
                    }`}
                  >
                    {person.active ? "Active" : "Inactive"}
                  </span>
                </div>
                <div className="hl-staff-card-meta">
                  <span>{person.role === "manager" ? "Manager" : "Employee"}</span>
                  <span>
                    {area?.name ?? "—"} · {location?.name ?? "—"}
                  </span>
                  <strong>A${(person.hourlyRateCents / 100).toFixed(2)}</strong>
                  <span data-testid="staff-category">
                    {person.payCategoryName ?? "Unassigned"}
                  </span>
                </div>
                <div className="hl-staff-card-actions">
                  <button
                    type="button"
                    className="hl-btn hl-btn-secondary hl-btn-small"
                    onClick={() => openEdit(person)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className={`hl-btn hl-btn-small ${person.active ? "hl-btn-danger" : "hl-btn-mint"}`}
                    onClick={() => void toggleActive(person)}
                    disabled={busy}
                  >
                    {person.active ? "Deactivate" : "Reactivate"}
                  </button>
                </div>
              </article>
            );
          })}
          {filtered.length === 0 ? (
            <p className="hl-empty-note">No staff match these filters.</p>
          ) : null}
        </div>
        ) : null}
      </section>
    </div>
  );
}
