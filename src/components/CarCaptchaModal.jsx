import { useState, useMemo, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check, X, RotateCw, ShieldCheck,
  Sparkles, ArrowRight, CheckCircle2, ChevronRight, Car, CheckCheck,
  HelpCircle, Compass, Flame, DollarSign, Zap, Sliders, ChevronLeft
} from 'lucide-react';
import { carListings } from '../data/cars';
import { useListings } from '../context/ListingsContext';
import { useCarCaptcha } from '../context/CarCaptchaContext';
import { resolveImageUrl } from '../utils/imageUrl';

// Questions definitions
const VEHICLE_STYLES = [
  { id: 'any', label: 'All Styles / Open to Anything', icon: '✨', description: 'Surprise me with all types' },
  { id: 'sedan', label: 'Sedan / Daily Commuter', icon: '🚘', category: 'Sedan', description: 'Civic, Camry, Corolla, Accord' },
  { id: 'suv', label: 'SUV & Family Crossover', icon: '🚙', category: 'SUV', description: 'RAV4, CR-V, Outback, Range Rover' },
  { id: 'sports', label: 'Sports & Performance', icon: '🏎️', category: 'Sports', description: 'Porsche 911, Corvette, Golf GTI, M4' },
  { id: 'truck', label: 'Truck & Pickup', icon: '🛻', category: 'Truck', description: 'Ranger, Colorado, Raptor, TRX' },
  { id: 'electric', label: 'Electric & Hybrid', icon: '⚡', category: 'Electric', description: 'Tesla Plaid, Taycan, Lucid Air' },
];

const BUDGET_OPTIONS = [
  { id: 'any', label: 'Any Budget', min: 0, max: Infinity, description: 'All price brackets' },
  { id: 'under30k', label: 'Under $30,000', min: 0, max: 30000, description: 'Affordable, reliable regular cars' },
  { id: '30k-60k', label: '$30,000 - $60,000', min: 30000, max: 60000, description: 'Popular, feature-packed sweet spot' },
  { id: '60k-100k', label: '$60,000 - $100,000', min: 60000, max: 100000, description: 'Premium luxury & track beasts' },
  { id: 'over100k', label: '$100,000+', min: 100000, max: Infinity, description: 'Exotics, supercars & flagships' },
];

const PRIORITY_OPTIONS = [
  { id: 'any', label: 'Balanced Overall', icon: '⚖️' },
  { id: 'efficiency', label: 'Fuel Economy & Reliability', icon: '⛽' },
  { id: 'speed', label: 'High Speed & Horsepower', icon: '🚀' },
  { id: 'comfort', label: 'Luxury & Cabin Tech', icon: '🛋️' },
  { id: 'awd', label: 'AWD / All-Weather Traction', icon: '🏔️' },
];

