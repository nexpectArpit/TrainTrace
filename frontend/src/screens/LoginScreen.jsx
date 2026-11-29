import React, { useEffect, useState } from "react";
import { request } from "../services/api";
import "./LoginScreen.css";

export default function LoginScreen({
  googleConfigured = false,
  nextPath = "/dashboard/investigations",
  onSuccess,
  onBackHome,
}) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [googleHint, setGoogleHint] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authError = params.get("auth_error");
    if (authError) {
      setError(authError);
      params.delete("auth_error");
      const clean =
        window.location.pathname +
        (params.toString() ? `?${params.toString()}` : "");
      window.history.replaceState(null, "", clean);
    }
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setGoogleHint("");
    setBusy(true);
    try {
      const endpoint = mode === "register" ? "/auth/register" : "/auth/login";
      const payload =
        mode === "register" ? { email, password, name } : { email, password };
      const data = await request(endpoint, "POST", payload);
      onSuccess?.(data.user);
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleClick = () => {
    setError("");
    if (!googleConfigured) {
      setGoogleHint(
        "Google OAuth is wired and ready. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in traintrace/.env and restart the backend to enable.",
      );
      return;
    }
    const target = nextPath.startsWith("/dashboard")
      ? nextPath
      : "/dashboard/investigations";
    window.location.assign(
      `/api/v1/auth/google/start?next=${encodeURIComponent(target)}`,
    );
  };

  return (
    <div className="tt-auth-shell">
      <header className="tt-auth-header">
        <a
          href="/"
          className="tt-auth-brand"
          aria-label="TrainTrace home"
          onClick={(e) => {
            e.preventDefault();
            onBackHome?.();
          }}
        >
          <img src="/brand/traintrace-logo-dark.png" alt="TrainTrace" />
        </a>
        <a
          href="/"
          className="tt-auth-back"
          onClick={(e) => {
            e.preventDefault();
            onBackHome?.();
          }}
        >
          &larr; Back to homepage
        </a>
      </header>

      <main className="tt-auth-main">
        <section className="tt-auth-card" aria-labelledby="tt-auth-title">
          <div className="tt-auth-kicker">WORKSPACE AUTHENTICATION</div>
          <h1 id="tt-auth-title">
            {mode === "login"
              ? "Sign in to TrainTrace"
              : "Create your TrainTrace account"}
          </h1>
          <p className="tt-auth-sub">
            Access your local investigation workspace, live training runs,
            protocol audits, and model registry.
          </p>

          <div className="tt-auth-tabs" role="tablist" aria-label="Auth mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              className={mode === "login" ? "is-active" : ""}
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              className={mode === "register" ? "is-active" : ""}
              onClick={() => {
                setMode("register");
                setError("");
              }}
            >
              Create Account
            </button>
          </div>

          <button
            type="button"
            className="tt-google-btn"
            onClick={handleGoogleClick}
            disabled={busy}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {googleHint && (
            <div className="tt-auth-notice" role="status">
              {googleHint}
            </div>
          )}

          <div className="tt-auth-divider" aria-hidden="true">
            <span>or continue with email</span>
          </div>

          {error && (
            <div className="tt-auth-error" role="alert">
              {error}
            </div>
          )}

          <form className="tt-auth-form" onSubmit={handleSubmit}>
            {mode === "register" && (
              <label className="tt-auth-field">
                <span>Full name</span>
                <input
                  type="text"
                  autoComplete="name"
                  placeholder="e.g. Arpit Tripathi"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            )}

            <label className="tt-auth-field">
              <span>Email address</span>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label className="tt-auth-field">
              <span>Password</span>
              <input
                type="password"
                required
                minLength={mode === "register" ? 8 : 1}
                autoComplete={
                  mode === "register" ? "new-password" : "current-password"
                }
                placeholder={
                  mode === "register"
                    ? "At least 8 characters"
                    : "Enter your password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>

            <button
              type="submit"
              className="tt-auth-submit"
              disabled={busy || !email.trim() || !password}
            >
              {busy
                ? "Authenticating..."
                : mode === "login"
                  ? "Sign in to Workspace"
                  : "Create Account & Continue"}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}

