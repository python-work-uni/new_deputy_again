"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Modal } from "@/components/Modal";
import { formatPersonName } from "@/lib/names";
import type { PayCategory } from "@/lib/pay-categories-store";
import type { StaffRecord } from "@/lib/store";

type FormMode = { mode: "new" } | { mode: "edit"; id: number };

interface CategoryFormState {
  name: string;
  normal: string;
  sunday: string;
  publicHoliday: string;
}

const EMPTY_FORM: CategoryFormState = {
  name: "",
  normal: "",
  sunday: "",
  publicHoliday: "",
};

function formatHourlyRate(cents: number): string {
  const safe = Math.max(0, Math.trunc(Number(cents) || 0));
  const whole = Math.floor(safe / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fraction = String(safe % 100).padStart(2, "0");
  return `$${whole}.${fraction}/hr`;
}

function parseDollarsToCents(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const [wholePart, fractionPart = ""] = text.split(".");
  const whole = Number(wholePart);
  const fraction = Number((fractionPart + "00").slice(0, 2));
  const cents = whole * 100 + fraction;
  if (!Number.isSafeInteger(cents) || cents < 0) return null;
  return cents;
}

function formFromCategory(category: PayCategory): CategoryFormState {
  return {
    name: category.name,
    normal: (category.normalRateCents / 100).toFixed(2),
    sunday: (category.sundayRateCents / 100).toFixed(2),
    publicHoliday: (category.publicHolidayRateCents / 100).toFixed(2),
  };
}

export function PayCategoriesClient({
  initialCategories,
  initialStaff,
}: {
  initialCategories: PayCategory[];
  initialStaff: StaffRecord[];
}) {
  const [categories, setCategories] = useState<PayCategory[]>(initialCategories);
  const [staff, setStaff] = useState<StaffRecord[]>(initialStaff);
  const [formMode, setFormMode] = useState<FormMode | null>(null);
  const [form, setForm] = useState<CategoryFormState>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<PayCategory | null>(null);
  const [replacementChoice, setReplacementChoice] = useState("");
  const [assignTargetId, setAssignTargetId] = useState<number | null>(null);
  const [assignChecked, setAssignChecked] = useState<Set<number>>(new Set());
  const [pageError, setPageError] = useState<string | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const orderedCategories = useMemo(
    () => [...categories].sort((a, b) => a.id - b.id),
    [categories],
  );
  const orderedStaff = useMemo(
    () => [...staff].sort((a, b) => a.id - b.id),
    [staff],
  );

  async function refreshData(): Promise<void> {
    try {
      const [categoriesResponse, staffResponse] = await Promise.all([
        fetch("/api/pay-categories", { cache: "no-store" }),
        fetch("/api/staff", { cache: "no-store" }),
      ]);
      if (categoriesResponse.ok) {
        const data = (await categoriesResponse.json().catch(() => ({}))) as {
          payCategories?: PayCategory[];
        };
        if (Array.isArray(data.payCategories)) setCategories(data.payCategories);
      }
      if (staffResponse.ok) {
        const data = (await staffResponse.json().catch(() => ({}))) as {
          staff?: StaffRecord[];
        };
        if (Array.isArray(data.staff)) setStaff(data.staff);
      }
    } catch {
      // Keep the last known server state when a background refresh fails.
    }
  }

  function openCreateForm() {
    setPageError(null);
    setStatusMessage(null);
    setFormMode({ mode: "new" });
    setForm(EMPTY_FORM);
  }

  function openEditForm(category: PayCategory) {
    setPageError(null);
    setStatusMessage(null);
    setFormMode({ mode: "edit", id: category.id });
    setForm(formFromCategory(category));
  }

  function closeForm() {
    setFormMode(null);
    setPageError(null);
  }

  function updateFormField<K extends keyof CategoryFormState>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSaveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!formMode) return;
    setPageError(null);
    setStatusMessage(null);
    const name = form.name.trim();
    const normalRateCents = parseDollarsToCents(form.normal);
    const sundayRateCents = parseDollarsToCents(form.sunday);
    const publicHolidayRateCents = parseDollarsToCents(form.publicHoliday);
    if (name.length === 0) {
      setPageError("Category name is required.");
      return;
    }
    if (normalRateCents === null) {
      setPageError("Normal rate must be a valid non-negative AUD amount.");
      return;
    }
    if (sundayRateCents === null) {
      setPageError("Sunday rate must be a valid non-negative AUD amount.");
      return;
    }
    if (publicHolidayRateCents === null) {
      setPageError("Public holiday rate must be a valid non-negative AUD amount.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(
        formMode.mode === "new"
          ? "/api/pay-categories"
          : `/api/pay-categories/${formMode.id}`,
        {
          method: formMode.mode === "new" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            normalRateCents,
            sundayRateCents,
            publicHolidayRateCents,
          }),
        },
      );
      const data = (await response.json().catch(() => ({}))) as {
        payCategory?: PayCategory;
        error?: string;
      };
      if (!response.ok || !data.payCategory) {
        setPageError(data.error ?? "Could not save pay category.");
        return;
      }
      await refreshData();
      setFormMode(null);
      setStatusMessage(
        formMode.mode === "new" ? "Pay category saved." : "Pay category updated.",
      );
    } catch {
      setPageError("Network error: could not save pay category right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  function openAssignPanel(category: PayCategory) {
    setPageError(null);
    setStatusMessage(null);
    setAssignTargetId(category.id);
    setAssignChecked(
      new Set(
        staff
          .filter((person) => person.payCategoryId === category.id)
          .map((person) => person.id),
      ),
    );
  }

  function closeAssignPanel() {
    setAssignTargetId(null);
    setPageError(null);
  }

  function toggleAssign(employeeId: number, checked: boolean) {
    setAssignChecked((current) => {
      const next = new Set(current);
      if (checked) next.add(employeeId);
      else next.delete(employeeId);
      return next;
    });
  }

  async function saveAssignments(categoryId: number) {
    setPageError(null);
    setStatusMessage(null);
    const employeeIds = Array.from(assignChecked).sort((a, b) => a - b);
    setBusy(true);
    try {
      const response = await fetch(`/api/pay-categories/${categoryId}/employees`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeIds }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        payCategory?: PayCategory;
        employeeIds?: number[];
        error?: string;
      };
      if (!response.ok || !data.payCategory) {
        setPageError(data.error ?? "Could not save employee assignments.");
        return;
      }
      await refreshData();
      setAssignTargetId(null);
      setStatusMessage("Assignments saved.");
    } catch {
      setPageError(
        "Network error: could not save employee assignments right now. Check your connection.",
      );
    } finally {
      setBusy(false);
    }
  }

  function openDeleteDialog(category: PayCategory) {
    setPageError(null);
    setStatusMessage(null);
    setDialogError(null);
    setReplacementChoice("");
    setDeleteTarget(category);
  }

  function closeDeleteDialog() {
    setDeleteTarget(null);
    setDialogError(null);
    setReplacementChoice("");
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const inUse = deleteTarget.assignedEmployeeCount > 0;
    if (inUse && replacementChoice === "") return;
    setDialogError(null);
    setBusy(true);
    try {
      let query = "";
      if (inUse) {
        query =
          replacementChoice === "unassign"
            ? "?unassignEmployees=true"
            : `?replacementCategoryId=${encodeURIComponent(replacementChoice)}`;
      }
      const response = await fetch(`/api/pay-categories/${deleteTarget.id}${query}`, {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setDialogError(data.error ?? "Could not delete pay category.");
        return;
      }
      await refreshData();
      setDeleteTarget(null);
      setDialogError(null);
      setStatusMessage("Pay category deleted.");
    } catch {
      setDialogError(
        "Network error: could not delete pay category right now. Check your connection.",
      );
    } finally {
      setBusy(false);
    }
  }

  const deleteOthers = deleteTarget
    ? orderedCategories.filter((category) => category.id !== deleteTarget.id)
    : [];

  return (
    <div className="hl-page hl-paycategories-page" data-testid="pay-categories-page">
      <div className="hl-page-head">
        <div className="hl-page-head-copy">
          <span className="hl-page-kicker">People</span>
          <h1>Pay Categories</h1>
          <p className="hl-subtitle">
            Manage hourly rate categories, assign staff and keep roster costs and payroll in sync.
          </p>
        </div>
        <button
          type="button"
          className="hl-btn hl-btn-primary"
          onClick={openCreateForm}
        >
          Add pay category
        </button>
      </div>

      <div className="hl-paycat-mobile-actions">
        <button
          type="button"
          className="hl-btn hl-btn-primary"
          onClick={openCreateForm}
        >
          Add pay category
        </button>
      </div>

      {pageError ? (
        <p className="hl-alert" role="alert">
          {pageError}
        </p>
      ) : null}
      {statusMessage ? (
        <p className="hl-success" role="status">
          {statusMessage}
        </p>
      ) : null}

      {formMode ? (
        <section className="hl-card" aria-labelledby="pay-category-form-title">
          <h2 id="pay-category-form-title" className="hl-card-title">
            {formMode.mode === "new"
              ? "Add pay category"
              : `Edit pay category — ${
                  categories.find((category) => category.id === formMode.id)?.name ?? ""
                }`}
          </h2>
          <form
            className="hl-stack"
            data-testid="pay-category-form"
            onSubmit={(event) => void handleSaveCategory(event)}
            noValidate
          >
            <div className="hl-form-grid">
              <div className="hl-field">
                <label className="hl-label" htmlFor="pay-category-name">
                  Name
                </label>
                <input
                  id="pay-category-name"
                  className="hl-input"
                  value={form.name}
                  onChange={(event) => updateFormField("name", event.target.value)}
                  maxLength={120}
                />
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="pay-category-normal-rate">
                  Normal rate (AUD/hr)
                </label>
                <input
                  id="pay-category-normal-rate"
                  inputMode="decimal"
                  className="hl-input"
                  value={form.normal}
                  onChange={(event) => updateFormField("normal", event.target.value)}
                />
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="pay-category-sunday-rate">
                  Sunday rate (AUD/hr)
                </label>
                <input
                  id="pay-category-sunday-rate"
                  inputMode="decimal"
                  className="hl-input"
                  value={form.sunday}
                  onChange={(event) => updateFormField("sunday", event.target.value)}
                />
              </div>
              <div className="hl-field">
                <label className="hl-label" htmlFor="pay-category-public-holiday-rate">
                  Public holiday rate (AUD/hr)
                </label>
                <input
                  id="pay-category-public-holiday-rate"
                  inputMode="decimal"
                  className="hl-input"
                  value={form.publicHoliday}
                  onChange={(event) => updateFormField("publicHoliday", event.target.value)}
                />
              </div>
            </div>
            <div className="hl-form-actions">
              <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
                Save category
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                onClick={closeForm}
                disabled={busy}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="hl-card" aria-labelledby="pay-categories-list-title">
        <h2 id="pay-categories-list-title" className="hl-card-title">
          Pay categories
        </h2>
        <ul className="hl-paycat-list" data-testid="pay-categories-list">
          {orderedCategories.map((category) => {
            const assignOpen = assignTargetId === category.id;
            return (
              <li
                key={category.id}
                className="hl-paycat-row"
                data-testid="pay-category-row"
                data-category-id={category.id}
                data-category-name={category.name}
              >
                <div className="hl-paycat-row-head">
                  <strong className="hl-paycat-name" data-testid="pay-category-name">
                    {category.name}
                  </strong>
                  <span
                    className="hl-paycat-count hl-pill hl-pill-neutral"
                    data-testid="pay-category-assigned-count"
                  >
                    {category.assignedEmployeeCount} assigned
                  </span>
                </div>
                <dl className="hl-paycat-rates">
                  <div className="hl-paycat-rate">
                    <dt>Normal</dt>
                    <dd data-testid="pay-category-normal-rate">
                      {formatHourlyRate(category.normalRateCents)}
                    </dd>
                  </div>
                  <div className="hl-paycat-rate">
                    <dt>Sunday</dt>
                    <dd data-testid="pay-category-sunday-rate">
                      {formatHourlyRate(category.sundayRateCents)}
                    </dd>
                  </div>
                  <div className="hl-paycat-rate">
                    <dt>Public holiday</dt>
                    <dd data-testid="pay-category-public-holiday-rate">
                      {formatHourlyRate(category.publicHolidayRateCents)}
                    </dd>
                  </div>
                </dl>
                <div className="hl-paycat-actions">
                  <button
                    type="button"
                    className="hl-btn hl-btn-secondary hl-btn-small"
                    aria-label={`Edit ${category.name}`}
                    onClick={() => openEditForm(category)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="hl-btn hl-btn-secondary hl-btn-small"
                    aria-label={`Assign employees to ${category.name}`}
                    onClick={() => openAssignPanel(category)}
                    aria-expanded={assignOpen}
                  >
                    Assign employees
                  </button>
                  <button
                    type="button"
                    className="hl-btn hl-btn-danger hl-btn-small"
                    aria-label={`Delete ${category.name}`}
                    onClick={() => openDeleteDialog(category)}
                  >
                    Delete
                  </button>
                </div>

                {assignOpen ? (
                  <section
                    className="hl-paycat-assign"
                    data-testid="mass-assignment-panel"
                    data-category-id={category.id}
                    aria-label={`Assign employees to ${category.name}`}
                  >
                    <div className="hl-paycat-assign-head">
                      <h3>Assign employees to {category.name}</h3>
                      <p className="hl-meta hl-muted">
                        Tick staff to include them. Unticked staff are left unassigned from this
                        category.
                      </p>
                    </div>
                    <div
                      className="hl-paycat-assign-list"
                      data-testid="mass-assignment-list"
                    >
                      {orderedStaff.map((person) => {
                        const fullName = formatPersonName(
                          person.firstName,
                          person.lastName,
                        ).trim();
                        const label = `Assign ${fullName} (${person.email})`;
                        return (
                          <label
                            key={person.id}
                            className="hl-paycat-assign-row"
                            data-testid="mass-assignment-row"
                            data-employee-id={person.id}
                          >
                            <input
                              type="checkbox"
                              data-testid="assign-employee-checkbox"
                              aria-label={label}
                              checked={assignChecked.has(person.id)}
                              onChange={(event) =>
                                toggleAssign(person.id, event.target.checked)
                              }
                            />
                            <span className="hl-paycat-assign-copy">
                              <span
                                className="hl-paycat-assign-name"
                                data-testid="mass-assignment-employee"
                              >
                                {fullName}
                              </span>
                              <span
                                className="hl-paycat-assign-email"
                                data-testid="mass-assignment-email"
                              >
                                {person.email}
                              </span>
                              <span className="hl-meta hl-muted">
                                Current:{" "}
                                <span data-testid="mass-assignment-current-category">
                                  {person.payCategoryName ?? "Unassigned"}
                                </span>
                              </span>
                            </span>
                          </label>
                        );
                      })}
                      {orderedStaff.length === 0 ? (
                        <p className="hl-empty-note">No staff found.</p>
                      ) : null}
                    </div>
                    <div className="hl-form-actions">
                      <button
                        type="button"
                        className="hl-btn hl-btn-primary"
                        onClick={() => void saveAssignments(category.id)}
                        disabled={busy}
                      >
                        Save assignments
                      </button>
                      <button
                        type="button"
                        className="hl-btn hl-btn-secondary"
                        onClick={closeAssignPanel}
                        disabled={busy}
                      >
                        Cancel
                      </button>
                    </div>
                  </section>
                ) : null}
              </li>
            );
          })}
          {orderedCategories.length === 0 ? (
            <li className="hl-empty-note">No pay categories yet.</li>
          ) : null}
        </ul>
      </section>

      {deleteTarget ? (
        <Modal
          title={`Delete ${deleteTarget.name}`}
          onClose={closeDeleteDialog}
          testId="delete-pay-category-dialog"
        >
          <div className="hl-stack">
            {dialogError ? (
              <div className="hl-alert" role="alert">
                {dialogError}
              </div>
            ) : null}
            <div className="hl-dialog-section">
              <strong>{deleteTarget.name}</strong>
              <span data-testid="delete-affected-count">
                {deleteTarget.assignedEmployeeCount} assigned{" "}
                {deleteTarget.assignedEmployeeCount === 1 ? "employee" : "employees"}
              </span>
            </div>
            {deleteTarget.assignedEmployeeCount > 0 ? (
              <div className="hl-field">
                <label className="hl-label" htmlFor="pay-category-delete-replacement">
                  Replacement category
                </label>
                <select
                  id="pay-category-delete-replacement"
                  className="hl-input"
                  value={replacementChoice}
                  onChange={(event) => setReplacementChoice(event.target.value)}
                >
                  <option value="">Select replacement category</option>
                  {deleteOthers.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                  <option value="unassign">Leave employees unassigned</option>
                </select>
              </div>
            ) : null}
            <div className="hl-form-actions">
              <button
                type="button"
                className="hl-btn hl-btn-danger"
                data-testid="confirm-delete-category"
                disabled={
                  busy ||
                  (deleteTarget.assignedEmployeeCount > 0 && replacementChoice === "")
                }
                onClick={() => void confirmDelete()}
              >
                Delete category
              </button>
              <button
                type="button"
                className="hl-btn hl-btn-secondary"
                onClick={closeDeleteDialog}
                disabled={busy}
              >
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
