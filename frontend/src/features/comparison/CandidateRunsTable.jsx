import React from "react";
import { Badge, fmt, canShowFinalEvaluation } from "../../components/Common";
import InfoTooltip from "../../components/InfoTooltip";
import Sparkline from "../../components/Sparkline";

export default function CandidateRunsTable({
  sortedRuns,
  visibleRuns,
  sortColumns,
  sort,
  setSort,
  compare,
  setCompare,
  setRunId,
  setTab,
  displayDataset,
}) {
  return (
    <>
      <div
        className="table-wrap table-scroll"
        role="region"
        aria-label="Candidate runs table; scroll horizontally for more columns"
        tabIndex={0}
      >
        <table className="compare-runs-table">
          <caption className="visually-hidden">Candidate runs</caption>
          <thead>
            <tr>
              {sortColumns.map(([label, accessor, info], index) => (
                <th
                  key={label}
                  scope="col"
                  aria-sort={sort?.index === index ? sort.direction : undefined}
                >
                  <span className="compare-th-inner">
                    {accessor ? (
                      <button
                        type="button"
                        className="compare-sort-button"
                        onClick={() =>
                          setSort({
                            index,
                            direction:
                              sort?.index === index &&
                              sort.direction === "ascending"
                                ? "descending"
                                : "ascending",
                          })
                        }
                      >
                        {label}
                        {sort?.index === index
                          ? sort.direction === "ascending"
                            ? " ↑"
                            : " ↓"
                          : ""}
                      </button>
                    ) : (
                      label
                    )}
                    {info && (
                      <InfoTooltip
                        label={`About ${label}`}
                        placement={
                          index >= sortColumns.length - 3
                            ? "bottom-end"
                            : "bottom-start"
                        }
                      >
                        {info}
                      </InfoTooltip>
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedRuns.map((r) => (
              <tr key={r.id}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Compare ${r.approach_name}`}
                    checked={compare.includes(r.id)}
                    disabled={!compare.includes(r.id) && compare.length >= 4}
                    onChange={(e) =>
                      setCompare(
                        e.target.checked
                          ? [...compare, r.id]
                          : compare.filter((id) => id !== r.id),
                      )
                    }
                  />
                </td>
                <td>
                  <button
                    className="link"
                    onClick={() => {
                      setRunId(r.id);
                      setTab("Training");
                    }}
                  >
                    {r.approach_name}
                  </button>
                  <small>
                    {r.model_architecture} · seed {r.seed}
                  </small>
                </td>
                <td>
                  {displayDataset(r)}
                  {r.dataset?.num_classes != null && (
                    <small>{r.dataset.num_classes} classes</small>
                  )}
                </td>
                <td>
                  <Badge value={r.status} />
                </td>
                <td>
                  <Badge value={r.latest_decision?.status || "CANDIDATE"} />
                </td>
                <td>
                  {r.best_val_accuracy != null && (
                    <Sparkline metrics={r.metrics} />
                  )}
                  {fmt(r.best_val_accuracy)}
                </td>
                <td>
                  {canShowFinalEvaluation(r)
                    ? `${fmt(r.final_evaluation.test_accuracy)}%`
                    : r.final_evaluation?.legacy_preselection_test_exposure
                      ? "Legacy result withheld"
                      : r.latest_decision?.status === "SELECTED"
                        ? "Evaluation pending"
                        : "Sealed until selected"}
                </td>
                <td>{fmt(r.overfitting_gap)}</td>
                <td>
                  {r.evaluation?.parameter_count?.toLocaleString() || "Unknown"}
                </td>
                <td>
                  {r.evaluation
                    ? fmt(r.evaluation.model_size_bytes / 1e6)
                    : "—"}
                </td>
                <td>
                  {r.metrics?.length
                    ? fmt(r.total_duration_sec, 1)
                    : "Not measured"}
                </td>
                <td>
                  {canShowFinalEvaluation(r)
                    ? fmt(r.final_evaluation.model_only_latency_ms_p50, 3)
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visibleRuns.length && <div className="empty">No matching runs.</div>}
    </>
  );
}
