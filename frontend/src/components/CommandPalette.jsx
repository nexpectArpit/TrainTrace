import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { tabs, tabLabels, tabDescriptions } from "../app/config";
import "./CommandPalette.css";

/** Instant Cmd+K / Ctrl+K workspace command palette for pages, investigations, and runs. */
export default function CommandPalette({ open, onClose, workspace }) {
  const { setTab, experiments, runs, switchExperiment, setRunId } = workspace;
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(0);
      return;
    }
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const results = [];

    for (const t of tabs) {
      const label = tabLabels[t] || t;
      const desc = tabDescriptions[t] || "";
      if (
        !q ||
        label.toLowerCase().includes(q) ||
        desc.toLowerCase().includes(q)
      ) {
        results.push({
          id: `tab:${t}`,
          group: "Pages",
          title: label,
          subtitle: desc,
          action: () => setTab(t),
        });
      }
    }

    for (const exp of experiments) {
      if (
        !q ||
        exp.name?.toLowerCase().includes(q) ||
        exp.id?.toLowerCase().includes(q)
      ) {
        results.push({
          id: `exp:${exp.id}`,
          group: "Investigations",
          title: exp.name,
          subtitle: exp.id,
          action: () => {
            switchExperiment(exp.id);
            setTab("Training");
          },
        });
      }
    }

    for (const r of runs) {
      if (
        !q ||
        r.approach_name?.toLowerCase().includes(q) ||
        r.id?.toLowerCase().includes(q) ||
        r.model_architecture?.toLowerCase().includes(q)
      ) {
        results.push({
          id: `run:${r.id}`,
          group: "Current investigation runs",
          title: r.approach_name,
          subtitle: `${r.model_architecture || "model"} · ${r.status} · ${r.id}`,
          action: () => {
            setRunId(r.id);
            setTab("Training");
          },
        });
      }
    }

    return results.slice(0, 14);
  }, [query, experiments, runs, setTab, switchExperiment, setRunId]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const runAction = (item) => {
    if (!item) return;
    item.action();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="tt-cmdk-root"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            className="tt-cmdk-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
          />
          <motion.div
            className="tt-cmdk-dialog"
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="tt-cmdk-input-row">
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                width="14"
                height="14"
                aria-hidden="true"
              >
                <circle cx="7" cy="7" r="4.5" />
                <path d="M10.5 10.5L14 14" />
              </svg>
              <input
                ref={inputRef}
                type="search"
                aria-label="Jump to page, investigation, or run"
                placeholder="Jump to page, investigation, or run..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    onClose();
                  } else if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActiveIndex((i) => Math.min(items.length - 1, i + 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActiveIndex((i) => Math.max(0, i - 1));
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    runAction(items[activeIndex]);
                  }
                }}
              />
              <kbd className="tt-cmdk-esc">ESC</kbd>
            </div>
            <div className="tt-cmdk-list" role="listbox">
              {items.length ? (
                items.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={idx === activeIndex}
                    className={`tt-cmdk-item${idx === activeIndex ? " is-active" : ""}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => runAction(item)}
                  >
                    <span className="tt-cmdk-group">{item.group}</span>
                    <span className="tt-cmdk-title">{item.title}</span>
                    <span className="tt-cmdk-sub">{item.subtitle}</span>
                  </button>
                ))
              ) : (
                <div className="tt-cmdk-empty">
                  No matches. Press{" "}
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      setTab("Search");
                      onClose();
                    }}
                  >
                    Open full search
                  </button>{" "}
                  to query tags and accuracy filters.
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
