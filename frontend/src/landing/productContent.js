export const TELEMETRY_DATA = {
  dataset: "CIFAR-10",
  split: "45,000 train / 5,000 val / 10,000 test",
  epochs: [1, 2, 3, 4, 5, 6, 7, 8],
  accuracy: {
    label: "Val Accuracy",
    unit: "%",
    domainMin: 40,
    domainMax: 100,
    ticks: [40, 60, 80, 100],
    aName: "ResNet-18",
    bName: "MobileNetV2",
    a: [48.2, 61.5, 70.4, 75.8, 79.6, 82.1, 83.7, 84.6],
    b: [44.0, 56.8, 65.3, 71.1, 75.2, 78.0, 79.9, 81.2],
  },
  loss: {
    label: "Val Loss",
    unit: "",
    domainMin: 0,
    domainMax: 2.0,
    ticks: [0, 0.5, 1.0, 1.5, 2.0],
    aName: "ResNet-18",
    bName: "MobileNetV2",
    a: [1.54, 1.18, 0.92, 0.75, 0.63, 0.54, 0.49, 0.46],
    b: [1.68, 1.32, 1.07, 0.89, 0.76, 0.67, 0.61, 0.58],
  },
};

export const WORKFLOW_STAGES = [
  {
    id: "investigate",
    step: "01",
    tabLabel: "Investigate",
    headline: "Frame the hypothesis before launching a run.",
    description:
      "Create an investigation with an explicit objective, select a locked dataset split, and attach run seeds and architecture hyperparameters so every candidate starts from recorded context.",
    ctaLabel: "Open Investigations",
    ctaHref: "/dashboard/investigations",
    panelTitle: "Investigation & Run Contract",
    panelMeta: "/dashboard/investigations",
    rows: [
      ["Dataset & Split", "CIFAR-10 · 45,000 / 5,000 / 10,000"],
      ["Split Seed", "42 (recorded with dataset identity)"],
      ["Architecture", "ResNet-18 (11.2M params · ImageNet init)"],
      ["Optimizer & Schedule", "AdamW · lr 1e-3 · cosine annealing"],
    ],
  },
  {
    id: "train",
    step: "02",
    tabLabel: "Train & Observe",
    headline: "Poll live training curves as epochs complete.",
    description:
      "Runs execute through the sequential local SQLite worker or optional Kaggle BYOK GPU runner. Monitor sampled batch loss, running accuracy, throughput, and device metrics via 1000ms HTTP cursor polling.",
    ctaLabel: "Open Training",
    ctaHref: "/dashboard/training",
    panelTitle: "Live Telemetry Stream",
    panelMeta: "GET /runs/{id}/live-status?after={cursor}",
    rows: [
      ["Polling Cadence", "1000ms HTTP cursor polling"],
      ["Batch Signals", "Sampled loss, running accuracy, samples/sec"],
      ["Epoch Signals", "Train & val loss/acc, learning rate, duration"],
      ["Exportable Log", "metrics.csv + best.pt / last.pt checkpoints"],
    ],
  },
  {
    id: "compare",
    step: "03",
    tabLabel: "Compare & Audit",
    headline: "Verify repeatability before trusting a score.",
    description:
      "Overlay validation trajectories side by side, inspect parameter diffs on the same split identity, and run Protocol A (2× config replay) or Protocol B (5-seed variability) audits.",
    ctaLabel: "Compare Runs",
    ctaHref: "/dashboard/compare",
    panelTitle: "Comparison & Audit Protocols",
    panelMeta: "/dashboard/compare · /dashboard/audits",
    rows: [
      ["Candidate Diff", "ResNet-18 (84.6%) vs MobileNetV2 (81.2%)"],
      ["Protocol A", "2× config replay vs original trajectory"],
      ["Protocol B", "5-seed variability study on locked split"],
      ["Artifact Integrity", "SHA-256 checksums on weights & splits"],
    ],
  },
  {
    id: "decide",
    step: "04",
    tabLabel: "Decide & Register",
    headline: "Promote checkpoints with full decision lineage.",
    description:
      "Reserve a candidate for sealed holdout test evaluation, document rationale in decision.md, register a versioned model entry, and test predictions on uploaded images.",
    ctaLabel: "Open Registry",
    ctaHref: "/dashboard/registry",
    panelTitle: "Sealed Evaluation & Registry",
    panelMeta: "/dashboard/decisions · /dashboard/registry",
    rows: [
      ["Holdout Partition", "10,000 sealed test samples (evaluated once)"],
      ["Decision Record", "decision.md + evaluation.json + confusion matrix"],
      ["Notebook Export", "Standalone .ipynb training & analysis export"],
      ["Serving & Inference", "Active version comparison on uploaded images"],
    ],
  },
];

