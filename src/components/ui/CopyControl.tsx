"use client";

import { useState } from "react";
import { Copy, LoaderCircle } from "lucide-react";

type CopyControlProps = {
  label: string;
  value: string;
  compact?: boolean;
  onCopied: (message: string) => void;
};

export function CopyControl({ label, value, compact = false, onCopied }: CopyControlProps) {
  const [busy, setBusy] = useState(false);

  async function copy() {
    setBusy(true);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const field = document.createElement("textarea");
        field.value = value;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        field.style.pointerEvents = "none";
        document.body.appendChild(field);
        field.select();
        const copied = document.execCommand("copy");
        field.remove();
        if (!copied) throw new Error("Clipboard copy was unavailable.");
      }
      onCopied(`${label} copied to clipboard.`);
    } catch {
      onCopied("Clipboard access was blocked. Select the content and copy it manually.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className={compact ? "icon-button" : "secondary-button"}
      onClick={copy}
      title={`Copy ${label}`}
      aria-label={`Copy ${label}`}
      disabled={busy || !value.trim()}
    >
      {busy ? <LoaderCircle className="spin" size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
      {compact ? null : <span>Copy {label}</span>}
    </button>
  );
}
