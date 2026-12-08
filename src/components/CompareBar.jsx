import { Link, useLocation } from 'react-router-dom';
import { X, ArrowRight, BarChart2 } from 'lucide-react';
import { useCompare } from '../context/CompareContext';
import { resolveImageUrl, DEFAULT_CAR_IMAGE } from '../utils/imageUrl';

export default function CompareBar() {
  const { compareList, removeFromCompare, clearCompare } = useCompare();
  const location = useLocation();

  // Don't show on compare page or when nothing selected
  if (compareList.length === 0 || location.pathname === '/compare') return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 animate-slide-up">
      <div className="glass border-t border-primary-500/20 shadow-2xl shadow-primary-500/10">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center gap-3 overflow-x-auto">
            {/* Label */}
            <div className="shrink-0 flex items-center gap-2 mr-1">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
                <BarChart2 className="w-4 h-4 text-white" />
              </div>
              <div className="hidden sm:block">
                <p className="text-xs font-bold text-white leading-none">Compare</p>
                <p className="text-[10px] text-surface-300/60 mt-0.5">{compareList.length}/4 selected</p>
              </div>
            </div>

            {/* Divider */}
            <div className="w-px h-10 bg-white/10 shrink-0" />

            {/* Car Thumbnails */}
            <div className="flex items-center gap-2 flex-1 overflow-x-auto">
              {compareList.map((car) => (
                <div
                  key={car.id}
                  className="shrink-0 flex items-center gap-2 glass-light rounded-xl px-2 py-1.5 border border-white/10"
                >
                  <img
                    src={resolveImageUrl(car.image)}
                    alt={car.title}
                    className="w-10 h-8 object-cover rounded-lg"
                    onError={(e) => { e.currentTarget.src = DEFAULT_CAR_IMAGE; }}
                  />
                  <div className="hidden sm:block max-w-[100px]">
                    <p className="text-[11px] font-semibold text-white truncate leading-tight">{car.title}</p>
                    <p className="text-[10px] text-surface-300/50">{car.year}</p>
                  </div>
                  <button
                    onClick={() => removeFromCompare(car.id)}
                    className="w-5 h-5 rounded-md flex items-center justify-center hover:bg-red-500/20 text-surface-300/50 hover:text-red-400 transition-colors ml-1"
                    title="Remove"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}

              {/* Empty slots */}
              {Array.from({ length: 4 - compareList.length }).map((_, i) => (
                <div
                  key={`empty-${i}`}
                  className="shrink-0 w-14 h-11 rounded-xl border border-dashed border-white/15 flex items-center justify-center"
                >
                  <span className="text-white/20 text-lg font-light">+</span>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="shrink-0 flex items-center gap-2">
              <button
                onClick={clearCompare}
                className="hidden sm:block text-xs text-surface-300/50 hover:text-red-400 transition-colors px-2 py-1"
              >
                Clear
              </button>
              <Link
                to="/compare"
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white price-gradient glow-primary transition-all duration-300 ${
                  compareList.length < 2 ? 'opacity-50 pointer-events-none' : ''
                }`}
              >
                <span className="hidden sm:inline">Compare</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

