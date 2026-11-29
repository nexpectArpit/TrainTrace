import React from "react";
import { motion } from "framer-motion";

/** TrainTrace navigation adapter based on MLflow's MlflowSidebarLink styling. */
export default function SidebarNavItem({ label, active, iconPath, onClick }) {
  return (
    <motion.button
      type="button"
      className="workspace-nav-item"
      aria-label={label}
      title={label}
      aria-current={active ? "page" : undefined}
      whileHover={{ x: 2 }}
      whileTap={{ scale: 0.985 }}
      transition={{ duration: 0.12 }}
      onClick={onClick}
    >
      {active && (
        <motion.span
          layoutId="sidebar-active-pill"
          className="sidebar-nav-pill"
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
          aria-hidden="true"
        />
      )}
      <svg
        className="nav-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d={iconPath} />
      </svg>
      <span>{label}</span>
    </motion.button>
  );
}
