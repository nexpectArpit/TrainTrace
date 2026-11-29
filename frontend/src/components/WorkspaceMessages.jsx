import React from "react";

export function WorkspaceMessages({ workspace, connectionError }) {
  const { notice, error, setError } = workspace;
  return (
    <>
      <div aria-live="polite" aria-atomic="true">
        {notice && <div className="notice">{notice}</div>}
      </div>
      {connectionError && (
        <div className="error" role="alert" aria-live="assertive">
          {connectionError}
        </div>
      )}
      {error && (
        <div className="error" role="alert" aria-live="assertive">
          {error}
          <button aria-label="Dismiss error" onClick={() => setError("")}>
            ×
          </button>
        </div>
      )}
    </>
  );
}

export function WorkspaceFooter({ online, jobs }) {
  const running = jobs.filter((job) => job.status === "RUNNING").length;
  const queued = jobs.filter((job) => job.status === "QUEUED").length;
  return (
    <footer>
      TrainTrace ·{" "}
      {online
        ? `API online · ${running} active, ${queued} queued`
        : "Backend unavailable"}
    </footer>
  );
}