export const CAPABILITIES = [
  {
    index: "01",
    title: "Datasets & Locked Splits",
    description:
      "Train across CIFAR-10, CIFAR-100 (45,000 train / 5,000 val / 10,000 test), MNIST, Fashion-MNIST, and SVHN with deterministic split seeds and sealed test partitions.",
    specs: ["CIFAR-10 / 100", "45k / 5k / 10k", "MNIST · FMNIST · SVHN"],
  },
  {
    index: "02",
    title: "4 Model Families",
    description:
      "Configure CustomCNN (2 to 6 conv blocks, 8 to 128 width, classifier width, dropout) or select ResNet-18, MobileNetV2, and EfficientNet-B0 with optional ImageNet init.",
    specs: [
      "CustomCNN (620k+)",
      "ResNet-18 (11.2M)",
      "MobileNetV2 · EffNet-B0",
    ],
  },
  {
    index: "03",
    title: "Live Polling & CSV",
    description:
      "Track sampled batch loss, running accuracy, throughput, and device memory over 1000ms HTTP cursor polling with smoothing, log scales, and CSV exports.",
    specs: ["1000ms HTTP poll", "Smoothing & log axis", "metrics.csv"],
  },
  {
    index: "04",
    title: "Protocol A/B Audits",
    description:
      "Stress-test experiment stability with Protocol A (2× configuration replay vs original trajectory) and Protocol B (5-seed variability across a fixed split).",
    specs: ["Protocol A: 2× replay", "Protocol B: 5-seed", "SHA-256 digests"],
  },
  {
    index: "05",
    title: "Decision Lineage",
    description:
      "Connect hypotheses, run diffs, sealed holdout evaluation reports, confusion matrices, rationale notes, and standalone .ipynb notebooks to each outcome.",
    specs: ["decision.md", "evaluation.json", ".ipynb export"],
  },
  {
    index: "06",
    title: "Versioned Registry & Inference",
    description:
      "Register verified .pt checkpoints with frozen lineage, activate production versions, and compare checkpoint class predictions and confidence on uploaded images.",
    specs: ["best.pt / last.pt", "Frozen lineage", "Image inference"],
  },
];

export const EXECUTION_SPECS = [
  {
    label: "Local Queue",
    value: "Sequential single-worker SQLite pipeline (zero external broker)",
  },
  {
    label: "Training Runtime",
    value: "PyTorch >= 2.4 on Apple MPS, CUDA, or CPU",
  },
  {
    label: "Telemetry Transport",
    value: "1000ms HTTP cursor polling (GET /runs/{id}/live-status)",
  },
  {
    label: "Optional Cloud GPU",
    value: "Kaggle BYOK runner (kaggle==2.2.5) with local artifact sync",
  },
  {
    label: "Repeatability Audits",
    value: "Protocol A (2× config replay) & Protocol B (5-seed variability)",
  },
];

export const ARTIFACT_FILES = [
  ["best.pt / last.pt", "Weights & optimizer state checkpoints"],
  ["metrics.csv", "Epoch & sampled batch telemetry log"],
  ["evaluation.json", "Sealed 10,000-sample holdout metrics"],
  ["confusion_matrix.png", "Per-class holdout confusion matrix"],
  ["decision.md", "Human rationale & promotion record"],
  ["<run-id>.ipynb", "Standalone training & analysis notebook"],
];

export const FAQS = [
  {
    question: "Where do training jobs execute and how are they queued?",
    answer:
      "By default, TrainTrace queues runs sequentially in a single-worker local SQLite pipeline using PyTorch (>= 2.4) on Apple MPS, CUDA, or CPU. You can also configure optional Kaggle BYOK execution (kaggle==2.2.5) to submit a generated script, poll status over HTTP, and pull artifacts back locally.",
  },
  {
    question: "How does TrainTrace separate validation and final test splits?",
    answer:
      "Datasets like CIFAR-10 and CIFAR-100 use a locked 45,000 train / 5,000 validation / 10,000 holdout test partition keyed by split_seed. Validation curves guide run comparison and checkpoint selection, while the 10,000-sample holdout test partition is reserved for final candidate evaluation.",
  },
  {
    question: "What artifacts and formats can I inspect or export?",
    answer:
      "Every completed run stores artifacts under backend/storage/artifacts/runs/<run-id>/ with SHA-256 checksums, including best.pt and last.pt checkpoints, metrics.csv, evaluation.json, confusion_matrix.png, decision.md, and standalone .ipynb notebooks exported from the workspace UI/API.",
  },
  {
    question:
      "Is single-image prediction confidence the same as model accuracy?",
    answer:
      "No. Prediction confidence in the Inference screen reflects softmax probabilities for one uploaded image, while dataset accuracy measures performance across labeled validation or holdout test examples. Real-world uploads may differ from training distribution.",
  },
];
