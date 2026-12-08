import { Link, useNavigate } from 'react-router-dom';
import { X, Plus, ArrowRight, Star, MapPin, Fuel, Gauge, Zap, Trophy } from 'lucide-react';
import { useCompare } from '../context/CompareContext';
import { resolveImageUrl, DEFAULT_CAR_IMAGE } from '../utils/imageUrl';
import { useState } from 'react';

const SPEC_ROWS = [
  { key: 'price',        label: 'Price',        format: (v) => `$${Number(v).toLocaleString()}`, numeric: true, bestLow: true },
  { key: 'year',         label: 'Year',         format: (v) => v,                                numeric: true, bestLow: false },
  { key: 'mileage',      label: 'Mileage',      format: (v) => `${Number(v).toLocaleString()} mi`, numeric: true, bestLow: true },
  { key: 'horsepower',   label: 'Horsepower',   format: (v) => `${v} hp`,                        numeric: true, bestLow: false },
  { key: 'engine',       label: 'Engine',       format: (v) => v,                                numeric: false },
  { key: 'drivetrain',   label: 'Drivetrain',   format: (v) => v,                                numeric: false },
  { key: 'transmission', label: 'Transmission', format: (v) => v,                                numeric: false },
  { key: 'fuel',         label: 'Fuel Type',    format: (v) => v,                                numeric: false },
  { key: 'color',        label: 'Color',        format: (v) => v,                                numeric: false },
  { key: 'location',     label: 'Location',     format: (v) => v,                                numeric: false },
  { key: 'seller',       label: 'Seller',       format: (v) => v,                                numeric: false },
  { key: 'rating',       label: 'Rating',       format: (v) => v ? `${v} ★` : '—',              numeric: true, bestLow: false },
];

function getBestIndex(cars, key, bestLow) {
  const vals = cars.map((c) => Number(c[key]));
  if (vals.some(isNaN)) return -1;
  const best = bestLow ? Math.min(...vals) : Math.max(...vals);
  const idx = vals.indexOf(best);
  // Only highlight if there's a clear winner
  return vals.filter((v) => v === best).length === 1 ? idx : -1;
}

