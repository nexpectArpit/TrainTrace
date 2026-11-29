import React, { useEffect, useState } from "react";
import SlideOverDrawer from "./SlideOverDrawer";
import { request } from "../services/api";

function getInitials(user) {
  const source = (user?.name || user?.email || "U").trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function UserAvatar({ user, size = 36 }) {
  const [imgError, setImgError] = useState(false);
  if (user?.avatar_url && !imgError) {
    return (
      <img
        src={user.avatar_url}
        alt={user.name || "User avatar"}
        onError={() => setImgError(true)}
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          objectFit: "cover",
          flexShrink: 0,
          border: "1px solid var(--tt-border)",
        }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        flexShrink: 0,
        background: "linear-gradient(135deg, #075da8, #1683c9)",
        color: "#ffffff",
        fontSize: Math.max(11, Math.round(size * 0.38)),
        fontWeight: 700,
        letterSpacing: "0.02em",
      }}
    >
      {getInitials(user)}
    </span>
  );
}

export default function ProfileModal({
  open,
  onClose,
  user,
  onUserUpdated,
  onLogout,
}) {
  const [cloudStatus, setCloudStatus] = useState(null);
  const [profileName, setProfileName] = useState(user?.name || "");
  const [profileRole, setProfileRole] = useState(user?.role || "");
  const [profileBio, setProfileBio] = useState(user?.bio || "");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");
  const [token, setToken] = useState("");
  const [username, setUsername] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showKaggleHelp, setShowKaggleHelp] = useState(false);

  useEffect(() => {
    if (!open) return;
    setProfileName(user?.name || "");
    setProfileRole(user?.role || "");
    setProfileBio(user?.bio || "");
    setProfileMsg("");
    setMessage("");
    setError("");
    request("/cloud/status")
      .then((data) => setCloudStatus(data))
      .catch(() => setCloudStatus(null));
  }, [open]);

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    setProfileBusy(true);
    setProfileMsg("");
    try {
      const res = await request("/auth/profile", "PATCH", {
        name: profileName,
        role: profileRole,
        bio: profileBio,
      });
      onUserUpdated?.(res.user);
      setProfileMsg("Profile saved.");
    } catch (err) {
      setProfileMsg(err.message || "Failed to update profile.");
    } finally {
      setProfileBusy(false);
    }
  };

  const handleSaveKaggle = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const payload = token.trim()
        ? { token: token.trim() }
        : { username: username.trim(), key: key.trim() };
      const res = await request("/cloud/configure", "POST", payload);
      setMessage(
        res.message ||
          `Connected Kaggle account${res.username ? ` (@${res.username})` : ""}.`,
      );
      setToken("");
      setKey("");
      const updated = await request("/cloud/status");
      setCloudStatus(updated);
    } catch (err) {
      setError(err.message || "Failed to verify Kaggle credentials.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      title="Profile & Cloud Credentials"
      subtitle="Manage your TrainTrace account and optional Kaggle BYOK GPU key."
    >
      <div style={{ display: "grid", gap: "20px" }}>
        <section
          style={{
            padding: "16px",
            border: "1px solid var(--tt-border)",
            borderRadius: "10px",
            background: "var(--tt-canvas)",
          }}
        >
          <span className="section-kicker">ACCOUNT</span>
          <div
            style={{
              marginTop: "10px",
              display: "flex",
              alignItems: "center",
              gap: "12px",
            }}
          >
            <UserAvatar user={user} size={44} />
            <div style={{ display: "grid", gap: "2px", minWidth: 0 }}>
              <strong style={{ fontSize: "0.95rem" }}>
                {user?.name || "Researcher"}
              </strong>
              <span style={{ fontSize: "0.82rem", color: "var(--tt-muted)" }}>
                {user?.email}
              </span>
              <small style={{ fontSize: "0.74rem", color: "var(--tt-muted)" }}>
                Signed in via{" "}
                {user?.provider === "google" ? "Google OAuth" : "Email"}
              </small>
            </div>
          </div>
          <form
            onSubmit={handleSaveProfile}
            style={{ display: "grid", gap: "10px", marginTop: "14px" }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "10px",
              }}
            >
              <label className="field">
                <span>Display Name</span>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="Your name"
                />
              </label>
              <label className="field">
                <span>Role</span>
                <input
                  type="text"
                  value={profileRole}
                  onChange={(e) => setProfileRole(e.target.value)}
                  placeholder="e.g. ML Researcher"
                />
              </label>
            </div>
            <label className="field">
              <span>Bio</span>
              <textarea
                rows={2}
                value={profileBio}
                onChange={(e) => setProfileBio(e.target.value)}
                placeholder="Research focus or short bio..."
              />
            </label>
            {profileMsg && (
              <div className="notice" role="status">
                {profileMsg}
              </div>
            )}
            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
              <button type="submit" className="primary" disabled={profileBusy}>
                {profileBusy ? "Saving..." : "Save Profile"}
              </button>
              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLogout();
                  }}
                >
                  Sign out
                </button>
              )}
            </div>
          </form>
        </section>

        <section
          style={{
            padding: "16px",
            border: "1px solid var(--tt-border)",
            borderRadius: "10px",
            background: "var(--tt-canvas)",
          }}
        >
          <span className="section-kicker">KAGGLE CLOUD GPU (BYOK)</span>
          <p
            style={{
              margin: "6px 0 12px",
              fontSize: "0.8rem",
              color: "var(--tt-muted)",
              lineHeight: 1.5,
            }}
          >
            {cloudStatus?.authenticated
              ? `Connected as @${cloudStatus.username} (${cloudStatus.gpu_accelerator || "NVIDIA T4"}).`
              : "Add your Kaggle API token or username/key to run training jobs on free Kaggle T4 GPUs (30 hrs/week)."}
          </p>

          {message && (
            <div
              className="notice"
              role="status"
              style={{ marginBottom: "12px" }}
            >
              {message}
            </div>
          )}
          {error && (
            <div
              className="error"
              role="alert"
              style={{ marginBottom: "12px" }}
            >
              {error}
            </div>
          )}

          <form
            onSubmit={handleSaveKaggle}
            style={{ display: "grid", gap: "12px" }}
          >
            <label className="field">
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span>Kaggle API Token (KGAT_...)</span>
                <button
                  type="button"
                  aria-label="How to get your Kaggle API token"
                  aria-expanded={showKaggleHelp}
                  title="How to get your Kaggle API token"
                  onClick={() => setShowKaggleHelp((v) => !v)}
                  style={{
                    display: "inline-grid",
                    placeItems: "center",
                    width: "18px",
                    height: "18px",
                    minHeight: "18px",
                    padding: 0,
                    borderRadius: "50%",
                    border: "1px solid var(--tt-border)",
                    background: "transparent",
                    color: "var(--tt-muted)",
                    fontSize: "11px",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  i
                </button>
              </span>
              {showKaggleHelp && (
                <ol
                  style={{
                    margin: "4px 0 6px",
                    padding: "8px 12px 8px 26px",
                    borderRadius: "8px",
                    border: "1px solid var(--tt-border)",
                    background: "var(--tt-surface)",
                    fontSize: "0.76rem",
                    color: "var(--tt-muted)",
                    lineHeight: 1.55,
                  }}
                >
                  <li>
                    Sign in at <strong>kaggle.com</strong> &rarr; Profile &rarr;{" "}
                    <strong>Settings</strong>.
                  </li>
                  <li>
                    Under <strong>API</strong>, click{" "}
                    <strong>Create New Token</strong>.
                  </li>
                  <li>
                    Paste your <code>KGAT_...</code> token below (or{" "}
                    <code>username</code> + <code>key</code> from{" "}
                    <code>kaggle.json</code>).
                  </li>
                </ol>
              )}
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste KAGGLE_API_TOKEN"
              />
            </label>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "10px",
              }}
            >
              <label className="field">
                <span>Or Username</span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="kaggle_username"
                />
              </label>
              <label className="field">
                <span>Legacy Key</span>
                <input
                  type="password"
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder="KAGGLE_KEY"
                />
              </label>
            </div>
            <button
              type="submit"
              className="primary"
              disabled={
                busy || (!token.trim() && (!username.trim() || !key.trim()))
              }
            >
              {busy ? "Verifying..." : "Save & Verify Kaggle Key"}
            </button>
          </form>
        </section>
      </div>
    </SlideOverDrawer>
  );
}
