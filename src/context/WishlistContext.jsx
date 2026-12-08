import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { carListings } from '../data/cars';
import { useListings } from './ListingsContext';

const WishlistContext = createContext();

const STORAGE_KEY = 'autovault_wishlist_ids';
const META_STORAGE_KEY = 'autovault_wishlist_meta';

export function WishlistProvider({ children }) {
  const { userListings } = useListings();

  // Load initial wishlist IDs from localStorage
  const [wishlistIds, setWishlistIds] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed.map(String);
      }
    } catch (e) {
      console.error('Failed to parse wishlist from localStorage', e);
    }
    return [];
  });

  // Load custom notes / priorities / target budgets for wishlist items
  const [wishlistMeta, setWishlistMeta] = useState(() => {
    try {
      const stored = localStorage.getItem(META_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (typeof parsed === 'object' && parsed !== null) return parsed;
      }
    } catch (e) {
      console.error('Failed to parse wishlist meta from localStorage', e);
    }
    return {};
  });

  // Toast state for wishlist actions
  const [toast, setToast] = useState(null);

  // Sync wishlist IDs with localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch (e) {
      console.error('Failed to save wishlist to localStorage', e);
    }
  }, [wishlistIds]);

  // Sync wishlist metadata with localStorage
  useEffect(() => {
    try {
      localStorage.setItem(META_STORAGE_KEY, JSON.stringify(wishlistMeta));
    } catch (e) {
      console.error('Failed to save wishlist meta to localStorage', e);
    }
  }, [wishlistMeta]);

  // Combine static cars and user created listings
  const allCars = useMemo(() => [...userListings, ...carListings], [userListings]);

  // Derive wishlist cars with attached metadata
  const wishlistCars = useMemo(() => {
    return allCars
      .filter((car) => wishlistIds.includes(String(car.id)))
      .map((car) => ({
        ...car,
        meta: wishlistMeta[String(car.id)] || {},
      }));
  }, [allCars, wishlistIds, wishlistMeta]);

  const isInWishlist = useCallback(
    (carId) => wishlistIds.includes(String(carId)),
    [wishlistIds]
  );

  const showToast = useCallback((message, car, type = 'add') => {
    setToast({ message, car, type, id: Date.now() });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const addToWishlist = useCallback(
    (car) => {
      const carId = String(car.id);
      setWishlistIds((prev) => {
        if (prev.includes(carId)) return prev;
        return [carId, ...prev];
      });
      showToast(`Added "${car.title}" to your wishlist`, car, 'add');
    },
    [showToast]
  );

  const removeFromWishlist = useCallback(
    (carId, carTitle = 'Vehicle') => {
      const strId = String(carId);
      setWishlistIds((prev) => prev.filter((id) => id !== strId));
      setWishlistMeta((prev) => {
        const next = { ...prev };
        delete next[strId];
        return next;
      });
      showToast(`Removed "${carTitle}" from your wishlist`, null, 'remove');
    },
    [showToast]
  );

  const toggleWishlist = useCallback(
    (car) => {
      if (!car) return;
      const strId = String(car.id);
      if (wishlistIds.includes(strId)) {
        removeFromWishlist(strId, car.title);
      } else {
        addToWishlist(car);
      }
    },
    [wishlistIds, addToWishlist, removeFromWishlist]
  );

  const updateWishlistMeta = useCallback(
    (carId, meta) => {
      const strId = String(carId);
      setWishlistMeta((prev) => ({
        ...prev,
        [strId]: {
          ...(prev[strId] || {}),
          ...meta,
          updatedAt: new Date().toISOString(),
        },
      }));
      showToast('Wishlist item details updated', null, 'add');
    },
    [showToast]
  );

  const clearWishlist = useCallback(() => {
    setWishlistIds([]);
    setWishlistMeta({});
    showToast('Wishlist cleared', null, 'clear');
  }, [showToast]);

  const deleteWishlist = useCallback(() => {
    clearWishlist();
  }, [clearWishlist]);

  return (
    <WishlistContext.Provider
      value={{
        wishlistIds,
        wishlistCars,
        wishlistCount: wishlistIds.length,
        wishlistMeta,
        isInWishlist,
        toggleWishlist,
        addToWishlist,
        removeFromWishlist,
        updateWishlistMeta,
        clearWishlist,
        deleteWishlist,
        toast,
        dismissToast,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
}
