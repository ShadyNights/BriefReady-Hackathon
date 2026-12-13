"use client";

import type { Priority, Question } from "@/contracts/briefready";

type QuestionEditorCardProps = {
  item: Question;
  index: number;
  onQuestionChange: (value: string) => void;
  onPriorityChange: (value: Priority) => void;
};

export function QuestionEditorCard({ item, index, onQuestionChange, onPriorityChange }: QuestionEditorCardProps) {
  return (
    <article className="question-card">
      <div className="question-number">{String(index + 1).padStart(2, "0")}</div>
      <div className="question-content">
        <div className="question-meta">
          <span className={`priority priority-${item.priority.toLowerCase()}`}>{item.priority} priority</span>
          <label className="question-priority-control">
            Priority
            <select aria-label={`Change priority for question ${index + 1}`} value={item.priority} onChange={(event) => onPriorityChange(event.target.value as Priority)}>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </label>
        </div>
        <textarea aria-label={`Edit client question ${index + 1}`} rows={2} value={item.question} onChange={(event) => onQuestionChange(event.target.value)} />
        <p>{item.reason}</p>
      </div>
    </article>
  );
}
