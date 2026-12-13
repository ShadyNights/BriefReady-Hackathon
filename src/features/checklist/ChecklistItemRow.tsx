"use client";

import { Check } from "lucide-react";
import type { ChecklistItem } from "@/contracts/briefready";

type ChecklistItemRowProps = {
  item: ChecklistItem;
  label: string;
  rows: number;
  onToggle: (completed: boolean) => void;
  onTextChange: (text: string) => void;
};

export function ChecklistItemRow({ item, label, rows, onToggle, onTextChange }: ChecklistItemRowProps) {
  return (
    <div className={`checklist-row ${item.completed ? "checked" : ""}`}>
      <label>
        <input type="checkbox" checked={item.completed} onChange={(event) => onToggle(event.target.checked)} aria-label={`Mark ${label} as ${item.completed ? "incomplete" : "complete"}`} />
        <span className="custom-check"><Check size={12} aria-hidden="true" /></span>
      </label>
      <textarea aria-label={`Edit ${label}`} rows={rows} value={item.text} onChange={(event) => onTextChange(event.target.value)} />
    </div>
  );
}
