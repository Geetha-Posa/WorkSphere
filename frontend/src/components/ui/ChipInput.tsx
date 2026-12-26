import React from 'react';

export interface ChipInputProps {
  label: string;
  htmlFor: string;
  counterId?: string;
  counterText?: string;
  counterWarning?: boolean;
  chipsBoxId?: string;
  chips: string[];
  emptyText: string;
  onRemoveChip: (chip: string) => void;
  inputNode: React.ReactNode;
  addButtonNode: React.ReactNode;
  hintNode?: React.ReactNode;
  suggestionsNode?: React.ReactNode;
}

export const ChipInput: React.FC<ChipInputProps> = ({
  label,
  htmlFor,
  counterId,
  counterText,
  counterWarning = false,
  chipsBoxId,
  chips,
  emptyText,
  onRemoveChip,
  inputNode,
  addButtonNode,
  hintNode,
  suggestionsNode,
}) => (
  <div>
    <div className="flex items-center justify-between mb-1.5">
      <label htmlFor={htmlFor} className="block text-[12px] font-medium text-[var(--ws-text-secondary)]">
        {label}
      </label>
      {counterText && (
        <span
          id={counterId}
          className={`text-[12px] font-mono tabular-nums ${
            counterWarning ? 'text-[var(--ws-warning-text)] font-medium' : 'text-[var(--ws-text-muted)]'
          }`}
        >
          {counterText}
        </span>
      )}
    </div>

    <div
      id={chipsBoxId}
      className="flex flex-wrap gap-2 min-h-[44px] p-3 border border-[var(--ws-border-subtle)] rounded-[10px] bg-[var(--ws-glass-surface-strong)] mb-2.5"
    >
      {chips.length === 0 ? (
        <span className="text-[12px] text-[var(--ws-text-muted)] self-center">{emptyText}</span>
      ) : (
        chips.map((chip) => (
          <span
            key={chip}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[999px] text-[12px] font-medium bg-[var(--ws-primary-tint)] text-[var(--ws-primary)] border border-[var(--ws-primary-border)]"
          >
            <span>{chip}</span>
            <button
              type="button"
              onClick={() => onRemoveChip(chip)}
              aria-label={`Remove ${chip}`}
              className="text-[var(--ws-primary)]/75 hover:text-[var(--ws-primary)] cursor-pointer leading-none focus:outline-none"
            >
              &times;
            </button>
          </span>
        ))
      )}
    </div>

    <div className="flex gap-2">
      {inputNode}
      {addButtonNode}
    </div>

    {hintNode}
    {suggestionsNode}
  </div>
);
