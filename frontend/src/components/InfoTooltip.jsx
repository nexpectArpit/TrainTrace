import React, { useId } from "react";
import styles from "./InfoTooltip.module.css";

/** Compact, keyboard and touch accessible explanation for a field or section. */
export default function InfoTooltip({
  label = "More information",
  placement = "top",
  children,
}) {
  const tooltipId = useId();
  const placementClass =
    placement === "bottom-end"
      ? styles.bottomEnd
      : placement === "bottom-start"
        ? styles.bottomStart
        : placement === "bottom"
          ? styles.bottom
          : "";
  return (
    <span className={styles.root}>
      <button
        className={styles.trigger}
        type="button"
        aria-label={label}
        aria-controls={tooltipId}
        aria-describedby={tooltipId}
      >
        i
      </button>
      <span
        className={`${styles.tooltip}${placementClass ? ` ${placementClass}` : ""}`}
        id={tooltipId}
        role="tooltip"
      >
        {children}
      </span>
    </span>
  );
}
