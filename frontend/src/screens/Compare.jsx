import CompareFilters from "../features/comparison/CompareFilters";
import CandidateRunsTable from "../features/comparison/CandidateRunsTable";
import React, { useState } from "react";
import MetricChart from "../components/MetricChart";
import RunDifferenceView from "../components/RunDifferenceView";
import Inference from "./Inference";
import { fmt, Panel, canShowFinalEvaluation } from "../components/Common";
export default function Compare({ workspace }) {
  const [sort, setSort] = useState(null);
  const [inspectedRunId, setInspectedRunId] = useState("");
  const [inspectorTab, setInspectorTab] = useState("metrics");
  const {
    setTab,
    setRunId,
    runs,
    compare,
    setCompare,
    visibleRuns,
    chosen,
    metrics,
  } = workspace;
  const comparisonKeys = chosen.map((candidate) => {
    const dataset =
      candidate.config?.dataset_name ||
      candidate.dataset?.dataset_name ||
      candidate.dataset?.name;
    const split = candidate.config?.split_seed;
    return dataset && split !== null && split !== undefined
      ? `${String(dataset).toLowerCase()}:${split}`
      : null;
  });
  const comparableSelection =
    chosen.length < 2 ||
    (comparisonKeys.every(Boolean) && new Set(comparisonKeys).size === 1);
  const displayDataset = (candidate) => {
    const name =
      candidate.config?.dataset_name ||
      candidate.dataset?.dataset_name ||
      candidate.dataset?.name;
    if (!name) return "Unknown";
    return (
      {
        cifar10: "CIFAR-10",
        cifar100: "CIFAR-100",
        fashion_mnist: "Fashion-MNIST",
        mnist: "MNIST",
        svhn: "SVHN",
      }[String(name).toLowerCase()] || String(name).replaceAll("_", "-")
    );
  };
  const sortColumns = [
    ["Compare", null],
    ["Approach", (r) => r.approach_name],
    ["Dataset", displayDataset],
    ["Execution", (r) => r.status],
    ["Decision", (r) => r.latest_decision?.status || "CANDIDATE"],
    [
      "Val acc %",
      (r) => r.best_val_accuracy,
      "Best validation accuracy (%) achieved during training.",
    ],
    [
      "Test acc %",
      (r) =>
        canShowFinalEvaluation(r) ? r.final_evaluation.test_accuracy : null,
      "Final holdout test accuracy (%). Remains sealed until a candidate is selected in Decisions.",
    ],
    [
      "Gap pp",
      (r) => r.overfitting_gap,
      "Overfitting gap in percentage points (pp): training accuracy minus validation accuracy at the final epoch. Positive values suggest overfitting.",
    ],
    [
      "Params",
      (r) => r.evaluation?.parameter_count,
      "Total trainable model parameters.",
    ],
    [
      "Checkpoint MB",
      (r) => r.evaluation?.model_size_bytes,
      "Saved checkpoint file size in megabytes.",
    ],
    [
      "Duration s",
      (r) => (r.metrics?.length ? r.total_duration_sec : null),
      "Total training wall-clock time in seconds.",
    ],
    [
      "Model p50 ms",
      (r) =>
        canShowFinalEvaluation(r)
          ? r.final_evaluation.model_only_latency_ms_p50
          : null,
      "Median (50th percentile) single-image inference latency in milliseconds.",
    ],
  ];
  const sortedRuns = sort
    ? [...visibleRuns].sort((a, b) => {
        const valueA = sortColumns[sort.index][1](a);
        const valueB = sortColumns[sort.index][1](b);
        if (valueA == null && valueB == null) return 0;
        if (valueA == null) return 1;
        if (valueB == null) return -1;
        const comparison =
          typeof valueA === "number" && typeof valueB === "number"
            ? valueA - valueB
            : String(valueA).localeCompare(String(valueB), undefined, {
                numeric: true,
                sensitivity: "base",
              });
        return sort.direction === "ascending" ? comparison : -comparison;
      })
    : visibleRuns;
  return (
    <>
      <Panel
        title="Compare candidate evidence"
        info="Select up to four runs. All accuracy values use percent; overfitting gaps compare training and validation from the same final epoch."
        action={
          <button
            type="button"
            onClick={() =>
              document
                .getElementById("candidate-checkpoints")
                ?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
          >
            Try an image on checkpoints ↓
          </button>
        }
      >
        <CompareFilters workspace={workspace} />
        {!!chosen.length && (
          <div
            className="compare-selected-runs"
            aria-label="Selected comparison runs"
          >
            {chosen.map((candidate) => (
              <button
                type="button"
                key={candidate.id}
                title={`Remove ${candidate.approach_name} from comparison`}
                onClick={() =>
                  setCompare(compare.filter((id) => id !== candidate.id))
                }
              >
                <span className="compare-selected-name">
                  {candidate.approach_name}
                </span>
                <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
        )}
        <CandidateRunsTable
          sortedRuns={sortedRuns}
          visibleRuns={visibleRuns}
          sortColumns={sortColumns}
          sort={sort}
          setSort={setSort}
          compare={compare}
          setCompare={setCompare}
          setRunId={setRunId}
          setTab={setTab}
          displayDataset={displayDataset}
        />
        {chosen.length ? (
          (() => {
            const hasMetrics = (candidate) =>
              (candidate.metrics || []).some(
                (m) => m.val_acc != null || m.val_loss != null,
              );
            const chosenWithMetrics = chosen.filter(hasMetrics);
            const chosenWithoutMetrics = chosen.filter((c) => !hasMetrics(c));
            return (
              <>
                {!comparableSelection && (
                  <p className="notice" role="status">
                    These runs use different datasets or recorded data split
                    seeds, or their split is unknown. Their validation scores
                    are not a like-for-like comparison, so trajectories are
                    shown separately.
                  </p>
                )}
                {chosenWithoutMetrics.length > 0 && (
                  <p className="empty" role="status">
                    No saved epoch metrics for:{" "}
                    {chosenWithoutMetrics
                      .map((c) => c.approach_name)
                      .join(", ")}
                    .
                  </p>
                )}
                {chosen.length >= 2 &&
                  (() => {
                    const withAcc = chosen.filter(
                      (c) => c.best_val_accuracy != null,
                    );
                    const bestAcc = withAcc.length
                      ? withAcc.reduce((a, b) =>
                          b.best_val_accuracy > a.best_val_accuracy ? b : a,
                        )
                      : null;
                    const withGap = chosen.filter(
                      (c) => c.overfitting_gap != null,
                    );
                    const bestGap = withGap.length
                      ? withGap.reduce((a, b) =>
                          Math.abs(b.overfitting_gap) <
                          Math.abs(a.overfitting_gap)
                            ? b
                            : a,
                        )
                      : null;
                    const withDur = chosen.filter(
                      (c) => c.metrics?.length && c.total_duration_sec != null,
                    );
                    const fastest = withDur.length
                      ? withDur.reduce((a, b) =>
                          b.total_duration_sec < a.total_duration_sec ? b : a,
                        )
                      : null;
                    if (!bestAcc && !bestGap && !fastest) return null;
                    return (
                      <div
                        className="compare-scoreboard"
                        aria-label="Comparison leaders"
                      >
                        {bestAcc && (
                          <div className="compare-score-card">
                            <small>Best validation accuracy</small>
                            <strong>{fmt(bestAcc.best_val_accuracy)}%</strong>
                            <span>{bestAcc.approach_name}</span>
                          </div>
                        )}
                        {bestGap && (
                          <div className="compare-score-card">
                            <small>Smallest overfitting gap</small>
                            <strong>{fmt(bestGap.overfitting_gap)} pp</strong>
                            <span>{bestGap.approach_name}</span>
                          </div>
                        )}
                        {fastest && (
                          <div className="compare-score-card">
                            <small>Fastest training</small>
                            <strong>
                              {fmt(fastest.total_duration_sec, 1)} s
                            </strong>
                            <span>{fastest.approach_name}</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                {chosenWithMetrics.length > 0 &&
                  (comparableSelection ? (
                    <div className="grid two">
                      <MetricChart
                        runs={chosenWithMetrics}
                        field="val_acc"
                        title="Validation accuracy (%) by epoch"
                      />
                      <MetricChart
                        runs={chosenWithMetrics}
                        field="val_loss"
                        title="Validation loss by epoch"
                      />
                    </div>
                  ) : (
                    chosenWithMetrics.map((candidate) => (
                      <div className="grid two" key={candidate.id}>
                        <MetricChart
                          runs={[candidate]}
                          field="val_acc"
                          title={`${candidate.approach_name} · validation accuracy (%)`}
                        />
                        <MetricChart
                          runs={[candidate]}
                          field="val_loss"
                          title={`${candidate.approach_name} · validation loss`}
                        />
                      </div>
                    ))
                  ))}
              </>
            );
          })()
        ) : (
          <div className="empty">
            Select one or more runs in the table to compare their epoch metrics.
          </div>
        )}
        <RunDifferenceView runs={chosen} />
        {chosen.length > 0 &&
          (() => {
            const activeRun =
              chosen.find((r) => r.id === inspectedRunId) || chosen[0];
            return (
              <details className="compare-evidence-inspector">
                <summary>
                  Run evidence &amp; epoch tables ({chosen.length} selected)
                </summary>
                <div className="compare-inspector-bar">
                  <div
                    className="compare-inspector-tabs"
                    role="tablist"
                    aria-label="Inspected run"
                  >
                    {chosen.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        role="tab"
                        aria-selected={activeRun.id === r.id}
                        className={`run-preset-chip${activeRun.id === r.id ? " is-active" : ""}`}
                        onClick={() => setInspectedRunId(r.id)}
                      >
                        {r.approach_name}
                      </button>
                    ))}
                  </div>
                  <div
                    className="compare-inspector-mode"
                    role="tablist"
                    aria-label="Evidence view"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={inspectorTab === "metrics"}
                      className={`run-preset-chip${inspectorTab === "metrics" ? " is-active" : ""}`}
                      onClick={() => setInspectorTab("metrics")}
                    >
                      Epoch metrics
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={inspectorTab === "json"}
                      className={`run-preset-chip${inspectorTab === "json" ? " is-active" : ""}`}
                      onClick={() => setInspectorTab("json")}
                    >
                      Raw evidence
                    </button>
                  </div>
                </div>
                {inspectorTab === "metrics" ? (
                  activeRun.metrics?.length > 0 ? (
                    <div className="table-wrap">
                      <table>
                        <caption className="visually-hidden">
                          {activeRun.approach_name} · epoch metrics
                        </caption>
                        <thead>
                          <tr>
                            <th scope="col">Epoch</th>
                            <th scope="col">Train loss</th>
                            <th scope="col">Train accuracy %</th>
                            <th scope="col">Validation loss</th>
                            <th scope="col">Validation accuracy %</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeRun.metrics.map((metric) => (
                            <tr
                              key={
                                metric.id || `${activeRun.id}_${metric.epoch}`
                              }
                            >
                              <th scope="row">{metric.epoch}</th>
                              <td>{fmt(metric.train_loss, 4)}</td>
                              <td>{fmt(metric.train_acc, 2)}</td>
                              <td>{fmt(metric.val_loss, 4)}</td>
                              <td>{fmt(metric.val_acc, 2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="empty">
                      No epoch metrics recorded for {activeRun.approach_name}.
                    </p>
                  )
                ) : (
                  <pre className="compare-inspector-json">
                    {JSON.stringify(
                      {
                        configuration: activeRun.config,
                        validation: activeRun.validation,
                        final_test_evaluation: canShowFinalEvaluation(activeRun)
                          ? activeRun.final_evaluation
                          : null,
                        audits: activeRun.audits,
                      },
                      null,
                      2,
                    )}
                  </pre>
                )}
              </details>
            );
          })()}
      </Panel>
      <section
        id="candidate-checkpoints"
        aria-label="Try an image on completed checkpoints"
      >
        <Inference
          workspace={workspace}
          mode="candidates"
          preferredRunIds={compare}
        />
      </section>
    </>
  );
}
