"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { StaffRecord } from "@/lib/store";

export function ProfileClient({ initialProfile }: { initialProfile: StaffRecord }) {
  const [profile, setProfile] = useState(initialProfile);
  const [preferredName, setPreferredName] = useState(initialProfile.preferredName);
  const [phone, setPhone] = useState(initialProfile.phone);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    function handleTopbarSave() {
      if (window.matchMedia("(max-width: 767px)").matches) {
        setProfileError(null);
        setProfileSaved(false);
        setConfirmOpen(true);
      } else {
        document.querySelector<HTMLFormElement>(".hl-profile-form")?.requestSubmit();
      }
    }
    window.addEventListener("harbourline:profile-save", handleTopbarSave);
    return () => window.removeEventListener("harbourline:profile-save", handleTopbarSave);
  }, []);

  async function commitProfile() {
    setProfileError(null);
    setProfileSaved(false);
    setBusy(true);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredName, phone }),
      });
      const data = (await response.json()) as { profile?: StaffRecord; error?: string };
      if (!response.ok || !data.profile) {
        setProfileError(data.error ?? "Could not save profile.");
        return;
      }
      setProfile(data.profile);
      setPreferredName(data.profile.preferredName);
      setPhone(data.profile.phone);
      setProfileSaved(true);
    } catch {
      setProfileError("Network error: could not save profile right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      window.matchMedia("(max-width: 767px)").matches &&
      document.querySelector(".hl-app--employee")
    ) {
      setProfileError(null);
      setProfileSaved(false);
      setConfirmOpen(true);
      return;
    }
    await commitProfile();
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);
    setBusy(true);
    try {
      const response = await fetch("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setPasswordError(data.error ?? "Could not change password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setPasswordSaved(true);
    } catch {
      setPasswordError("Network error: could not change password right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hl-stack" data-testid="deputy-profile">
      <section className="hl-card" aria-labelledby="profile-details-title">
        <h2 id="profile-details-title" className="hl-card-title">
          Your details
        </h2>
        <div className="hl-form-grid">
          <div>
            <span className="hl-label">Name</span>
            <span>
              {profile.firstName} {profile.lastName}
            </span>
          </div>
          <div>
            <span className="hl-label">Email</span>
            <span>{profile.email}</span>
          </div>
          <div>
            <span className="hl-label">Role</span>
            <span>{profile.role === "manager" ? "Manager" : "Employee"}</span>
          </div>
          <div>
            <span className="hl-label">Employment type</span>
            <span>{profile.employmentType}</span>
          </div>
          <div>
            <span className="hl-label">Base rate</span>
            <span>A${(profile.hourlyRateCents / 100).toFixed(2)} / hour</span>
          </div>
          <div>
            <span className="hl-label">Leave balances</span>
            <span>
              {profile.annualLeaveDays} annual · {profile.sickLeaveDays} sick days
            </span>
          </div>
        </div>
      </section>

      <section className="hl-card" aria-labelledby="profile-edit-title">
        <h2 id="profile-edit-title" className="hl-card-title">
          Edit profile
        </h2>
        <form className="hl-stack hl-profile-form" onSubmit={saveProfile}>
          <div className="hl-form-grid">
            <div className="hl-field">
              <label className="hl-label" htmlFor="profile-preferred-name">
                Preferred name
              </label>
              <input
                id="profile-preferred-name"
                className="hl-input"
                value={preferredName}
                onChange={(event) => setPreferredName(event.target.value)}
                maxLength={120}
              />
            </div>
            <div className="hl-field">
              <label className="hl-label" htmlFor="profile-phone">
                Phone
              </label>
              <input
                id="profile-phone"
                className="hl-input"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                maxLength={40}
              />
            </div>
          </div>
          {profileError ? (
            <p className="hl-alert" role="alert">
              {profileError}
            </p>
          ) : null}
          {profileSaved ? (
            <p className="hl-success" role="status">
              Profile saved.
            </p>
          ) : null}
          <div className="hl-form-actions">
            <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
              Save profile
            </button>
          </div>
        </form>
      </section>

      <section className="hl-card" aria-labelledby="profile-password-title">
        <h2 id="profile-password-title" className="hl-card-title">
          Change password
        </h2>
        <form className="hl-stack" onSubmit={changePassword}>
          <div className="hl-form-grid">
            <div className="hl-field">
              <label className="hl-label" htmlFor="profile-current-password">
                Current password
              </label>
              <input
                id="profile-current-password"
                type="password"
                autoComplete="current-password"
                className="hl-input"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </div>
            <div className="hl-field">
              <label className="hl-label" htmlFor="profile-new-password">
                New password
              </label>
              <input
                id="profile-new-password"
                type="password"
                autoComplete="new-password"
                className="hl-input"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </div>
          </div>
          {passwordError ? (
            <p className="hl-alert" role="alert">
              {passwordError}
            </p>
          ) : null}
          {passwordSaved ? (
            <p className="hl-success" role="status">
              Password changed. Use your new password next time you sign in.
            </p>
          ) : null}
          <div className="hl-form-actions">
            <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
              Change password
            </button>
          </div>
        </form>
      </section>
      {confirmOpen ? (
        <div className="dep-confirm-scrim" role="dialog" aria-modal="true" aria-label="Edit Profile">
          <div className="dep-confirm-dialog">
            <h2>Edit Profile</h2>
            <p>Your changes will apply to all businesses you&apos;re connected to.</p>
            <div className="dep-confirm-actions">
              <button type="button" className="dep-confirm-cancel" onClick={() => setConfirmOpen(false)}>
                CANCEL
              </button>
              <button
                type="button"
                className="dep-confirm-save"
                disabled={busy}
                onClick={() => {
                  setConfirmOpen(false);
                  void commitProfile();
                }}
              >
                SAVE CHANGES
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
