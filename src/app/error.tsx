"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

type AppErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function AppError({ error, reset }: AppErrorProps) {
  useEffect(() => {
    // Keep diagnostics non-sensitive. Never send the project request or user content here.
    console.error("[BriefReady] route error", { name: error.name, digest: error.digest });
  }, [error]);

  return (
    <main className="route-state">
      <section className="route-state-card" role="alert" aria-labelledby="route-error-title">
        <span className="route-state-icon route-state-icon-error"><AlertTriangle size={23} aria-hidden="true" /></span>
        <span className="mini-label">WORKSPACE ERROR</span>
        <h1 id="route-error-title">This workspace could not be displayed.</h1>
        <p>Your project request has not been intentionally saved by BriefReady. Reload this section and try again.</p>
        <button className="primary-button route-state-button" type="button" onClick={reset}>
          <RefreshCw size={15} aria-hidden="true" /> Try again
        </button>
        {error.digest && <small className="route-error-reference">Reference: {error.digest}</small>}
      </section>
    </main>
  );
}
