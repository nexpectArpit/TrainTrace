import React, { useState } from "react";
import styles from "./MetricChart.module.css";

const colors = [
  "var(--chart-series-1)",
  "var(--chart-series-2)",
  "var(--chart-series-3)",
  "var(--chart-series-4)",
];
const patterns = [undefined, "8 5", "2 4", "12 4 2 4"];
const labels = { val_acc: "Validation accuracy", val_loss: "Validation loss" };

function validSample(metric, field) {
  return (
    metric &&
    Number.isFinite(Number(metric.epoch)) &&
    metric[field] !== null &&
    metric[field] !== undefined &&
    Number.isFinite(Number(metric[field]))
  );
}

function segmentsFor(metrics, field) {
  const segments = [];
  let current = [];
  for (const metric of metrics) {
    if (validSample(metric, field)) current.push(metric);
    else if (current.length) {
      segments.push(current);
      current = [];
    }
  }
  if (current.length) segments.push(current);
  return segments;
}

export default function MetricChart({ runs, field, title, emptyMessage }) {
  const [autoScaleAcc, setAutoScaleAcc] = useState(true);
  const [hoverEpoch, setHoverEpoch] = useState(null);

  const series = runs
    .map((run, index) => ({
      run,
      index,
      segments: segmentsFor(run.metrics || [], field),
    }))
    .filter((item) => item.segments.length);

  if (!series.length) {
    return (
      <div className="empty">
        {emptyMessage ||
          (runs.length
            ? `No saved ${labels[field] || field} samples are available.`
            : "Select a run to see its metrics.")}
      </div>
    );
  }

  const samples = series.flatMap((item) => item.segments.flat());
  const values = samples.map((metric) => Number(metric[field]));
  const epochs = [
    ...new Set(samples.map((metric) => Number(metric.epoch))),
  ].sort((a, b) => a - b);
  const maxEpoch = Math.max(1, ...epochs);
  const minEpoch = Math.min(1, ...epochs);

  const isAccuracy = field.endsWith("acc");
  const maxValue = Math.max(...values);
  const minValue = Math.min(...values);
  const dataPad = Math.max(
    (maxValue - minValue) * 0.18,
    isAccuracy ? 0.5 : 0.015,
  );

  const low =
    isAccuracy && !autoScaleAcc
      ? 0
      : isAccuracy
        ? Math.max(0, Math.floor((minValue - dataPad) * 10) / 10)
        : Math.max(0, minValue - dataPad);
  const high =
    isAccuracy && !autoScaleAcc
      ? 100
      : isAccuracy
        ? Math.min(100, Math.ceil((maxValue + dataPad) * 10) / 10)
        : maxValue + dataPad;

  const span = Math.max(high - low, 0.000001);
  const plotLeft = 56;
  const plotRight = 676;
  const plotTop = 20;
  const plotBottom = 186;
  const plotWidth = plotRight - plotLeft;
  const plotHeight = plotBottom - plotTop;

  const x = (epoch) =>
    maxEpoch === minEpoch
      ? plotLeft + plotWidth / 2
      : plotLeft +
        ((Number(epoch) - minEpoch) / (maxEpoch - minEpoch)) * plotWidth;
  const y = (value) => plotBottom - ((Number(value) - low) / span) * plotHeight;

  const ticks =
    maxEpoch <= 8
      ? Array.from({ length: maxEpoch }, (_, i) => i + 1)
      : [
          1,
          Math.ceil(maxEpoch / 4),
          Math.ceil(maxEpoch / 2),
          Math.ceil((maxEpoch * 3) / 4),
          maxEpoch,
        ];

  const valueLabel = (value) =>
    isAccuracy ? `${Number(value).toFixed(2)}%` : Number(value).toFixed(4);

  const yTickLabel = (tickValue) => {
    if (!isAccuracy) return tickValue.toFixed(span < 0.2 ? 3 : 2);
    return span < 10 ? `${tickValue.toFixed(1)}%` : `${tickValue.toFixed(0)}%`;
  };

  const handleMouseMove = (event) => {
    if (!epochs.length) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = ((event.clientX - rect.left) / rect.width) * 700;
    let closest = epochs[0];
    let bestDist = Math.abs(x(closest) - relX);
    for (const ep of epochs) {
      const dist = Math.abs(x(ep) - relX);
      if (dist < bestDist) {
        bestDist = dist;
        closest = ep;
      }
    }
    setHoverEpoch(closest);
  };

  const hoveredRows =
    hoverEpoch !== null
      ? series
          .map(({ run, index, segments }) => {
            const match = segments
              .flat()
              .find((m) => Number(m.epoch) === hoverEpoch);
            return match ? { run, index, value: Number(match[field]) } : null;
          })
          .filter(Boolean)
          .sort((a, b) => (isAccuracy ? b.value - a.value : a.value - b.value))
      : [];

  return (
    <figure className={`chart ${styles.chart}`}>
      <figcaption className={styles.header}>
        <div className={styles.titleRow}>
          <span>{title}</span>
          <small>
            {series.length} {series.length === 1 ? "run" : "runs"} · {minEpoch}–
            {maxEpoch} epochs
          </small>
        </div>
        {isAccuracy && (
          <button
            type="button"
            className={styles.scaleToggle}
            onClick={() => setAutoScaleAcc((prev) => !prev)}
            title="Toggle between auto-zoomed and full 0–100% Y axis"
          >
            {autoScaleAcc ? "Y: Auto" : "Y: 0–100%"}
          </button>
        )}
      </figcaption>

      <div
        className={styles.plotWrap}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverEpoch(null)}
      >
        <svg
          className={styles.plotSvg}
          viewBox="0 0 700 220"
          role="img"
          aria-label={`${title}. Epochs ${minEpoch} through ${maxEpoch}.`}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
            const tickValue = high - fraction * span;
            const tickY = plotTop + fraction * plotHeight;
            return (
              <g key={fraction}>
                <line
                  x1={plotLeft}
                  x2={plotRight}
                  y1={tickY}
                  y2={tickY}
                  stroke="var(--chart-grid)"
                  strokeDasharray={fraction === 1 ? undefined : "3 3"}
                />
                <text
                  x={plotLeft - 8}
                  y={tickY + 4}
                  textAnchor="end"
                  className={styles.axisText}
                >
                  {yTickLabel(tickValue)}
                </text>
              </g>
            );
          })}

          {hoverEpoch !== null && (
            <line
              x1={x(hoverEpoch)}
              x2={x(hoverEpoch)}
              y1={plotTop}
              y2={plotBottom}
              stroke="var(--tt-blue, #38bdf8)"
              strokeOpacity="0.45"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
          )}

          {series.map(({ run, index, segments }) => (
            <g key={run.id}>
              {segments.map(
                (segment, segmentIndex) =>
                  segment.length > 1 && (
                    <polyline
                      key={segmentIndex}
                      fill="none"
                      stroke={colors[index % colors.length]}
                      strokeWidth="2.4"
                      strokeDasharray={patterns[index % patterns.length]}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={segment
                        .map(
                          (metric) => `${x(metric.epoch)},${y(metric[field])}`,
                        )
                        .join(" ")}
                    />
                  ),
              )}
              {segments.flat().map((metric, pointIndex) => {
                const isHovered = Number(metric.epoch) === hoverEpoch;
                return (
                  <circle
                    key={`${metric.epoch}-${pointIndex}`}
                    cx={x(metric.epoch)}
                    cy={y(metric[field])}
                    r={isHovered ? "5.5" : "3.5"}
                    fill={colors[index % colors.length]}
                    stroke={isHovered ? "var(--tt-surface, #fff)" : "none"}
                    strokeWidth={isHovered ? "1.5" : "0"}
                  />
                );
              })}
            </g>
          ))}

          {[...new Set(ticks)].map((epoch) => (
            <g key={epoch}>
              <line
                x1={x(epoch)}
                x2={x(epoch)}
                y1={plotBottom}
                y2={plotBottom + 5}
                stroke="var(--chart-grid)"
              />
              <text
                x={x(epoch)}
                y={plotBottom + 18}
                textAnchor="middle"
                className={styles.axisText}
              >
                {epoch}
              </text>
            </g>
          ))}
          <text
            x={(plotLeft + plotRight) / 2}
            y="216"
            textAnchor="middle"
            className={styles.axisText}
          >
            Epoch
          </text>
        </svg>

        {hoverEpoch !== null && hoveredRows.length > 0 && (
          <div
            className={styles.hoverCard}
            style={{
              left:
                x(hoverEpoch) > (plotLeft + plotRight) / 2 ? "12px" : "auto",
              right:
                x(hoverEpoch) > (plotLeft + plotRight) / 2 ? "auto" : "12px",
            }}
          >
            <div className={styles.hoverTitle}>Epoch {hoverEpoch}</div>
            {hoveredRows.map(({ run, index, value }) => (
              <div key={run.id} className={styles.hoverRow}>
                <span
                  className={styles.hoverDot}
                  style={{ background: colors[index % colors.length] }}
                />
                <span className={styles.hoverName}>{run.approach_name}</span>
                <strong>{valueLabel(value)}</strong>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={styles.legend} aria-label="Run legend">
        {series.map(({ run, index, segments }) => {
          const last = segments.flat().at(-1);
          return (
            <div
              key={run.id}
              className={styles.legendItem}
              title={`${run.approach_name} · ${run.id}`}
            >
              <svg
                className={styles.legendLineSvg}
                width="18"
                height="10"
                viewBox="0 0 18 10"
                aria-hidden="true"
              >
                <line
                  x1="1"
                  x2="17"
                  y1="5"
                  y2="5"
                  stroke={colors[index % colors.length]}
                  strokeWidth="2.5"
                  strokeDasharray={patterns[index % patterns.length]}
                  strokeLinecap="round"
                />
              </svg>
              <span className={styles.legendName}>{run.approach_name}</span>
              <strong className={styles.legendValue}>
                {valueLabel(last[field])}
              </strong>
            </div>
          );
        })}
      </div>
    </figure>
  );
}
