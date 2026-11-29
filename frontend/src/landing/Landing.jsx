import React, { useEffect, useRef, useState } from "react";
import "./landing.css";
import Signal from "./Signal";
import {
  WorkflowActionGrid,
  RecentLineageTable,
  ProvenanceFeedCard,
  ComputeMatrixCard,
  FaqSection,
} from "./ProductStory";
import useLandingMotion from "./useLandingMotion";

const LEGAL_DOCS = {
  privacy: {
    title: "Privacy Policy",
    updated: "Effective November 2026",
    sections: [
      {
        heading: "1. Local-First Data Storage",
        body: "TrainTrace runs locally on your workstation by default. Experiments, training metrics, checkpoints, evaluation artifacts, and decision logs are stored in your local SQLite database and managed filesystem directory.",
      },
      {
        heading: "2. Zero Hidden Telemetry",
        body: "TrainTrace does not collect analytics, usage tracking, or model weights from your local runs. No data leaves your machine unless you explicitly trigger an optional external integration.",
      },
      {
        heading: "3. Optional Cloud Execution (BYOK)",
        body: "If you configure Kaggle Cloud GPU execution using your own API credentials (BYOK), credentials are used solely to authenticate with Kaggle's API (kaggle==2.2.5) on your behalf and submit/poll the training kernel you requested.",
      },
    ],
  },
  terms: {
    title: "Terms & Conditions",
    updated: "Effective November 2026",
    sections: [
      {
        heading: "1. Use of Software",
        body: "TrainTrace is provided as an experiment-tracking and reproducibility workspace for local and user-configured compute environments. You retain full ownership of your datasets, configurations, checkpoints, and exported reports.",
      },
      {
        heading: "2. Verification & Scientific Judgment",
        body: "Replay audits (Protocol A/B), SHA-256 artifact checksums, and sealed final-evaluation workflows are engineering safeguards. You remain responsible for validating model suitability, licensing, and safety before deploying trained weights.",
      },
      {
        heading: "3. Third-Party Services",
        body: "Optional cloud GPU execution relies on third-party infrastructure (such as Kaggle) subject to that provider's own terms, quotas, and acceptable-use policies.",
      },
    ],
  },
  security: {
    title: "Local-First Data & Security Policy",
    updated: "Effective November 2026",
    sections: [
      {
        heading: "1. Artifact Integrity",
        body: "Saved checkpoints, dataset splits, and evaluation reports are tracked with SHA-256 digests and verified before warm-starting, audit replay, or model activation.",
      },
      {
        heading: "2. Path Containment & Single-User Scope",
        body: "Managed artifact paths are constrained to backend/storage/artifacts/runs/. TrainTrace is designed as a local single-user application and should not be exposed directly to untrusted public networks without an authenticating proxy.",
      },
    ],
  },
};

const WORKSPACE_LINKS = [
  ["/dashboard/investigations", "Investigations"],
  ["/dashboard/runs", "Runs"],
  ["/dashboard/compare", "Compare"],
  ["/dashboard/decisions", "Decisions"],
  ["/dashboard/models", "Models"],
];

const HERO_PILLS = [
  ["CIFAR-10 / 100", "lineage"],
  ["ResNet-18", "live-view"],
  ["Protocol A/B", "provenance"],
  ["SHA-256 Receipts", "provenance"],
];

