import React from 'react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="orbit-confirm-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="orbit-panel w-full max-w-md border border-slate-400/25 p-6 shadow-2xl">
        <h3 id="orbit-confirm-title" className="font-display text-xl font-semibold text-slate-50">
          {title}
        </h3>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{description}</p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] border border-slate-400/25 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-300/45 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[40px] border border-rose-400/60 bg-rose-500/20 px-4 py-2 text-xs font-medium text-rose-100 transition-colors hover:bg-rose-500/32"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
