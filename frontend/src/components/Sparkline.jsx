import React from "react";

/** Compact inline SVG sparkline for per-epoch validation accuracy. */
export default function Sparkline({ metrics = [], field = "val_acc" }) {
  const values = (metrics || [])
    .map((m) => m?.[field])
    .filter((v) => v !== null && v !== undefined && Number.isFinite(Number(v)))
    .map(Number);

  if (values.length < 2) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 0.5);
  const width = 48;
  const height = 16;
  const pad = 2;

  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (width - pad * 2);
    const y = height - pad - ((v - min) / span) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const lastPt = pts[pts.length - 1].split(",");

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      style={{
        display: "inline-block",
        verticalAlign: "middle",
        marginRight: 6,
      }}
    >
      <polyline
        fill="none"
        stroke="var(--tt-blue, #38bdf8)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts.join(" ")}
      />
      <circle
        cx={lastPt[0]}
        cy={lastPt[1]}
        r="2"
        fill="var(--tt-blue, #38bdf8)"
      />
    </svg>
  );
}
