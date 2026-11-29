import React, { useState } from "react";
import { FAQS } from "./productContent";

const WORKFLOW_ACTIONS = [
  {
    step: "01",
    title: "Investigate",
    description:
      "Frame an objective and hypothesis, then lock a deterministic split seed before training.",
    href: "/dashboard/investigations",
    tone: "blue",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        width="18"
        height="18"
        aria-hidden="true"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="8" y1="13" x2="16" y2="13" />
        <line x1="8" y1="17" x2="13" y2="17" />
      </svg>
    ),
  },
  {
    step: "02",
    title: "Train & Observe",
    description:
      "Run via the local SQLite queue or Kaggle BYOK GPU with 1000ms live cursor polling.",
    href: "/dashboard/runs",
    tone: "emerald",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        width="18"
        height="18"
        aria-hidden="true"
      >
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
  },
  {
    step: "03",
    title: "Compare & Audit",
    description:
      "Overlay validation trajectories, inspect parameter diffs, and run Protocol A/B replays.",
    href: "/dashboard/compare",
    tone: "amber",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        width="18"
        height="18"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="7" height="18" rx="1" />
        <rect x="14" y="8" width="7" height="13" rx="1" />
      </svg>
    ),
  },
  {
    step: "04",
    title: "Decide & Register",
    description:
      "Evaluate sealed test partitions once, write decision.md, and promote versioned weights.",
    href: "/dashboard/models",
    tone: "indigo",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        width="18"
        height="18"
        aria-hidden="true"
      >
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <polyline points="9 12 11 14 15 10" />
      </svg>
    ),
  },
];

const LINEAGE_RUNS = [
  {
    idx: "1",
    runId: "run_resnet18_s42",
    arch: "ResNet-18",
    dataset: "CIFAR-10 (45k/5k/10k)",
    valAcc: "84.60%",
    audit: "Protocol A Verified",
    href: "/dashboard/runs",
  },
  {
    idx: "2",
    runId: "run_effnet_b0_s42",
    arch: "EfficientNet-B0",
    dataset: "CIFAR-10 (45k/5k/10k)",
    valAcc: "83.94%",
    audit: "Protocol B (5-seed)",
    href: "/dashboard/compare",
  },
  {
    idx: "3",
    runId: "run_mobilenet_s42",
    arch: "MobileNetV2",
    dataset: "CIFAR-10 (45k/5k/10k)",
    valAcc: "81.20%",
    audit: "Registered v1.2",
    href: "/dashboard/models",
  },
  {
    idx: "4",
    runId: "run_customcnn_s42",
    arch: "CustomCNN (4-blk)",
    dataset: "CIFAR-10 (45k/5k/10k)",
    valAcc: "76.85%",
    audit: "Baseline Logged",
    href: "/dashboard/decisions",
  },
];

const PROVENANCE_FEED = [
  {
    code: "SHA-256",
    badge: "Verified",
    title: "Checkpoint & Split Integrity",
    detail: "e3b0c44298fc... · Verified before warm-start or activation",
  },
  {
    code: "SEED 42",
    badge: "Locked",
    title: "Deterministic Dataset Partition",
    detail: "45,000 train / 5,000 val / 10,000 sealed holdout test",
  },
  {
    code: "PROTO A",
    badge: "2x Replay",
    title: "Configuration Repeatability Audit",
    detail: "Re-executes exact hyperparameters to confirm bit-level stability",
  },
  {
    code: "PROTO B",
    badge: "5-Seed",
    title: "Seed Variability Study",
    detail: "Measures variance across 5 seeds on the same locked split",
  },
  {
    code: "IPYNB",
    badge: "Export",
    title: "Standalone Notebook & Report",
    detail: "Generates prefilled .ipynb + decision.md + evaluation.json",
  },
];

const COMPUTE_SPECS = [
  ["Datasets", "CIFAR-10/100, MNIST, FMNIST, SVHN", "/dashboard/runs"],
  [
    "Architectures",
    "ResNet-18, MobileNetV2, EffNet-B0, CustomCNN",
    "/dashboard/runs",
  ],
  ["Local Engine", "PyTorch >= 2.4 (MPS / CUDA / CPU)", "/dashboard/runs"],
  ["Cloud Runner", "Kaggle T4 GPU (optional BYOK)", "/dashboard/runs"],
  ["Telemetry", "1000ms SQLite cursor polling + CSV", "/dashboard/compare"],
];