function CarImageCell({ car, onRemove }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="relative">
      <div className="relative h-44 overflow-hidden rounded-xl mb-3">
        {!loaded && <div className="absolute inset-0 bg-surface-800 shimmer rounded-xl" />}
        <img
          src={resolveImageUrl(car.image)}
          alt={`${car.year} ${car.title}`}
          className={`w-full h-full object-cover transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`}
          onLoad={() => setLoaded(true)}
          onError={(e) => { if (e.currentTarget.src !== DEFAULT_CAR_IMAGE) e.currentTarget.src = DEFAULT_CAR_IMAGE; setLoaded(true); }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-surface-950/70 via-transparent to-transparent rounded-xl" />
        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-lg text-[10px] font-semibold uppercase tracking-wide text-white glass">
          {car.category}
        </span>
      </div>
      <button
        onClick={() => onRemove(car.id)}
        className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-red-500/80 hover:bg-red-500 text-white flex items-center justify-center transition-all duration-200 shadow-lg"
        title="Remove from comparison"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default function ComparePage() {
  const { compareList, removeFromCompare, clearCompare } = useCompare();
  const navigate = useNavigate();

  if (compareList.length < 2) {
    return (
      <div className="min-h-screen pt-24 pb-20 flex flex-col items-center justify-center px-4">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary-500/20 to-accent-500/20 border border-primary-500/20 flex items-center justify-center mx-auto mb-6">
            <Trophy className="w-10 h-10 text-primary-400" />
          </div>
          <h1 className="font-display text-3xl font-bold text-white mb-3">Compare Cars</h1>
          <p className="text-surface-300/70 mb-8">
            {compareList.length === 0
              ? 'Add at least 2 cars to start comparing them side-by-side.'
              : 'You need at least 2 cars to compare. Add one more from the browse page.'}
          </p>
          {compareList.length === 1 && (
            <div className="glass-light rounded-2xl p-4 mb-6 flex items-center gap-3">
              <img
                src={resolveImageUrl(compareList[0].image)}
                alt={compareList[0].title}
                className="w-16 h-12 object-cover rounded-xl"
                onError={(e) => { e.currentTarget.src = DEFAULT_CAR_IMAGE; }}
              />
              <div className="text-left">
                <p className="text-sm font-semibold text-white">{compareList[0].title}</p>
                <p className="text-xs text-surface-300/60">{compareList[0].year}</p>
              </div>
              <button onClick={() => removeFromCompare(compareList[0].id)} className="ml-auto p-1.5 rounded-lg hover:bg-white/10 text-surface-300/60 hover:text-red-400 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <Link
            to="/browse"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white price-gradient glow-primary transition-all duration-300"
          >
            <Plus className="w-4 h-4" />
            Browse Cars to Compare
          </Link>
        </div>
      </div>
    );
  }

  const cars = compareList;
  const colWidth = cars.length === 2 ? 'w-1/2' : cars.length === 3 ? 'w-1/3' : 'w-1/4';

  return (
    <div className="min-h-screen pt-24 pb-32 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
              Compare <span className="gradient-text">Cars</span>
            </h1>
            <p className="text-surface-300/60 mt-1 text-sm">
              Comparing {cars.length} vehicle{cars.length > 1 ? 's' : ''} side-by-side
            </p>
          </div>
          <div className="flex items-center gap-3">
            {cars.length < 4 && (
              <Link
                to="/browse"
                className="hidden sm:flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white glass border border-white/10 hover:border-primary-500/40 transition-all duration-300"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Car
              </Link>
            )}
            <button
              onClick={clearCompare}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-surface-300/70 hover:text-red-400 glass border border-white/10 hover:border-red-500/30 transition-all duration-300"
            >
              <X className="w-3.5 h-3.5" />
              Clear All
            </button>
          </div>
        </div>

        {/* Comparison Table */}
        <div className="glass rounded-2xl overflow-hidden border border-white/5">
          {/* Car Headers */}
          <div className="grid border-b border-white/5" style={{ gridTemplateColumns: `180px repeat(${cars.length}, 1fr)` }}>
            <div className="p-4 border-r border-white/5 flex items-end">
              <span className="text-xs font-semibold text-surface-300/40 uppercase tracking-wider">Spec</span>
            </div>
            {cars.map((car) => (
              <div key={car.id} className="p-4 border-r border-white/5 last:border-r-0">
                <CarImageCell car={car} onRemove={removeFromCompare} />
                <h3 className="font-display text-base font-bold text-white leading-tight">{car.title}</h3>
                <p className="text-xs text-surface-300/50 mt-0.5 mb-2">{car.year}</p>
                <p className="text-xl font-display font-bold gradient-text mb-3">${car.price.toLocaleString()}</p>
                <div className="flex gap-2">
                  <Link
                    to={`/car/${car.id}`}
                    className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-white/5 border border-white/10 hover:border-primary-500/40 hover:bg-primary-600/20 transition-all duration-300"
                  >
                    Details <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Spec Rows */}
          {SPEC_ROWS.map((row, rowIdx) => {
            const bestIdx = row.numeric ? getBestIndex(cars, row.key, row.bestLow) : -1;
            return (
              <div
                key={row.key}
                className={`grid border-b border-white/5 last:border-b-0 ${rowIdx % 2 === 0 ? 'bg-white/[0.02]' : ''}`}
                style={{ gridTemplateColumns: `180px repeat(${cars.length}, 1fr)` }}
              >
                <div className="p-3 px-4 border-r border-white/5 flex items-center">
                  <span className="text-xs font-semibold text-surface-300/50">{row.label}</span>
                </div>
                {cars.map((car, cIdx) => {
                  const val = car[row.key];
                  const isBest = bestIdx === cIdx;
                  return (
                    <div
                      key={car.id}
                      className={`p-3 px-4 border-r border-white/5 last:border-r-0 flex items-center gap-2 ${isBest ? 'bg-primary-500/10' : ''}`}
                    >
                      {isBest && <Trophy className="w-3 h-3 text-primary-400 shrink-0" />}
                      <span className={`text-sm font-medium ${isBest ? 'text-primary-300 font-semibold' : 'text-surface-200/80'}`}>
                        {val !== undefined && val !== null && val !== '' ? row.format(val) : '—'}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}

          {/* Badges row */}
          <div
            className="grid border-b border-white/5 bg-white/[0.02]"
            style={{ gridTemplateColumns: `180px repeat(${cars.length}, 1fr)` }}
          >
            <div className="p-3 px-4 border-r border-white/5 flex items-center">
              <span className="text-xs font-semibold text-surface-300/50">Badges</span>
            </div>
            {cars.map((car) => (
              <div key={car.id} className="p-3 px-4 border-r border-white/5 last:border-r-0 flex flex-wrap gap-1 items-center">
                {car.badges && car.badges.length > 0
                  ? car.badges.map((b) => (
                      <span key={b} className="px-2 py-0.5 rounded-lg text-[10px] font-semibold uppercase tracking-wide text-white price-gradient">
                        {b}
                      </span>
                    ))
                  : <span className="text-sm text-surface-300/40">—</span>
                }
              </div>
            ))}
          </div>
        </div>

        {/* Add more */}
        {cars.length < 4 && (
          <div className="mt-6 text-center">
            <Link
              to="/browse"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white glass border border-white/10 hover:border-primary-500/40 hover:bg-primary-600/10 transition-all duration-300"
            >
              <Plus className="w-4 h-4" />
              Add another car ({4 - cars.length} slot{4 - cars.length !== 1 ? 's' : ''} left)
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

