import React, { useEffect, useRef, useState } from "react";
import { TELEMETRY_DATA } from "./productContent";
import "./signal.css";

const PLOT_LEFT = 56;
const PLOT_RIGHT = 524;
const PLOT_TOP = 24;
const PLOT_BOTTOM = 176;
const PLOT_WIDTH = PLOT_RIGHT - PLOT_LEFT;
const PLOT_HEIGHT = PLOT_BOTTOM - PLOT_TOP;

function xAt(index, count) {
  return PLOT_LEFT + (index / (count - 1)) * PLOT_WIDTH;
}

function yAt(value, min, max) {
  const norm = (value - min) / (max - min);
  return PLOT_BOTTOM - norm * PLOT_HEIGHT;
}

function buildPath(values, min, max) {
  return values
    .map(
      (val, idx) =>
        `${idx === 0 ? "M" : "L"}${xAt(idx, values.length).toFixed(1)} ${yAt(val, min, max).toFixed(1)}`,
    )
    .join(" ");
}

export default function Signal() {
  const [metric, setMetric] = useState("accuracy");
  const [showCompare, setShowCompare] = useState(true);
  const [epochIndex, setEpochIndex] = useState(7);
  const [playing, setPlaying] = useState(false);

  const reducedMotionRef = useRef(
    typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  const series = TELEMETRY_DATA[metric];
  const count = TELEMETRY_DATA.epochs.length;

  useEffect(() => {
    if (!playing) return undefined;
    if (reducedMotionRef.current) {
      setEpochIndex(count - 1);
      setPlaying(false);
      return undefined;
    }
    const timer = window.setInterval(() => {
      setEpochIndex((prev) => {
        if (prev >= count - 1) {
          setPlaying(false);
          return count - 1;
        }
        return prev + 1;
      });
    }, 600);
    return () => window.clearInterval(timer);
  }, [playing, count]);

  const handleSelectEpoch = (idx) => {
    setPlaying(false);
    setEpochIndex(Math.max(0, Math.min(count - 1, idx)));
  };

  const handleReplay = () => {
    if (reducedMotionRef.current) {
      setPlaying(false);
      setEpochIndex(count - 1);
      return;
    }
    setEpochIndex(0);
    setPlaying(true);
  };

  const handleChartPointer = (event) => {
    if (event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const svgX = ((event.clientX - rect.left) / rect.width) * 560;
    if (svgX < PLOT_LEFT - 12 || svgX > PLOT_RIGHT + 12) return;
    const ratio = (svgX - PLOT_LEFT) / PLOT_WIDTH;
    const nextIdx = Math.round(
      Math.max(0, Math.min(count - 1, ratio * (count - 1))),
    );
    setPlaying(false);
    setEpochIndex(nextIdx);
  };

  const activeValA = series.a[epochIndex];
  const activeValB = series.b[epochIndex];
  const delta = activeValA - activeValB;
  const formattedDelta =
    metric === "accuracy"
      ? `${delta >= 0 ? "+" : ""}${delta.toFixed(1)} pp`
      : `${delta >= 0 ? "+" : ""}${delta.toFixed(2)}`;

  const cursorX = xAt(epochIndex, count);
  const pathA = buildPath(series.a, series.domainMin, series.domainMax);
  const pathB = buildPath(series.b, series.domainMin, series.domainMax);

  return (
    <section
      className="tt-signal"
      aria-label="Interactive telemetry workbench preview"
    >
      <div className="tt-signal-header">
        <div className="tt-signal-title-group">
          <span className="tt-signal-eyebrow">
            {TELEMETRY_DATA.dataset} · {TELEMETRY_DATA.split}
          </span>
          <h2>Telemetry Workbench</h2>
        </div>
        <span className="tt-signal-badge">Illustrative preview</span>
      </div>

      <div className="tt-signal-controls">
        <div
          className="tt-signal-segmented"
          role="group"
          aria-label="Metric view"
        >
          {["accuracy", "loss"].map((key) => (
            <button
              key={key}
              type="button"
              className="tt-signal-seg-btn"
              aria-pressed={metric === key}
              onClick={() => {
                setPlaying(false);
                setMetric(key);
              }}
            >
              {TELEMETRY_DATA[key].label}
            </button>
          ))}
        </div>

        <label className="tt-signal-compare-toggle">
          <input
            type="checkbox"
            checked={showCompare}
            onChange={(e) => setShowCompare(e.target.checked)}
          />
          <span>Compare MobileNetV2</span>
        </label>

        <div className="tt-signal-playback">
          <button
            type="button"
            className="tt-signal-action-btn"
            onClick={() => {
              if (playing) {
                setPlaying(false);
              } else {
                if (epochIndex >= count - 1) setEpochIndex(0);
                setPlaying(true);
              }
            }}
            aria-label={
              playing ? "Pause epoch playback" : "Play epoch playback"
            }
          >
            {playing ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            className="tt-signal-action-btn"
            onClick={handleReplay}
          >
            Replay
          </button>
        </div>
      </div>

      <div className="tt-signal-chart-box">
        <svg
          viewBox="0 0 560 205"
          className="tt-signal-svg"
          role="img"
          aria-label={`${series.label} chart at epoch ${epochIndex + 1}: ${series.aName} ${activeValA}${series.unit}${showCompare ? `, ${series.bName} ${activeValB}${series.unit}` : ""}`}
          tabIndex={0}
          onPointerMove={handleChartPointer}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") {
              e.preventDefault();
              handleSelectEpoch(epochIndex + 1);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              handleSelectEpoch(epochIndex - 1);
            } else if (e.key === "Home") {
              e.preventDefault();
              handleSelectEpoch(0);
            } else if (e.key === "End") {
              e.preventDefault();
              handleSelectEpoch(count - 1);
            }
          }}
        >
          <defs>
            <linearGradient id="ttSignalFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {series.ticks.map((tick) => {
            const y = yAt(tick, series.domainMin, series.domainMax);
            return (
              <g key={tick}>
                <line
                  x1={PLOT_LEFT}
                  x2={PLOT_RIGHT}
                  y1={y}
                  y2={y}
                  className="tt-signal-gridline"
                />
                <text
                  x={PLOT_LEFT - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="tt-signal-axis-text"
                >
                  {metric === "accuracy" ? `${tick}%` : tick.toFixed(1)}
                </text>
              </g>
            );
          })}

          <path
            d={`${pathA} L${PLOT_RIGHT} ${PLOT_BOTTOM} L${PLOT_LEFT} ${PLOT_BOTTOM} Z`}
            fill="url(#ttSignalFill)"
          />

          {showCompare && (
            <path d={pathB} className="tt-signal-line tt-signal-line-b" />
          )}
          <path d={pathA} className="tt-signal-line tt-signal-line-a" />

          <line
            x1={cursorX}
            x2={cursorX}
            y1={PLOT_TOP}
            y2={PLOT_BOTTOM}
            className="tt-signal-cursor"
          />

          {showCompare && (
            <rect
              x={cursorX - 4.5}
              y={yAt(activeValB, series.domainMin, series.domainMax) - 4.5}
              width="9"
              height="9"
              rx="2"
              className="tt-signal-marker-b"
            />
          )}

          <circle
            cx={cursorX}
            cy={yAt(activeValA, series.domainMin, series.domainMax)}
            r="5.5"
            className="tt-signal-marker-a"
          />

          {TELEMETRY_DATA.epochs.map((ep, idx) => (
            <text
              key={ep}
              x={xAt(idx, count)}
              y="198"
              textAnchor="middle"
              className={`tt-signal-axis-text${idx === epochIndex ? " is-active" : ""}`}
            >
              E{ep}
            </text>
          ))}
        </svg>

        <div className="tt-signal-legend-row">
          <div className="tt-signal-legend">
            <span className="tt-legend-item">
              <span className="tt-legend-swatch is-a" aria-hidden="true" />
              <span>{series.aName} (solid)</span>
            </span>
            {showCompare && (
              <span className="tt-legend-item">
                <span className="tt-legend-swatch is-b" aria-hidden="true" />
                <span>{series.bName} (dashed)</span>
              </span>
            )}
          </div>
          <span className="tt-signal-hint">Use buttons, slider, or arrows</span>
        </div>
      </div>

      <div className="tt-signal-epoch-bar">
        <div
          className="tt-signal-epoch-buttons"
          role="group"
          aria-label="Select epoch"
        >
          {TELEMETRY_DATA.epochs.map((ep, idx) => (
            <button
              key={ep}
              type="button"
              className="tt-signal-epoch-btn"
              aria-pressed={epochIndex === idx}
              onClick={() => handleSelectEpoch(idx)}
            >
              E{ep}
            </button>
          ))}
        </div>

        <label className="tt-signal-slider-wrap">
          <span className="tt-signal-slider-label">
            Epoch {epochIndex + 1} / {count}
          </span>
          <input
            type="range"
            min="0"
            max={count - 1}
            value={epochIndex}
            aria-label="Inspect epoch scrubber"
            onChange={(e) => handleSelectEpoch(Number(e.target.value))}
          />
        </label>
      </div>

      <div className="tt-signal-readouts" aria-live="polite">
        <div className="tt-readout-cell">
          <span className="tt-readout-label">EPOCH</span>
          <strong className="tt-readout-value">
            {String(epochIndex + 1).padStart(2, "0")} /{" "}
            {String(count).padStart(2, "0")}
          </strong>
        </div>
        <div className="tt-readout-cell">
          <span className="tt-readout-label">RESNET-18</span>
          <strong className="tt-readout-value is-accent">
            {metric === "accuracy"
              ? `${activeValA.toFixed(1)}%`
              : activeValA.toFixed(2)}
          </strong>
        </div>
        {showCompare && (
          <div className="tt-readout-cell">
            <span className="tt-readout-label">MOBILENETV2</span>
            <strong className="tt-readout-value is-amber">
              {metric === "accuracy"
                ? `${activeValB.toFixed(1)}%`
                : activeValB.toFixed(2)}
            </strong>
          </div>
        )}
        {showCompare && (
          <div className="tt-readout-cell">
            <span className="tt-readout-label">DELTA</span>
            <strong className="tt-readout-value">{formattedDelta}</strong>
          </div>
        )}
      </div>

      <p className="tt-signal-footnote">
        Illustrative offline sample curves. Open the Workspace to queue real
        PyTorch runs with 1000ms live cursor polling.
      </p>
    </section>
  );
}
