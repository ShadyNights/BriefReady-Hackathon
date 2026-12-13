import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";

export default function NotFound() {
  return (
    <main className="route-state">
      <section className="route-state-card" aria-labelledby="not-found-title">
        <span className="route-state-icon"><FileQuestion size={23} aria-hidden="true" /></span>
        <span className="mini-label">404 · PAGE NOT FOUND</span>
        <h1 id="not-found-title">This page does not exist.</h1>
        <p>The BriefReady workspace is available from the home page.</p>
        <Link className="primary-button route-state-button" href="/">
          <ArrowLeft size={15} aria-hidden="true" /> Return to BriefReady
        </Link>
      </section>
    </main>
  );
}
