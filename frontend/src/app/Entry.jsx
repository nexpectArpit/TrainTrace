import React, { lazy, Suspense, useEffect, useState } from "react";
import Landing from "../landing/Landing";
import LoginScreen from "../screens/LoginScreen";
import { request } from "../services/api";

const App = lazy(() => import("../App"));

function isDashboardRoute() {
  if (location.hash.startsWith("#/dashboard")) {
    const cleanPath = location.hash.slice(1);
    window.history.replaceState(null, "", cleanPath);
    return true;
  }
  return location.pathname.startsWith("/dashboard");
}

export default function Entry() {
  const [dashboard, setDashboard] = useState(isDashboardRoute);
  const [authLoading, setAuthLoading] = useState(true);
  const [authEnabled, setAuthEnabled] = useState(true);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const update = () => {
      const next = isDashboardRoute();
      setDashboard(next);
      if (next) window.scrollTo(0, 0);
    };
    window.addEventListener("popstate", update);
    window.addEventListener("hashchange", update);
    return () => {
      window.removeEventListener("popstate", update);
      window.removeEventListener("hashchange", update);
    };
  }, []);

  useEffect(() => {
    if (!dashboard) return undefined;
    let active = true;
    setAuthLoading(true);
    (async () => {
      try {
        const status = await request("/auth/status");
        if (!active) return;
        setAuthEnabled(Boolean(status.auth_enabled));
        setGoogleConfigured(Boolean(status.google_configured));
        if (!status.auth_enabled) {
          setUser({
            id: "local",
            name: "Local User",
            email: "local@traintrace.local",
          });
          return;
        }
        try {
          const me = await request("/auth/me");
          if (active) setUser(me.user);
        } catch {
          if (active) setUser(null);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [dashboard]);

  const handleLogout = async () => {
    try {
      await request("/auth/logout", "POST");
    } catch {
      // ignore network error on logout
    }
    setUser(null);
  };

  const goHome = () => {
    window.history.pushState(null, "", "/");
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  if (!dashboard) {
    return <Landing />;
  }

  if (authLoading) {
    return (
      <div
        role="status"
        style={{
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          background: "#060d18",
          color: "#cbd5e1",
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        }}
      >
        Checking session...
      </div>
    );
  }

  if (authEnabled && !user) {
    return (
      <LoginScreen
        googleConfigured={googleConfigured}
        nextPath={
          location.pathname === "/dashboard/login"
            ? "/dashboard/investigations"
            : location.pathname
        }
        onSuccess={(signedInUser) => {
          setUser(signedInUser);
          if (location.pathname === "/dashboard/login") {
            window.history.replaceState(null, "", "/dashboard/investigations");
          }
        }}
        onBackHome={goHome}
      />
    );
  }

  return (
    <Suspense
      fallback={
        <div role="status" style={{ padding: "2rem" }}>
          Opening workspace...
        </div>
      }
    >
      <App
        user={user}
        onUserUpdated={setUser}
        onLogout={authEnabled ? handleLogout : undefined}
      />
    </Suspense>
  );
}
