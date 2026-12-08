import { Trash2, X } from 'lucide-react';

export default function DeleteConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title = 'Delete Item?',
  message = 'Are you sure you want to delete this? This action cannot be undone.',
  confirmText = 'Yes, Delete',
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
        onClick={onClose}
      />

      {/* Dialog */}
      <div className="relative w-full max-w-md bg-surface-900 border border-red-500/30 rounded-3xl p-6 sm:p-7 shadow-2xl z-10 animate-fade-in-up text-center">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl text-surface-200/50 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-14 h-14 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center mx-auto mb-4 text-red-400">
          <Trash2 className="w-6 h-6" />
        </div>

        <h3 className="font-display text-xl font-bold text-white mb-2">{title}</h3>
        <p className="text-surface-200/60 text-xs sm:text-sm leading-relaxed mb-6">{message}</p>

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-1/2 py-2.5 rounded-xl text-surface-200 hover:text-white bg-surface-800 hover:bg-surface-700 font-semibold text-xs transition-all border border-white/5"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="w-1/2 py-2.5 rounded-xl text-white bg-red-600 hover:bg-red-500 font-semibold text-xs transition-all shadow-lg shadow-red-600/30"
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
