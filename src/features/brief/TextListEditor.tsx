"use client";

import { Plus, X } from "lucide-react";

type TextListEditorProps = {
  title: string;
  items: string[];
  onChange: (items: string[]) => void;
  emptyText?: string;
};

export function TextListEditor({ title, items, onChange, emptyText }: TextListEditorProps) {
  return (
    <div className="editor-group">
      <div className="editor-group-head">
        <label>{title}</label>
        <button className="text-action" type="button" onClick={() => onChange([...items.filter((item) => item !== "To be confirmed"), ""])}>
          <Plus size={14} aria-hidden="true" /> Add item
        </button>
      </div>
      {items.length === 0 ? (
        <p className="empty-inline">{emptyText || "Nothing listed yet. Add an item when it is confirmed."}</p>
      ) : items.map((item, index) => (
        <div className="editable-row" key={`${title}-${index}`}>
          <textarea
            aria-label={`${title} item ${index + 1}`}
            rows={Math.max(1, Math.min(3, Math.ceil(item.length / 76)))}
            value={item}
            onChange={(event) => onChange(items.map((value, itemIndex) => itemIndex === index ? event.target.value : value))}
          />
          <button
            className="icon-button subtle-danger"
            type="button"
            aria-label={`Remove ${title} item ${index + 1}`}
            onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