// Helper: Calculate similar cars given selected cars
function computeSimilarCars(selectedCars, allCars, limit = 4) {
  if (!selectedCars || selectedCars.length === 0) return [];

  const selectedIds = new Set(selectedCars.map((c) => c.id));
  const candidatePool = allCars.filter((c) => !selectedIds.has(c.id));

  // Compute averages
  const avgPrice = selectedCars.reduce((sum, c) => sum + Number(c.price), 0) / selectedCars.length;
  const avgHp = selectedCars.reduce((sum, c) => sum + Number(c.horsepower || 200), 0) / selectedCars.length;
  const selectedCategories = new Set(selectedCars.map((c) => c.category));
  const selectedFuels = new Set(selectedCars.map((c) => c.fuel));

  const scored = candidatePool.map((car) => {
    let score = 0;
    // 1. Same category bonus (40 pts)
    if (selectedCategories.has(car.category)) {
      score += 40;
    }
    // 2. Price proximity bonus (up to 30 pts)
    const priceRatio = Math.abs(car.price - avgPrice) / avgPrice;
    if (priceRatio < 0.20) score += 30;
    else if (priceRatio < 0.40) score += 20;
    else if (priceRatio < 0.60) score += 10;

    // 3. Horsepower proximity bonus (up to 15 pts)
    const hpDiff = Math.abs(Number(car.horsepower || 200) - avgHp);
    if (hpDiff < 50) score += 15;
    else if (hpDiff < 100) score += 10;
    else if (hpDiff < 150) score += 5;

    // 4. Same fuel type (10 pts)
    if (selectedFuels.has(car.fuel)) {
      score += 10;
    }

    // 5. AWD bonus if user selected AWD
    const hasAwd = selectedCars.some((c) => c.drivetrain && (c.drivetrain.includes('AWD') || c.drivetrain.includes('4WD') || c.drivetrain.includes('4x4')));
    if (hasAwd && car.drivetrain && (car.drivetrain.includes('AWD') || car.drivetrain.includes('4WD') || car.drivetrain.includes('4x4'))) {
      score += 5;
    }

    return { car, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.car);
}

export default function CarCaptchaModal() {
  const navigate = useNavigate();
  const { userListings } = useListings();
  const { isCaptchaOpen, closeCaptcha, applyCaptchaFilter } = useCarCaptcha();
  const allCars = useMemo(() => [...userListings, ...carListings], [userListings]);

  // Step state: 'questions' | 'pick' | 'results'
  const [step, setStep] = useState('questions');

  // Question answers
  const [selectedStyle, setSelectedStyle] = useState('any');
  const [selectedBudget, setSelectedBudget] = useState('any');
  const [selectedPriority, setSelectedPriority] = useState('any');

  // Pick state
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [shuffleSeed, setShuffleSeed] = useState(0);

  // Filter cars based on questionnaire answers
  const questionnaireMatches = useMemo(() => {
    let list = [...allCars];

    // Filter by vehicle style
    if (selectedStyle !== 'any') {
      const styleObj = VEHICLE_STYLES.find((s) => s.id === selectedStyle);
      if (styleObj?.category) {
        if (styleObj.category === 'Electric') {
          list = list.filter((c) => c.category === 'Electric' || (c.fuel && (c.fuel.includes('Electric') || c.fuel.includes('Hybrid'))));
        } else {
          list = list.filter((c) => c.category === styleObj.category);
        }
      }
    }

    // Filter by budget
    if (selectedBudget !== 'any') {
      const budgetObj = BUDGET_OPTIONS.find((b) => b.id === selectedBudget);
      if (budgetObj) {
        list = list.filter((c) => c.price >= budgetObj.min && c.price <= budgetObj.max);
      }
    }

    // Priority filter (soft sort or secondary filter)
    if (selectedPriority === 'efficiency') {
      list.sort((a, b) => a.price - b.price);
    } else if (selectedPriority === 'speed') {
      list.sort((a, b) => (b.horsepower || 0) - (a.horsepower || 0));
    } else if (selectedPriority === 'awd') {
      list.sort((a, b) => {
        const aAwd = a.drivetrain && (a.drivetrain.includes('AWD') || a.drivetrain.includes('4WD') || a.drivetrain.includes('4x4')) ? 1 : 0;
        const bAwd = b.drivetrain && (b.drivetrain.includes('AWD') || b.drivetrain.includes('4WD') || b.drivetrain.includes('4x4')) ? 1 : 0;
        return bAwd - aAwd;
      });
    }

    return list;
  }, [allCars, selectedStyle, selectedBudget, selectedPriority]);

  // Curated 9-car display grid based on questionnaire
  const displayCars = useMemo(() => {
    if (!allCars || allCars.length === 0) return [];

    const shuffleArray = (arr) => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const targetList = questionnaireMatches.length >= 4 ? questionnaireMatches : allCars;
    const nonMatches = allCars.filter((c) => !targetList.some((t) => t.id === c.id));

    const shuffledTargets = shuffleArray(targetList);
    const shuffledOthers = shuffleArray(nonMatches);

    // Pick 5-6 target matches and fill the rest to make 9
    const matchCount = Math.min(shuffledTargets.length, 6);
    const pickedTargets = shuffledTargets.slice(0, matchCount);
    const pickedOthers = shuffledOthers.slice(0, 9 - pickedTargets.length);

    const combined = shuffleArray([...pickedTargets, ...pickedOthers]);
    return combined.slice(0, 9);
  }, [allCars, questionnaireMatches, shuffleSeed]);

  // Selected car objects
  const selectedCarsList = useMemo(() => {
    return allCars.filter((c) => selectedIds.has(c.id));
  }, [allCars, selectedIds]);

  // Compute similar cars based on what the user picked
  const similarCarsList = useMemo(() => {
    return computeSimilarCars(selectedCarsList, allCars, 4);
  }, [selectedCarsList, allCars]);

  // Reset or cycle
  const handleShuffle = useCallback(() => {
    setSelectedIds(new Set());
    setShuffleSeed((prev) => prev + 1);
  }, []);

  const toggleSelectCar = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAllInGrid = () => {
    setSelectedIds(new Set(displayCars.map((c) => c.id)));
  };

  // Move from Questions -> Pick
  const handleContinueToPick = () => {
    setSelectedIds(new Set());
    setStep('pick');
  };

  // Move from Pick -> Results
  const handleFinishPicks = () => {
    if (selectedIds.size === 0) {
      // If nothing was selected, pick the first 2 cars
      if (displayCars.length > 0) {
        setSelectedIds(new Set(displayCars.slice(0, 2).map((c) => c.id)));
      }
    }
    setStep('results');
  };

  // Show All (Selected + Similar) in Showroom
  const handleShowAllInShowroom = () => {
    const pickedIds = Array.from(selectedIds);
    const similarIds = similarCarsList.map((c) => c.id);
    const combinedIds = Array.from(new Set([...pickedIds, ...similarIds]));

    applyCaptchaFilter({
      carIds: combinedIds,
      pickedCarIds: pickedIds,
      similarCarIds: similarIds,
      challengeLabel: 'Your Picks & Similar Matches',
      active: true,
    });
    closeCaptcha();
    navigate(`/browse?from=captcha&ids=${combinedIds.join(',')}`);
  };

  // Show Only Direct Picks in Showroom
  const handleShowOnlyPicksInShowroom = () => {
    const pickedIds = Array.from(selectedIds);
    applyCaptchaFilter({
      carIds: pickedIds,
      pickedCarIds: pickedIds,
      similarCarIds: [],
      challengeLabel: 'Your Direct Captcha Picks',
      active: true,
    });
    closeCaptcha();
    navigate(`/browse?from=captcha&ids=${pickedIds.join(',')}`);
  };

  // Reset everything
  const handleReset = () => {
    setStep('questions');
    setSelectedIds(new Set());
    setSelectedStyle('any');
    setSelectedBudget('any');
    setSelectedPriority('any');
  };

  // Close with Esc key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeCaptcha();
      }
    };
    if (isCaptchaOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCaptchaOpen, closeCaptcha]);

  if (!isCaptchaOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/85 backdrop-blur-md transition-opacity"
        onClick={closeCaptcha}
      />

      {/* Large Dialog Container */}
      <div className="relative w-full max-w-4xl bg-surface-950 border border-primary-500/40 rounded-3xl overflow-hidden shadow-2xl shadow-primary-500/20 z-10 animate-fade-in-up max-h-[92vh] flex flex-col">
        {/* Close button */}
        <button
          onClick={closeCaptcha}
          className="absolute top-4 right-4 p-2.5 rounded-2xl bg-black/40 hover:bg-black/70 text-white/80 hover:text-white border border-white/10 transition-all z-30 cursor-pointer"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Top Stepper Indicator */}
        <div className="bg-surface-900/90 border-b border-white/10 px-6 py-3 flex items-center justify-between text-xs font-bold text-white/60">
          <div className="flex items-center gap-1 sm:gap-2">
            <span
              onClick={() => setStep('questions')}
              className={`px-3 py-1 rounded-xl cursor-pointer transition-colors ${
                step === 'questions' ? 'bg-primary-500 text-white shadow-md' : 'hover:text-white'
              }`}
            >
              1. Questions
            </span>
            <span className="text-white/20">/</span>
            <span
              onClick={() => setStep('pick')}
              className={`px-3 py-1 rounded-xl cursor-pointer transition-colors ${
                step === 'pick' ? 'bg-primary-500 text-white shadow-md' : 'hover:text-white'
              }`}
            >
              2. Pick Your Cars
            </span>
            <span className="text-white/20">/</span>
            <span
              onClick={() => {
                if (selectedIds.size > 0) setStep('results');
              }}
              className={`px-3 py-1 rounded-xl transition-colors ${
                step === 'results'
                  ? 'bg-primary-500 text-white shadow-md'
                  : selectedIds.size > 0
                  ? 'hover:text-white cursor-pointer'
                  : 'opacity-40 cursor-not-allowed'
              }`}
            >
              3. Similar Matches
            </span>
          </div>

          <span className="hidden sm:inline text-surface-200/40">
            AutoVault Matchmaker
          </span>
        </div>

        {/* STEP 1: QUESTIONNAIRE */}
        {step === 'questions' && (
          <div className="flex flex-col flex-1 overflow-y-auto">
            {/* Header Banner */}
            <div className="bg-gradient-to-r from-primary-600 via-primary-700 to-indigo-800 p-6 sm:p-8 text-white pr-16">
              <div className="flex items-center gap-2 text-xs font-bold text-primary-200 uppercase tracking-widest mb-1.5">
                <Compass className="w-4 h-4 text-white" />
                <span>Step 1 of 3 · Find Your Match</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white drop-shadow-md">
                What car would you like?
              </h2>
              <p className="text-sm text-primary-100/90 mt-2 max-w-xl">
                Answer these quick questions to help us tailor a selection of cars for you to pick from.
              </p>
            </div>

            <div className="p-6 sm:p-8 space-y-8 bg-surface-950">
              {/* Question 1: Vehicle Style */}
              <div>
                <label className="block text-sm font-black uppercase tracking-wider text-primary-400 mb-3 flex items-center gap-2">
                  <span>Question 1: What type of vehicle fits your lifestyle?</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {VEHICLE_STYLES.map((st) => {
                    const isSelected = selectedStyle === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setSelectedStyle(st.id)}
                        className={`p-3.5 rounded-2xl text-left border transition-all duration-200 cursor-pointer ${
                          isSelected
                            ? 'bg-primary-600/30 border-primary-500 ring-2 ring-primary-500/40 shadow-lg shadow-primary-500/20'
                            : 'glass-light border-white/5 hover:border-white/20 hover:bg-white/5'
                        }`}
                      >
                        <div className="text-2xl mb-1.5">{st.icon}</div>
                        <h4 className="font-display font-extrabold text-white text-sm">
                          {st.label}
                        </h4>
                        <p className="text-[11px] text-surface-200/60 mt-0.5 line-clamp-1">
                          {st.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Question 2: Target Budget */}
              <div>
                <label className="block text-sm font-black uppercase tracking-wider text-accent-400 mb-3 flex items-center gap-2">
                  <span>Question 2: What is your target budget?</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {BUDGET_OPTIONS.map((bg) => {
                    const isSelected = selectedBudget === bg.id;
                    return (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => setSelectedBudget(bg.id)}
                        className={`p-3.5 rounded-2xl text-left border transition-all duration-200 cursor-pointer ${
                          isSelected
                            ? 'bg-accent-600/30 border-accent-500 ring-2 ring-accent-500/40 shadow-lg shadow-accent-500/20'
                            : 'glass-light border-white/5 hover:border-white/20 hover:bg-white/5'
                        }`}
                      >
                        <DollarSign className={`w-5 h-5 mb-1 ${isSelected ? 'text-accent-400' : 'text-white/40'}`} />
                        <h4 className="font-display font-extrabold text-white text-sm">
                          {bg.label}
                        </h4>
                        <p className="text-[10px] text-surface-200/60 mt-0.5">
                          {bg.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Question 3: Priority */}
              <div>
                <label className="block text-sm font-black uppercase tracking-wider text-primary-300 mb-3 flex items-center gap-2">
                  <span>Question 3: What matters most to you?</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {PRIORITY_OPTIONS.map((pr) => {
                    const isSelected = selectedPriority === pr.id;
                    return (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() => setSelectedPriority(pr.id)}
                        className={`p-3 rounded-2xl text-left border transition-all duration-200 cursor-pointer ${
                          isSelected
                            ? 'bg-primary-600/30 border-primary-500 ring-2 ring-primary-500/40 shadow-lg'
                            : 'glass-light border-white/5 hover:border-white/20 hover:bg-white/5'
                        }`}
                      >
                        <span className="text-xl mb-1 block">{pr.icon}</span>
                        <h4 className="font-display font-extrabold text-white text-xs leading-snug">
                          {pr.label}
                        </h4>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="px-6 py-4 bg-surface-900 border-t border-white/10 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setSelectedStyle('any');
                  setSelectedBudget('any');
                  setSelectedPriority('any');
                  setStep('pick');
                }}
                className="text-xs text-surface-200/50 hover:text-white transition-colors cursor-pointer"
              >
                Skip questions & pick from all cars
              </button>

              <button
                type="button"
                onClick={handleContinueToPick}
                className="flex items-center gap-2 px-8 py-3 rounded-2xl text-white font-extrabold text-sm price-gradient hover:opacity-90 glow-primary transition-all shadow-xl cursor-pointer"
              >
                <span>Continue to Pick Your Favorite Cars</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: PICK YOUR CARS (CAPTCHA GRID) */}
        {step === 'pick' && (
          <div className="flex flex-col flex-1 overflow-hidden">
            {/* Header Banner */}
            <div className="bg-gradient-to-r from-primary-600 via-primary-700 to-indigo-800 p-6 sm:p-7 text-white pr-16">
              <div className="flex items-center gap-2 text-xs font-bold text-primary-200 uppercase tracking-widest mb-1">
                <Car className="w-4 h-4 text-white" />
                <span>Step 2 of 3 · Pick Your Favorite Cars</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-black text-white">
                Pick the cars you like best
              </h2>
              <p className="text-xs sm:text-sm text-primary-100/90 mt-1">
                Click squares to select 1 or more cars. Next, we will show you vehicles similar to your picks!
              </p>
            </div>

            {/* 3x3 Photo Grid */}
            <div className="p-4 sm:p-6 bg-surface-950 overflow-y-auto flex-1">
              <div className="grid grid-cols-3 gap-3 sm:gap-4.5 rounded-3xl bg-black/40 p-2 sm:p-3 border border-white/5">
                {displayCars.map((car) => {
                  const isSelected = selectedIds.has(car.id);

                  return (
                    <div
                      key={car.id}
                      onClick={() => toggleSelectCar(car.id)}
                      className={`relative aspect-[4/3] sm:aspect-[16/11] cursor-pointer overflow-hidden rounded-2xl transition-all duration-300 group select-none ${
                        isSelected
                          ? 'ring-4 ring-primary-500 scale-[0.98] shadow-2xl shadow-primary-500/40'
                          : 'hover:scale-[0.99] hover:opacity-95'
                      }`}
                    >
                      <img
                        src={resolveImageUrl(car.image)}
                        alt={car.title}
                        className={`w-full h-full object-cover transition-transform duration-700 ${
                          isSelected ? 'brightness-90 scale-105' : 'group-hover:scale-105'
                        }`}
                      />

                      {/* Gradient */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />

                      {/* Selected Badge */}
                      {isSelected && (
                        <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-primary-500 text-white flex items-center justify-center shadow-2xl border-2 border-white animate-fade-in-up z-10">
                          <Check className="w-5 h-5 stroke-[3]" />
                        </div>
                      )}

                      {/* Top Category Badge */}
                      <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-10">
                        <span className="px-2 py-0.5 rounded-md text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-white bg-black/60 backdrop-blur-md border border-white/10">
                          {car.category}
                        </span>
                      </div>

                      {/* Car Info Overlay */}
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:bottom-3 sm:left-3 sm:right-3 text-left pointer-events-none">
                        <p className="text-xs sm:text-sm font-extrabold text-white leading-tight truncate drop-shadow-md">
                          {car.year} {car.title}
                        </p>
                        <div className="flex items-center justify-between mt-0.5">
                          <p className="text-[11px] sm:text-xs font-black gradient-text drop-shadow">
                            ${car.price.toLocaleString()}
                          </p>
                          <p className="text-[10px] sm:text-[11px] font-medium text-surface-200/70 drop-shadow">
                            {car.horsepower} HP
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom Toolbar */}
            <div className="px-5 py-4 bg-surface-900 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep('questions')}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl text-surface-200/80 hover:text-white hover:bg-white/10 transition-colors text-xs font-semibold cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Edit Questions</span>
                </button>

                <button
                  type="button"
                  onClick={handleShuffle}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl text-surface-200/80 hover:text-white hover:bg-white/10 transition-colors text-xs font-semibold cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Shuffle</span>
                </button>

                <button
                  type="button"
                  onClick={handleSelectAllInGrid}
                  className="hidden sm:flex items-center gap-1 px-3 py-2 rounded-xl glass-light border border-primary-500/20 text-primary-300 hover:text-white transition-colors text-xs font-bold cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Select All 9</span>
                </button>

                <span className="text-xs text-surface-200/50 font-medium ml-1">
                  {selectedIds.size} selected
                </span>
              </div>

              <button
                type="button"
                onClick={handleFinishPicks}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                  selectedIds.size > 0
                    ? 'price-gradient text-white glow-primary hover:opacity-90 shadow-xl scale-105'
                    : 'bg-surface-800 text-surface-200/70 hover:text-white hover:bg-surface-700'
                }`}
              >
                <span>Find Similar Cars ({selectedIds.size})</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: YOUR PICKS & SIMILAR CARS */}
        {step === 'results' && (
          <div className="p-6 sm:p-8 overflow-y-auto flex-1">
            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider text-green-400 bg-green-500/10 border border-green-500/20 mb-3">
                <ShieldCheck className="w-4 h-4" />
                <span>Smart Recommendations Ready</span>
              </div>
              <h3 className="font-display text-3xl sm:text-4xl font-black text-white">
                Here are your picks & cars similar to them!
              </h3>
              <p className="text-xs sm:text-sm text-surface-200/70 max-w-xl mx-auto mt-2">
                Based on the {selectedCarsList.length} {selectedCarsList.length === 1 ? 'car' : 'cars'} you chose, we found {similarCarsList.length} matching vehicles with similar price, power, and styling.
              </p>
            </div>

            {/* SECTION 1: YOUR PICKS */}
            <div className="mb-8">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2.5 h-2.5 rounded-full bg-primary-500" />
                <h4 className="font-display font-extrabold text-white text-lg">
                  Cars You Picked ({selectedCarsList.length})
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {selectedCarsList.map((car) => (
                  <div
                    key={car.id}
                    onClick={() => {
                      closeCaptcha();
                      navigate(`/car/${car.id}`);
                    }}
                    className="group p-3.5 rounded-2xl glass-light border border-primary-500/40 hover:border-primary-400 hover:bg-primary-600/10 transition-all duration-300 cursor-pointer flex flex-col justify-between"
                  >
                    <div className="relative aspect-[16/10] overflow-hidden rounded-xl mb-3 border border-white/5">
                      <img
                        src={resolveImageUrl(car.image)}
                        alt={car.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute top-2 left-2 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider text-white price-gradient shadow-md">
                        Your Pick
                      </div>
                    </div>

                    <div>
                      <h5 className="font-display font-bold text-white text-base group-hover:text-primary-300 transition-colors truncate">
                        {car.year} {car.title}
                      </h5>
                      <p className="text-xs text-surface-200/60 mt-0.5">
                        {car.horsepower} HP · {car.drivetrain} · {car.category}
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-4 pt-3 border-t border-white/10">
                      <span className="text-lg font-display font-extrabold gradient-text">
                        ${car.price.toLocaleString()}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary-400 group-hover:text-white transition-colors">
                        View Car <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* SECTION 2: SIMILAR CARS */}
            {similarCarsList.length > 0 && (
              <div className="mb-8">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-accent-400" />
                  <h4 className="font-display font-extrabold text-white text-lg">
                    Cars Similar to Your Picks ({similarCarsList.length})
                  </h4>
                  <span className="text-xs text-surface-200/50">
                    — Handpicked based on price, category & style
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {similarCarsList.map((car) => (
                    <div
                      key={car.id}
                      onClick={() => {
                        closeCaptcha();
                        navigate(`/car/${car.id}`);
                      }}
                      className="group p-3 rounded-2xl glass border border-accent-500/30 hover:border-accent-400 hover:bg-accent-600/10 transition-all duration-300 cursor-pointer flex flex-col justify-between"
                    >
                      <div className="relative aspect-[16/10] overflow-hidden rounded-xl mb-2.5 border border-white/5">
                        <img
                          src={resolveImageUrl(car.image)}
                          alt={car.title}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider text-accent-300 bg-accent-950/80 border border-accent-500/40 backdrop-blur-md">
                          Similar Match
                        </div>
                      </div>

                      <div>
                        <h5 className="font-display font-bold text-white text-sm group-hover:text-accent-300 transition-colors truncate">
                          {car.year} {car.title}
                        </h5>
                        <p className="text-[11px] text-surface-200/60 mt-0.5 truncate">
                          {car.horsepower} HP · {car.category}
                        </p>
                      </div>

                      <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-white/10">
                        <span className="text-base font-display font-black text-white">
                          ${car.price.toLocaleString()}
                        </span>
                        <span className="text-[11px] font-semibold text-accent-400 group-hover:text-white">
                          Inspect →
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Bottom Actions */}
            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-6 border-t border-white/10">
              <button
                type="button"
                onClick={handleShowAllInShowroom}
                className="flex items-center gap-2.5 px-8 py-3.5 rounded-xl text-white font-black text-sm price-gradient hover:opacity-90 glow-primary transition-all shadow-xl cursor-pointer scale-105"
              >
                <Sparkles className="w-4 h-4 text-white" />
                <span>Show All in Showroom ({selectedCarsList.length + similarCarsList.length} Cars)</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleShowOnlyPicksInShowroom}
                className="px-5 py-3.5 rounded-xl glass-light border border-white/10 text-surface-200 hover:text-white text-xs sm:text-sm font-bold transition-all cursor-pointer"
              >
                Show Only My {selectedCarsList.length} Picks
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 px-4 py-3.5 rounded-xl glass text-xs sm:text-sm font-semibold text-surface-200 hover:text-white transition-all cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Retake Questions</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  closeCaptcha();
                  navigate('/browse');
                }}
                className="px-4 py-3.5 rounded-xl text-xs sm:text-sm font-medium text-surface-200/60 hover:text-white transition-all cursor-pointer"
              >
                Browse Full Showroom
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
