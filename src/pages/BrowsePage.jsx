import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X, ChevronDown, Sparkles, Car, RotateCw } from 'lucide-react';
import { carListings, categories, priceRanges } from '../data/cars';
import CarCard from '../components/CarCard';
import { useListings } from '../context/ListingsContext';
import { useCarCaptcha } from '../context/CarCaptchaContext';

export default function BrowsePage() {
  const { userListings } = useListings();
  const { captchaFilter, clearCaptchaFilter, openCaptcha } = useCarCaptcha();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQuery = searchParams.get('q') || '';
  const initialCategory = searchParams.get('category') || 'All';

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedPriceRange, setSelectedPriceRange] = useState(0);
  const [sortBy, setSortBy] = useState('featured');
  const [showFilters, setShowFilters] = useState(false);

  // Keep state in sync with URL searchParams
  useEffect(() => {
    const q = searchParams.get('q');
    const cat = searchParams.get('category');
    if (q !== null && q !== searchQuery) setSearchQuery(q);
    if (cat !== null && cat !== selectedCategory) setSelectedCategory(cat);
  }, [searchParams]);

  const allCars = useMemo(() => [...userListings, ...carListings], [userListings]);

  // Determine active captcha car IDs: from URL params (e.g. ?ids=1,2,3) or from context
  const activeCaptchaIds = useMemo(() => {
    const idsParam = searchParams.get('ids');
    if (idsParam) {
      const parsed = idsParam
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => !isNaN(n) && n > 0);
      if (parsed.length > 0) return parsed;
    }
    if (captchaFilter?.active && captchaFilter?.carIds && captchaFilter.carIds.length > 0) {
      return captchaFilter.carIds;
    }
    return null;
  }, [searchParams, captchaFilter]);

  const dynamicCategories = useMemo(() => {
    return categories.map((cat) => ({
      ...cat,
      count: cat.name === 'All'
        ? allCars.length
        : allCars.filter((c) => c.category === cat.name).length,
    }));
  }, [allCars]);

  const filteredCars = useMemo(() => {
    let result = [...allCars];

    // 1. Filter by CAPTCHA selection (exact cars picked in the "What car would you like" modal)
    if (activeCaptchaIds && activeCaptchaIds.length > 0) {
      result = result.filter((car) => activeCaptchaIds.includes(car.id));
    }

    // 2. Search filter
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (car) =>
          car.title.toLowerCase().includes(q) ||
          car.category.toLowerCase().includes(q) ||
          car.fuel.toLowerCase().includes(q) ||
          car.location.toLowerCase().includes(q) ||
          car.description.toLowerCase().includes(q)
      );
    }

    // 3. Category filter
    if (selectedCategory !== 'All') {
      result = result.filter((car) => car.category === selectedCategory);
    }

    // 4. Price filter
    const range = priceRanges[selectedPriceRange];
    result = result.filter((car) => car.price >= range.min && car.price <= range.max);

    // 5. Sort
    switch (sortBy) {
      case 'price-low':
        result.sort((a, b) => a.price - b.price);
        break;
      case 'price-high':
        result.sort((a, b) => b.price - a.price);
        break;
      case 'mileage':
        result.sort((a, b) => a.mileage - b.mileage);
        break;
      case 'newest':
        result.sort((a, b) => b.year - a.year);
        break;
      default:
        result.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    }

    return result;
  }, [searchQuery, selectedCategory, selectedPriceRange, sortBy, allCars, activeCaptchaIds]);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedPriceRange(0);
    setSortBy('featured');
    clearCaptchaFilter();
    setSearchParams({});
  };

  const handleClearCaptchaOnly = () => {
    clearCaptchaFilter();
    const next = new URLSearchParams(searchParams);
    next.delete('ids');
    next.delete('from');
    setSearchParams(next);
  };

  const isCaptchaFiltered = Boolean(activeCaptchaIds && activeCaptchaIds.length > 0);
  const hasActiveFilters = isCaptchaFiltered || searchQuery || selectedCategory !== 'All' || selectedPriceRange !== 0;

  return (
    <div className="min-h-screen pt-24 pb-16">
      <div className="site-container">
        {/* Page header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-white mb-3">
              Showroom <span className="gradient-text">Vehicles</span>
            </h1>
            <p className="text-surface-200/50 text-lg">
              Discover {allCars.length} premium vehicles from verified dealers
            </p>
          </div>

          {/* Quick Trigger for Captcha Selector */}
          <button
            onClick={openCaptcha}
            className="self-start md:self-auto flex items-center gap-2.5 px-5 py-3 rounded-2xl glass-light border border-primary-500/40 hover:border-primary-500 hover:bg-primary-500/10 text-white font-bold text-xs sm:text-sm transition-all duration-300 shadow-lg cursor-pointer group"
          >
            <Sparkles className="w-4 h-4 text-accent-400 group-hover:rotate-12 transition-transform" />
            <span>Need Help Choosing? &quot;What car would you like&quot;</span>
          </button>
        </div>

        {/* Captcha Match Banner */}
        {isCaptchaFiltered && (
          <div className="mb-8 p-5 sm:p-6 rounded-3xl glass-light border border-primary-500/50 bg-gradient-to-r from-primary-950/80 via-surface-900/90 to-primary-950/60 shadow-2xl shadow-primary-950/40 animate-fade-in-up">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-4">
                <div className="w-12 h-12 rounded-2xl price-gradient flex items-center justify-center shrink-0 shadow-lg glow-primary">
                  <Sparkles className="w-6 h-6 text-white" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-green-400 bg-green-500/10 px-2.5 py-0.5 rounded-md border border-green-500/20">
                      Smart Match Applied
                    </span>
                    {captchaFilter?.challengeLabel && (
                      <span className="text-xs text-primary-300 font-semibold bg-primary-500/10 px-2.5 py-0.5 rounded-md border border-primary-500/20">
                        {captchaFilter.challengeLabel}
                      </span>
                    )}
                    {captchaFilter?.pickedCarIds && captchaFilter?.similarCarIds?.length > 0 && (
                      <span className="text-xs text-accent-300 font-semibold bg-accent-500/10 px-2.5 py-0.5 rounded-md border border-accent-500/20">
                        {captchaFilter.pickedCarIds.length} Picked + {captchaFilter.similarCarIds.length} Similar
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg sm:text-xl font-display font-extrabold text-white">
                    Showing {filteredCars.length} {filteredCars.length === 1 ? 'vehicle' : 'vehicles'} matching your picks & similar recommendations
                  </h3>
                  <p className="text-xs text-surface-200/60 mt-0.5">
                    Personalized showroom curated from your questions and selected vehicles.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  onClick={openCaptcha}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-primary-300 hover:text-white glass-light hover:bg-primary-500/20 border border-primary-500/30 transition-all cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Pick Different Cars</span>
                </button>
                <button
                  onClick={handleClearCaptchaOnly}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-white/10 hover:bg-white/20 transition-all cursor-pointer"
                >
                  Show All Showroom Cars ({allCars.length})
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Search & Filter Bar */}
        <div className="glass rounded-2xl p-4 sm:p-6 mb-8">
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Search input */}
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-200/40" />
              <input
                id="browse-search"
                type="text"
                placeholder="Search make, model, or keyword..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-surface-800/50 text-white placeholder-surface-200/30 border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500/30 transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-surface-200/40 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Sort dropdown */}
            <div className="relative">
              <select
                id="sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="appearance-none w-full lg:w-48 pl-4 pr-10 py-3.5 rounded-xl bg-surface-800/50 text-white border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-all cursor-pointer"
              >
                <option value="featured">Featured</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="mileage">Lowest Mileage</option>
                <option value="newest">Newest First</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-200/40 pointer-events-none" />
            </div>

            {/* Filter toggle (mobile) */}
            <button
              id="filter-toggle"
              onClick={() => setShowFilters(!showFilters)}
              className="lg:hidden flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-surface-800/50 text-white border border-white/5 hover:border-primary-500/30 transition-all cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Filters
            </button>
          </div>

          {/* Filter row */}
          <div className={`mt-4 lg:block ${showFilters ? 'block' : 'hidden'}`}>
            {/* Categories */}
            <div className="flex flex-wrap gap-2 mb-4">
              {dynamicCategories.map((cat) => (
                <button
                  key={cat.name}
                  id={`filter-cat-${cat.name.toLowerCase()}`}
                  onClick={() => setSelectedCategory(cat.name)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 cursor-pointer ${
                    selectedCategory === cat.name
                      ? 'text-white price-gradient shadow-lg'
                      : 'text-surface-200/60 bg-surface-800/50 border border-white/5 hover:border-primary-500/30 hover:text-primary-300'
                  }`}
                >
                  {cat.icon} {cat.name} ({cat.count})
                </button>
              ))}
            </div>

            {/* Price range */}
            <div className="flex flex-wrap gap-2">
              {priceRanges.map((range, i) => (
                <button
                  key={range.label}
                  id={`filter-price-${i}`}
                  onClick={() => setSelectedPriceRange(i)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 cursor-pointer ${
                    selectedPriceRange === i
                      ? 'text-white bg-primary-600/30 border border-primary-500/50'
                      : 'text-surface-200/60 bg-surface-800/50 border border-white/5 hover:border-primary-500/30 hover:text-primary-300'
                  }`}
                >
                  {range.label}
                </button>
              ))}
            </div>

            {/* Clear filters */}
            {hasActiveFilters && (
              <button
                id="clear-filters"
                onClick={clearFilters}
                className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-red-400 hover:text-red-300 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Clear All Showroom Filters
              </button>
            )}
          </div>
        </div>

        {/* Results count */}
        <div className="flex items-center justify-between mb-6">
          <p className="text-sm text-surface-200/50">
            Showing <span className="text-white font-semibold">{filteredCars.length}</span> vehicles
            {isCaptchaFiltered && (
              <span className="text-primary-400 font-medium ml-2">
                (filtered by &quot;What car would you like&quot;)
              </span>
            )}
          </p>
        </div>

        {/* Cars grid */}
        {filteredCars.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCars.map((car, i) => (
              <CarCard key={car.id} car={car} index={i} />
            ))}
          </div>
        ) : (
          <div className="text-center py-20">
            <div className="w-20 h-20 rounded-full bg-surface-800 flex items-center justify-center mx-auto mb-6">
              <Search className="w-8 h-8 text-surface-200/30" />
            </div>
            <h3 className="font-display text-xl font-bold text-white mb-2">No vehicles found</h3>
            <p className="text-surface-200/50 mb-6">
              {isCaptchaFiltered
                ? 'None of your selected cars match the currently active category or search query.'
                : 'Try adjusting your search or filters.'}
            </p>
            <button
              onClick={clearFilters}
              className="px-6 py-3 rounded-xl font-semibold text-white price-gradient cursor-pointer"
            >
              Show All Vehicles
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
