"use client";

import { Check, Eye, LockKeyhole, ShieldAlert, WandSparkles } from "lucide-react";
import type { SensitiveFinding } from "@/lib/intake-security.mjs";

type SecureIntakePanelProps = {
  findings: SensitiveFinding[];
  hasSource: boolean;
  allowSensitiveSubmit: boolean;
  onAllowSensitiveSubmitChange: (allowed: boolean) => void;
  onRedactAll: () => void;
};

export function SecureIntakePanel({ findings, hasSource, allowSensitiveSubmit, onAllowSensitiveSubmitChange, onRedactAll }: SecureIntakePanelProps) {
  if (!hasSource) return null;
  if (!findings.length) return <div className="secure-intake-safe" role="status"><LockKeyhole size={15} /><span><strong>Local secure-intake check complete.</strong> No patterns covered by the current detector were found. This is a heuristic check, not a guarantee that the text contains no sensitive information.</span></div>;
  const credentialCount = findings.filter((item) => item.severity === "high").length;
  return (
    <section className="secure-intake-panel" aria-labelledby="secure-intake-title" aria-live="polite">
      <div className="secure-intake-head"><span className="secure-intake-icon">{credentialCount ? <ShieldAlert size={18} /> : <LockKeyhole size={18} />}</span><div><h3 id="secure-intake-title">Secure intake check</h3><p>{findings.length} possible sensitive item{findings.length === 1 ? "" : "s"} detected before provider processing.</p></div><span className={credentialCount ? "secure-risk high" : "secure-risk medium"}>{credentialCount ? `${credentialCount} high risk` : "Review recommended"}</span></div>
      <div className="secure-findings">{findings.map((finding) => <div className="secure-finding" key={finding.id}>
        <span className={`secure-finding-dot ${finding.severity}`} /><div className="secure-finding-copy"><strong>{finding.label}</strong><code>{finding.maskedValue}</code><p>{finding.advice}</p></div><span className={`secure-finding-level ${finding.severity}`}>{finding.severity === "high" ? "Credential" : "Personal data"}</span>
      </div>)}</div>
      <div className="secure-intake-actions"><button className="secure-redact-button" type="button" onClick={onRedactAll}><WandSparkles size={15} /> Redact all detected values</button>
        <label className="secure-allow-label"><input type="checkbox" checked={allowSensitiveSubmit} onChange={(event) => onAllowSensitiveSubmitChange(event.target.checked)} /><span><Check size={12} /></span><span>I reviewed these findings and explicitly approve sending the request as written.</span></label></div>
      <p className="secure-intake-footnote"><Eye size={13} /> Possible matches only. The scan runs locally in your browser; it does not transmit matched values. Redaction updates the request before analysis.</p>
    </section>
  );
}