export function WorkflowActionGrid({ openDashboard }) {
  return (
    <section
      className="tt-wb-block tt-reveal"
      id="workflow"
      aria-labelledby="tt-workflow-heading"
    >
      <div className="tt-wb-section-head">
        <h2 id="tt-workflow-heading">Investigation workflow</h2>
        <span className="tt-wb-section-meta">01 to 04 stage chain</span>
      </div>
      <div className="tt-action-grid">
        {WORKFLOW_ACTIONS.map((item) => (
          <a
            key={item.step}
            href={item.href}
            className="tt-action-card tt-anim-item"
            onClick={(e) => openDashboard(e, item.href)}
          >
            <div className="tt-action-card-top">
              <span className={`tt-action-icon tt-tone-${item.tone}`}>
                {item.icon}
              </span>
              <span className="tt-action-step">{item.step}</span>
            </div>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
            <span className="tt-action-arrow" aria-hidden="true">
              Open &rarr;
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}

export function RecentLineageTable({ openDashboard }) {
  return (
    <section
      className="tt-wb-block tt-reveal"
      id="lineage"
      aria-labelledby="tt-lineage-heading"
    >
      <div className="tt-wb-section-head">
        <h2 id="tt-lineage-heading">Example run lineage</h2>
        <a
          href="/dashboard/compare"
          className="tt-inline-link"
          onClick={(e) => openDashboard(e, "/dashboard/compare")}
        >
          Compare in workspace &rarr;
        </a>
      </div>
      <div className="tt-table-card">
        <table className="tt-lineage-table">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Run &amp; Architecture</th>
              <th scope="col">Split</th>
              <th scope="col">Val Acc</th>
              <th scope="col">Provenance</th>
              <th scope="col">
                <span className="tt-sr-only">Action</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {LINEAGE_RUNS.map((row) => (
              <tr
                key={row.runId}
                onClick={(e) => openDashboard(e, row.href)}
                className="tt-lineage-row"
              >
                <td className="tt-mono-cell">{row.idx}</td>
                <td>
                  <div className="tt-run-primary">{row.arch}</div>
                  <div className="tt-run-id">{row.runId}</div>
                </td>
                <td className="tt-muted-cell">{row.dataset}</td>
                <td className="tt-acc-cell">{row.valAcc}</td>
                <td>
                  <span className="tt-status-pill">{row.audit}</span>
                </td>
                <td className="tt-chevron-cell">
                  <a
                    href={row.href}
                    aria-label={`Open ${row.runId} in workspace`}
                    onClick={(e) => {
                      e.stopPropagation();
                      openDashboard(e, row.href);
                    }}
                  >
                    &rsaquo;
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function ProvenanceFeedCard({ openDashboard }) {
  return (
    <section
      className="tt-side-card tt-reveal"
      id="provenance"
      aria-labelledby="tt-provenance-heading"
    >
      <div className="tt-side-card-head">
        <h2 id="tt-provenance-heading">Provenance &amp; audits</h2>
        <span className="tt-live-tag">SQLite + SHA-256</span>
      </div>
      <ul className="tt-feed-list">
        {PROVENANCE_FEED.map((item) => (
          <li key={item.code} className="tt-feed-item">
            <div className="tt-feed-row-top">
              <code className="tt-feed-code">{item.code}</code>
              <span className="tt-feed-badge">{item.badge}</span>
            </div>
            <strong>{item.title}</strong>
            <p>{item.detail}</p>
          </li>
        ))}
      </ul>
      <div className="tt-side-card-foot">
        <span>Verified against local artifacts</span>
        <a
          href="/dashboard/decisions"
          onClick={(e) => openDashboard(e, "/dashboard/decisions")}
        >
          View decisions &rarr;
        </a>
      </div>
    </section>
  );
}

export function ComputeMatrixCard({ openDashboard }) {
  return (
    <section
      className="tt-side-card tt-reveal"
      aria-labelledby="tt-compute-heading"
    >
      <div className="tt-side-card-head">
        <h2 id="tt-compute-heading">Runtime &amp; model matrix</h2>
      </div>
      <ul className="tt-quick-list">
        {COMPUTE_SPECS.map(([label, value, href]) => (
          <li key={label}>
            <a href={href} onClick={(e) => openDashboard(e, href)}>
              <div>
                <span className="tt-quick-label">{label}</span>
                <span className="tt-quick-value">{value}</span>
              </div>
              <span aria-hidden="true">&#8599;</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState(0);
  return (
    <section
      className="tt-wb-block tt-reveal"
      id="faq"
      aria-labelledby="tt-faq-heading"
    >
      <div className="tt-wb-section-head">
        <h2 id="tt-faq-heading">Frequently asked questions</h2>
      </div>
      <div className="tt-faq-list">
        {FAQS.map(({ question, answer }, idx) => {
          const isOpen = openIndex === idx;
          const panelId = `tt-faq-panel-${idx}`;
          const btnId = `tt-faq-btn-${idx}`;
          return (
            <div
              key={question}
              className={`tt-faq-item${isOpen ? " is-open" : ""}`}
            >
              <button
                id={btnId}
                type="button"
                className="tt-faq-question"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? -1 : idx)}
              >
                <span>{question}</span>
                <span className="tt-faq-icon" aria-hidden="true">
                  {isOpen ? "-" : "+"}
                </span>
              </button>
              <div
                id={panelId}
                role="region"
                aria-labelledby={btnId}
                hidden={!isOpen}
                className="tt-faq-answer"
              >
                <p>{answer}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