export default function Landing() {
  useLandingMotion();
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("traintrace-landing-theme") === "light"
        ? "light"
        : "dark";
    } catch {
      return "dark";
    }
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [legalDocKey, setLegalDocKey] = useState(null);
  const legalDialogRef = useRef(null);
  const legalCloseBtnRef = useRef(null);
  const legalOpenerRef = useRef(null);
  const menuToggleRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem("traintrace-landing-theme", theme);
    } catch {
      // ignore storage failures
    }
  }, [theme]);

  useEffect(() => {
    const dialog = legalDialogRef.current;
    if (!dialog) return;
    if (legalDocKey && !dialog.open) {
      if (!legalOpenerRef.current)
        legalOpenerRef.current = document.activeElement;
      dialog.showModal();
      legalCloseBtnRef.current?.focus();
    } else if (!legalDocKey && dialog.open) {
      dialog.close();
    }
  }, [legalDocKey]);

  const openLegalDoc = (key, event) => {
    legalOpenerRef.current = event?.currentTarget ?? document.activeElement;
    setLegalDocKey(key);
  };

  const handleDialogClose = () => {
    setLegalDocKey(null);
    const opener = legalOpenerRef.current;
    legalOpenerRef.current = null;
    if (opener && typeof opener.focus === "function" && opener.isConnected)
      opener.focus();
  };

  const closeMenu = () => setMenuOpen(false);
  const openDashboard = (event, path = "/dashboard/investigations") => {
    event.preventDefault();
    closeMenu();
    window.history.pushState(null, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };
  const scrollToSection = (id) => {
    closeMenu();
    document.getElementById(id)?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
  };

  useEffect(() => {
    if (location.hash)
      history.replaceState(null, "", location.pathname + location.search);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuToggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const isDark = theme === "dark";
  const logoSrc = isDark
    ? "/brand/traintrace-logo-dark.png"
    : "/brand/traintrace-logo-light.png";

  return (
    <div
      className={`tt-landing ${isDark ? "tt-dark" : "tt-light"}`}
      data-theme={theme}
      id="top"
    >
      <div className="tt-utility-bar">
        <div className="tt-utility-inner">
          <span className="tt-utility-tag">
            LOCAL-FIRST PYTORCH INVESTIGATION WORKBENCH
          </span>
          <div className="tt-utility-right">
            <a href="#main-content" className="tt-skip-link">
              Skip to main content
            </a>
            <span className="tt-utility-sep" aria-hidden="true">
              |
            </span>
            <button
              type="button"
              className="tt-theme-btn"
              aria-label={
                isDark ? "Switch to light mode" : "Switch to dark mode"
              }
              onClick={() => setTheme(isDark ? "light" : "dark")}
            >
              {isDark ? "Light mode" : "Dark mode"}
            </button>
          </div>
        </div>
      </div>

      <header className="tt-header">
        <nav className="tt-nav" aria-label="Main navigation">
          <button
            className="tt-brand-link"
            type="button"
            aria-label="TrainTrace home"
            onClick={() => scrollToSection("top")}
          >
            <img src={logoSrc} alt="TrainTrace" />
          </button>
          <div
            className={`tt-nav-links${menuOpen ? " is-open" : ""}`}
            id="tt-landing-menu"
          >
            <button type="button" onClick={() => scrollToSection("workflow")}>
              Workflow
            </button>
            <button type="button" onClick={() => scrollToSection("lineage")}>
              Lineage
            </button>
            <button type="button" onClick={() => scrollToSection("live-view")}>
              Live Signal
            </button>
            <button type="button" onClick={() => scrollToSection("provenance")}>
              Provenance
            </button>
            <button type="button" onClick={() => scrollToSection("faq")}>
              FAQ
            </button>
          </div>
          <div className="tt-nav-actions">
            <a
              className="tt-nav-cta"
              href="/dashboard/investigations"
              onClick={(e) => openDashboard(e, "/dashboard/investigations")}
            >
              <span>Open Workspace</span>
              <span aria-hidden="true">&rarr;</span>
            </a>
            <button
              ref={menuToggleRef}
              className="tt-menu-toggle"
              type="button"
              aria-expanded={menuOpen}
              aria-controls="tt-landing-menu"
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  width="20"
                  height="20"
                >
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  width="20"
                  height="20"
                >
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </nav>
      </header>

      <main id="main-content">
        <section className="tt-hero" aria-labelledby="tt-hero-title">
          <div className="tt-hero-grid-bg" aria-hidden="true" />
          <div className="tt-hero-inner">
            <div className="tt-hero-main">
              <div className="tt-kicker">EVIDENCE-LED EXPERIMENT TRACKING</div>
              <h1 id="tt-hero-title">
                Train models once.{" "}
                <span className="tt-hero-accent">Trace every decision.</span>
              </h1>
              <p className="tt-hero-sub">
                Connect dataset splits, live PyTorch training telemetry,
                Protocol A/B replay audits, and SHA-256 verified checkpoints in
                one local SQLite workspace.
              </p>
              <div className="tt-hero-cta-row">
                <a
                  className="tt-primary-btn"
                  href="/dashboard/investigations"
                  onClick={(e) => openDashboard(e, "/dashboard/investigations")}
                >
                  <span>Launch Investigation</span>
                  <span aria-hidden="true">&rarr;</span>
                </a>
                <button
                  type="button"
                  className="tt-secondary-btn"
                  onClick={() => scrollToSection("live-view")}
                >
                  Inspect Live Signal
                </button>
              </div>
              <div className="tt-hero-chips" aria-label="Quick topics">
                <span className="tt-chips-label">Focus areas:</span>
                {HERO_PILLS.map(([label, target]) => (
                  <button
                    key={label}
                    type="button"
                    className="tt-topic-chip"
                    onClick={() => scrollToSection(target)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <aside
              className="tt-trust-card"
              aria-label="Reproducibility guarantees"
            >
              <div className="tt-trust-head">
                <span className="tt-trust-shield" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    width="18"
                    height="18"
                  >
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    <polyline points="9 12 11 14 15 10" />
                  </svg>
                </span>
                <strong>Deterministic. Auditable. Local-First.</strong>
              </div>
              <p>
                Every score stays linked to the exact split, configuration, and
                checkpoint hash that produced it.
              </p>
              <ul className="tt-trust-list">
                <li>SHA-256 verified checkpoints &amp; splits</li>
                <li>Sealed 10k test split evaluated once</li>
                <li>1000ms SQLite live cursor telemetry</li>
                <li>Protocol A/B repeatability audits</li>
              </ul>
            </aside>
          </div>
        </section>

        <div className="tt-workbench">
          <div className="tt-wb-main">
            <WorkflowActionGrid openDashboard={openDashboard} />
            <RecentLineageTable openDashboard={openDashboard} />
            <section
              className="tt-wb-block tt-reveal"
              id="live-view"
              aria-labelledby="tt-signal-heading"
            >
              <div className="tt-wb-section-head">
                <h2 id="tt-signal-heading">Live telemetry &amp; comparison</h2>
                <span className="tt-wb-section-meta">
                  Interactive epoch replay
                </span>
              </div>
              <Signal />
            </section>
            <FaqSection />
          </div>
          <aside className="tt-wb-side" aria-label="Provenance and specs">
            <ProvenanceFeedCard openDashboard={openDashboard} />
            <ComputeMatrixCard openDashboard={openDashboard} />
          </aside>
        </div>
      </main>

      <footer className="tt-footer">
        <div className="tt-footer-inner">
          <div className="tt-footer-grid">
            <div className="tt-footer-brand">
              <img src={logoSrc} alt="TrainTrace" className="tt-footer-logo" />
              <p>
                Local-first PyTorch experiment tracking, live cursor telemetry,
                protocol audits, and SHA-256 verified checkpoint lineage.
              </p>
            </div>
            <div className="tt-footer-col">
              <h3>Homepage</h3>
              <ul>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection("workflow")}
                  >
                    Workflow
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection("lineage")}
                  >
                    Run Lineage
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection("live-view")}
                  >
                    Live Signal
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection("provenance")}
                  >
                    Provenance
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => scrollToSection("faq")}>
                    FAQ
                  </button>
                </li>
              </ul>
            </div>
            <div className="tt-footer-col">
              <h3>Workspace</h3>
              <ul>
                {WORKSPACE_LINKS.map(([path, label]) => (
                  <li key={path}>
                    <a href={path} onClick={(e) => openDashboard(e, path)}>
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="tt-footer-status-card">
              <span className="tt-footer-card-kicker">
                LOCAL-FIRST WORKBENCH
              </span>
              <strong>Ready on your machine</strong>
              <p>
                SQLite Queue, PyTorch &gt;= 2.4, and optional Kaggle BYOK GPU
                execution.
              </p>
              <a
                href="/dashboard/investigations"
                className="tt-footer-card-cta"
                onClick={(e) => openDashboard(e, "/dashboard/investigations")}
              >
                Open Workspace &rarr;
              </a>
            </div>
          </div>
        </div>
        <div className="tt-footer-bottom-bar">
          <div className="tt-footer-bottom-inner">
            <span>
              &copy; {new Date().getFullYear()} TrainTrace. Local-first ML
              investigation workspace.
            </span>
            <div className="tt-footer-legal-links">
              <button type="button" onClick={(e) => openLegalDoc("privacy", e)}>
                Privacy Policy
              </button>
              <span aria-hidden="true">|</span>
              <button type="button" onClick={(e) => openLegalDoc("terms", e)}>
                Terms &amp; Conditions
              </button>
              <span aria-hidden="true">|</span>
              <button
                type="button"
                onClick={(e) => openLegalDoc("security", e)}
              >
                Local-First Policy
              </button>
              <span aria-hidden="true">|</span>
              <button
                type="button"
                className="tt-back-top"
                onClick={() => scrollToSection("top")}
              >
                Back to top &uarr;
              </button>
            </div>
          </div>
        </div>
      </footer>

      <dialog
        ref={legalDialogRef}
        className="tt-legal-dialog"
        aria-labelledby="tt-legal-dialog-title"
        onClose={handleDialogClose}
        onClick={(event) => {
          if (event.target === legalDialogRef.current) handleDialogClose();
        }}
      >
        {legalDocKey && LEGAL_DOCS[legalDocKey] && (
          <div className="tt-legal-dialog-inner">
            <div className="tt-legal-dialog-header">
              <div>
                <h2 id="tt-legal-dialog-title">
                  {LEGAL_DOCS[legalDocKey].title}
                </h2>
                <p>{LEGAL_DOCS[legalDocKey].updated}</p>
              </div>
              <button
                ref={legalCloseBtnRef}
                type="button"
                className="tt-legal-dialog-close"
                aria-label="Close legal dialog"
                onClick={handleDialogClose}
              >
                &times;
              </button>
            </div>
            <div className="tt-legal-dialog-body">
              {LEGAL_DOCS[legalDocKey].sections.map((section) => (
                <section key={section.heading}>
                  <h3>{section.heading}</h3>
                  <p>{section.body}</p>
                </section>
              ))}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
