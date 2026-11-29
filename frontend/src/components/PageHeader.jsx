import React from "react";
import { tabDescriptions, tabLabels } from "../app/config";
import DarkThemeSwitch from "./design-system/DarkThemeSwitch";
import WorkspaceContext from "./WorkspaceContext";

export default function PageHeader({
  workspace,
  tab,
  darkMode,
  setDarkMode,
  onSearch,
}) {
  return (
    <header className="page-header">
      <div className="page-header-title">
        <h1>{tabLabels[tab] || tab}</h1>
        <p className="page-description">{tabDescriptions[tab]}</p>
      </div>
      <div className="header-actions">
        {workspace && (
          <span
            className={`badge ${workspace.online ? "is-online" : "is-waking"}`}
            title={
              workspace.online
                ? `Backend online · Worker ${workspace.info?.worker_online ? "online" : "idle"}`
                : "Backend is waking up (cold start takes ~30-50s on Render)"
            }
            style={{
              fontSize: "0.7rem",
              padding: "4px 9px",
              borderRadius: "999px",
              border: "1px solid var(--tt-border)",
              background: workspace.online
                ? "rgba(34, 197, 94, 0.12)"
                : "rgba(245, 158, 11, 0.14)",
              color: workspace.online ? "#22c55e" : "#f59e0b",
              whiteSpace: "nowrap",
            }}
          >
            {workspace.online
              ? "Backend Online"
              : "Waking backend (~40s)..."}
          </span>
        )}
        {workspace && <WorkspaceContext workspace={workspace} inline />}
        <button
          type="button"
          className={`header-search-btn${tab === "Search" ? " is-active" : ""}`}
          onClick={onSearch}
          aria-label="Search investigations, runs and models"
          aria-current={tab === "Search" ? "page" : undefined}
        >
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            width="13"
            height="13"
            aria-hidden="true"
          >
            <circle cx="7" cy="7" r="4.5" />
            <path d="M10.5 10.5L14 14" />
          </svg>
          <span>Search</span>
          <kbd className="tt-search-kbd">⌘K</kbd>
        </button>
        <DarkThemeSwitch
          isDarkTheme={darkMode}
          setIsDarkTheme={(value) => setDarkMode(value)}
        />
      </div>
    </header>
  );
}
