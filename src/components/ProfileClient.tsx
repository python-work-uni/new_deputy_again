"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { formatPersonName } from "@/lib/names";
import type { StaffRecord } from "@/lib/store";

const PROFILE_EMAIL_SUFFIX = "@digipark.com.au";
const EMAIL_LOCAL_PART_PATTERN = /^[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*$/;

type ConfirmAction = "profile" | "password" | "email" | null;

function localPartFromEmail(email: string): string {
  const at = email.indexOf("@");
  return at >= 0 ? email.slice(0, at) : email;
}

type ClientProfile = Omit<StaffRecord, "hourlyRateCents"> & { hourlyRateCents?: number };

export function ProfileClient({ initialProfile }: { initialProfile: ClientProfile }) {
  const router = useRouter();
  const [profile, setProfile] = useState<ClientProfile>(initialProfile);
  const [preferredName, setPreferredName] = useState(initialProfile.preferredName);
  const [phone, setPhone] = useState(initialProfile.phone);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [emailLocal, setEmailLocal] = useState(() => localPartFromEmail(initialProfile.email));
  const [emailCurrentPassword, setEmailCurrentPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  useEffect(() => {
    function handleTopbarSave() {
      if (window.matchMedia("(max-width: 767px)").matches) {
        setProfileError(null);
        setProfileSaved(false);
        setConfirmAction("profile");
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
      const data = (await response.json()) as { profile?: ClientProfile; error?: string };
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
      setConfirmAction("profile");
      return;
    }
    await commitProfile();
  }

  function requestPasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    setConfirmAction("password");
  }

  async function commitPasswordChange() {
    setPasswordError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setPasswordError(data.error ?? "Could not change password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      router.replace("/login");
    } catch {
      setPasswordError("Network error: could not change password right now. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  function requestEmailChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailError(null);
    const local = emailLocal;
    if (
      local.length < 1 ||
      local.length > 64 ||
      !EMAIL_LOCAL_PART_PATTERN.test(local)
    ) {
      setEmailError(
        "Enter a valid local part for your sign-in email; it must end in @digipark.com.au.",
      );
      return;
    }
    setConfirmAction("email");
  }

  async function commitEmailChange() {
    setEmailError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/profile/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: emailCurrentPassword,
          email: `${emailLocal.toLowerCase()}${PROFILE_EMAIL_SUFFIX}`,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setEmailError(data.error ?? "Could not change sign-in email.");
        return;
      }
      setEmailCurrentPassword("");
      router.replace("/login");
    } catch {
      setEmailError(
        "Network error: could not change sign-in email right now. Check your connection.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirmPendingAction() {
    const action = confirmAction;
    setConfirmAction(null);
    if (action === "profile") {
      await commitProfile();
      return;
    }
    if (action === "password") {
      await commitPasswordChange();
      return;
    }
    if (action === "email") {
      await commitEmailChange();
    }
  }

  const dialogLabel =
    confirmAction === "profile"
      ? "Edit Profile"
      : confirmAction === "password"
        ? "Change password"
        : confirmAction === "email"
          ? "Change sign-in email"
          : "";

  return (
    <div className="hl-stack" data-testid="deputy-profile">
      <section className="hl-card" aria-labelledby="profile-details-title">
        <h2 id="profile-details-title" className="hl-card-title">
          Your details
        </h2>
        <div className="hl-form-grid">
          <div>
            <span className="hl-label">Name</span>
            <span data-testid="profile-display-name">
              {formatPersonName(profile.firstName, profile.lastName)}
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
          {typeof profile.hourlyRateCents === "number" ? (
            <div>
              <span className="hl-label">Base rate</span>
              <span>A${(profile.hourlyRateCents / 100).toFixed(2)} / hour</span>
            </div>
          ) : null}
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

      <section className="hl-card" aria-labelledby="profile-email-title">
        <h2 id="profile-email-title" className="hl-card-title">
          Change sign-in email
        </h2>
        <form
          className="hl-stack"
          data-testid="profile-email-form"
          onSubmit={requestEmailChange}
        >
          <div className="hl-form-grid">
            <div className="hl-field">
              <label className="hl-label" htmlFor="profile-email-local">
                New sign-in email
              </label>
              <div className="hl-email-local">
                <input
                  id="profile-email-local"
                  type="text"
                  inputMode="email"
                  autoComplete="username"
                  className="hl-input"
                  value={emailLocal}
                  onChange={(event) => setEmailLocal(event.target.value)}
                  maxLength={64}
                />
                <span className="hl-email-domain" data-testid="profile-email-domain">
                  {PROFILE_EMAIL_SUFFIX}
                </span>
              </div>
              <p className="hl-meta hl-muted">
                Sign-in emails use the fixed @digipark.com.au domain — enter only the part
                before @digipark.com.au.
              </p>
            </div>
            <div className="hl-field">
              <label className="hl-label" htmlFor="profile-email-current-password">
                Confirm current password
              </label>
              <input
                id="profile-email-current-password"
                type="password"
                autoComplete="current-password"
                className="hl-input"
                value={emailCurrentPassword}
                onChange={(event) => setEmailCurrentPassword(event.target.value)}
              />
            </div>
          </div>
          {emailError ? (
            <p className="hl-alert" role="alert">
              {emailError}
            </p>
          ) : null}
          <div className="hl-form-actions">
            <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
              Change sign-in email
            </button>
          </div>
        </form>
      </section>

      <section className="hl-card" aria-labelledby="profile-password-title">
        <h2 id="profile-password-title" className="hl-card-title">
          Change password
        </h2>
        <form className="hl-stack" onSubmit={requestPasswordChange}>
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
          <div className="hl-form-actions">
            <button type="submit" className="hl-btn hl-btn-primary" disabled={busy}>
              Change password
            </button>
          </div>
        </form>
      </section>

      {confirmAction ? (
        <div className="dep-confirm-scrim" role="dialog" aria-modal="true" aria-label={dialogLabel}>
          <div className="dep-confirm-dialog">
            {confirmAction === "profile" ? (
              <>
                <h2>Edit Profile</h2>
                <p>Your changes will apply to all businesses you&apos;re connected to.</p>
                <div className="dep-confirm-actions">
                  <button
                    type="button"
                    className="dep-confirm-cancel"
                    onClick={() => setConfirmAction(null)}
                  >
                    CANCEL
                  </button>
                  <button
                    type="button"
                    className="dep-confirm-save"
                    disabled={busy}
                    onClick={() => void confirmPendingAction()}
                  >
                    SAVE CHANGES
                  </button>
                </div>
              </>
            ) : confirmAction === "password" ? (
              <>
                <h2>Change password</h2>
                <p>
                  Changing your password signs you out of all active sessions on every device.
                  You will need to sign in again with your new password.
                </p>
                <div className="dep-confirm-actions">
                  <button
                    type="button"
                    className="dep-confirm-cancel"
                    onClick={() => setConfirmAction(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="dep-confirm-save"
                    disabled={busy}
                    onClick={() => void confirmPendingAction()}
                  >
                    Confirm
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2>Change sign-in email</h2>
                <p>
                  Changing your sign-in email signs you out of all active sessions on every
                  device. You will need to sign in again with your new email address.
                </p>
                <div className="dep-confirm-actions">
                  <button
                    type="button"
                    className="dep-confirm-cancel"
                    onClick={() => setConfirmAction(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="dep-confirm-save"
                    disabled={busy}
                    onClick={() => void confirmPendingAction()}
                  >
                    Confirm
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
