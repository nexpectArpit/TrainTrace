import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import "./SlideOverDrawer.css";

/** Accessible slide-over drawer with Framer Motion backdrop and spring transition. */
export default function SlideOverDrawer({
  open,
  onClose,
  title,
  subtitle,
  wide = false,
  children,
}) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.documentElement.style.overflow;
    const prevGutter = document.documentElement.style.scrollbarGutter;
    document.documentElement.style.overflow = "hidden";
    document.documentElement.style.scrollbarGutter = "auto";
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevOverflow;
      document.documentElement.style.scrollbarGutter = prevGutter;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="tt-drawer-root"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            className="tt-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
          />
          <motion.aside
            className={`tt-drawer-panel${wide ? " tt-drawer-panel--wide" : ""}`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
          >
            <header className="tt-drawer-header">
              <div>
                <h2>{title}</h2>
                {subtitle && <p>{subtitle}</p>}
              </div>
              <button
                type="button"
                className="tt-drawer-close"
                aria-label={`Close ${title}`}
                onClick={onClose}
              >
                ×
              </button>
            </header>
            <div className="tt-drawer-body">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
