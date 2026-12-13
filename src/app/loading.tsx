export default function Loading() {
  return (
    <main className="route-state" aria-busy="true" aria-live="polite">
      <div className="route-state-card">
        <span className="route-state-mark" aria-hidden="true">BR</span>
        <div className="route-state-spinner" aria-hidden="true" />
        <h1>Preparing your workspace</h1>
        <p>BriefReady is loading the project review workspace.</p>
        <div className="route-state-skeleton" aria-hidden="true">
          <span /><span /><span />
        </div>
      </div>
    </main>
  );
}
