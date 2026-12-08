import { useState } from 'react';
import { X, Check, Heart, DollarSign } from 'lucide-react';
import { useWishlist } from '../context/WishlistContext';

export default function EditWishlistModal({ car, isOpen, onClose }) {
  const { updateWishlistMeta } = useWishlist();

  const [priority, setPriority] = useState(car?.meta?.priority || 'medium');
  const [note, setNote] = useState(car?.meta?.note || '');
  const [targetPrice, setTargetPrice] = useState(car?.meta?.targetPrice || '');
  const [saved, setSaved] = useState(false);

  if (!isOpen || !car) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    updateWishlistMeta(car.id, {
      priority,
      note,
      targetPrice: targetPrice ? parseInt(targetPrice) : null,
    });
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-lg bg-surface-900 border border-red-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl z-10 animate-fade-in-up">
        {/* Header */}
        <div className="flex items-center justify-between pb-5 border-b border-white/10 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/30 flex items-center justify-center">
              <Heart className="w-5 h-5 text-red-400 fill-current" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">Edit Wishlist Item</h2>
              <p className="text-xs text-surface-200/50 truncate max-w-[240px]">
                {car.year} {car.title}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-surface-200/50 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Priority selector */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-surface-200/60 mb-2">
              Wishlist Priority
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: 'high', label: '🔥 High', desc: 'Must buy' },
                { id: 'medium', label: '⭐ Medium', desc: 'Interested' },
                { id: 'low', label: '👀 Low', desc: 'Watching' },
              ].map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => setPriority(p.id)}
                  className={`p-3 rounded-xl border text-center transition-all ${
                    priority === p.id
                      ? 'border-red-500/60 bg-red-500/15 text-white ring-1 ring-red-500/50'
                      : 'border-white/10 bg-surface-800/40 text-surface-200/60 hover:border-white/20'
                  }`}
                >
                  <p className="font-semibold text-xs">{p.label}</p>
                  <p className="text-[10px] text-surface-200/40 mt-0.5">{p.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Target Price */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-surface-200/60 mb-1.5 flex items-center justify-between">
              <span>Target Budget / Offer Price</span>
              <span className="text-[11px] text-surface-200/40 normal-case font-normal">
                Listed: ${car.price.toLocaleString()}
              </span>
            </label>
            <div className="relative">
              <DollarSign className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-200/40" />
              <input
                type="number"
                placeholder="e.g. 75000"
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-surface-800 border border-white/10 text-white text-sm focus:outline-none focus:border-red-500/50"
              />
            </div>
          </div>

          {/* Personal Notes */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-surface-200/60 mb-1.5">
              Personal Notes
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Schedule test drive next week, check CarFax report, negotiate trade-in..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-surface-800 border border-white/10 text-white text-sm focus:outline-none focus:border-red-500/50 resize-none placeholder-surface-200/30"
            />
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-surface-200/70 hover:text-white hover:bg-white/5 font-medium text-xs transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saved}
              className="px-5 py-2.5 rounded-xl text-white font-semibold text-xs bg-gradient-to-r from-red-500 to-primary-600 hover:opacity-90 shadow-lg shadow-red-500/20 transition-all flex items-center gap-2"
            >
              {saved ? (
                <>
                  <Check className="w-3.5 h-3.5 text-white" />
                  Saved!
                </>
              ) : (
                'Save Wishlist Details'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
