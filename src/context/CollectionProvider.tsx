'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

export interface VaultEntry {
  itemId: string;
  condition: string;
  completeness: string;
  purchasePriceAUD: number;
  addedAt: string;
}

export interface WatchlistEntry {
  itemId: string;
  targetPriceAUD?: number;
  addedAt: string;
}

export interface WishlistEntry {
  itemId: string;
  note?: string;
  addedAt: string;
}

interface CollectionContextValue {
  hydrated: boolean;
  vault: VaultEntry[];
  watchlist: WatchlistEntry[];
  wishlist: WishlistEntry[];
  isOwned: (itemId: string) => boolean;
  isWatchlisted: (itemId: string) => boolean;
  isWishlisted: (itemId: string) => boolean;
  addToVault: (entry: Omit<VaultEntry, 'addedAt'>) => void;
  removeFromVault: (itemId: string) => void;
  toggleWatchlist: (itemId: string, targetPriceAUD?: number) => void;
  toggleWishlist: (itemId: string, note?: string) => void;
  seedDemoCollection: () => void;
}

const CollectionContext = createContext<CollectionContextValue>({
  hydrated: false,
  vault: [],
  watchlist: [],
  wishlist: [],
  isOwned: () => false,
  isWatchlisted: () => false,
  isWishlisted: () => false,
  addToVault: () => {},
  removeFromVault: () => {},
  toggleWatchlist: () => {},
  toggleWishlist: () => {},
  seedDemoCollection: () => {},
});

const STORAGE_KEY = 'collector-vault-v1';

const DEMO_VAULT: VaultEntry[] = [
  {
    itemId: 'item-neca-avp-linn-kurosawa',
    condition: 'Sealed',
    completeness: 'Complete in Box',
    purchasePriceAUD: 69.00,
    addedAt: '2026-10-12T00:00:00Z',
  },
  {
    itemId: 'item-neogeo-mvs-mv1fz',
    condition: 'Used',
    completeness: 'Board Only',
    purchasePriceAUD: 165.00,
    addedAt: '2026-11-05T00:00:00Z',
  },
];

const DEMO_WATCHLIST: WatchlistEntry[] = [
  {
    itemId: 'item-avp-arcade-1994',
    targetPriceAUD: 620.00,
    addedAt: '2026-12-01T00:00:00Z',
  },
  {
    itemId: 'item-sf2-ce-cps1',
    targetPriceAUD: 400.00,
    addedAt: '2026-12-15T00:00:00Z',
  },
];

export function useCollection() {
  return useContext(CollectionContext);
}

export default function CollectionProvider({ children }: { children: ReactNode }) {
  const [vault, setVault] = useState<VaultEntry[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistEntry[]>([]);
  const [wishlist, setWishlist] = useState<WishlistEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          vault?: VaultEntry[];
          watchlist?: WatchlistEntry[];
          wishlist?: WishlistEntry[];
        };
        setVault(parsed.vault ?? []);
        setWatchlist(parsed.watchlist ?? []);
        setWishlist(parsed.wishlist ?? []);
      } else {
        setVault(DEMO_VAULT);
        setWatchlist(DEMO_WATCHLIST);
        setWishlist([]);
      }
    } catch {
      setVault(DEMO_VAULT);
      setWatchlist(DEMO_WATCHLIST);
      setWishlist([]);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ vault, watchlist, wishlist }));
  }, [vault, watchlist, wishlist, hydrated]);

  const isOwned = (itemId: string) => hydrated && vault.some((v) => v.itemId === itemId);
  const isWatchlisted = (itemId: string) => hydrated && watchlist.some((w) => w.itemId === itemId);
  const isWishlisted = (itemId: string) => hydrated && wishlist.some((w) => w.itemId === itemId);

  const addToVault = (entry: Omit<VaultEntry, 'addedAt'>) => {
    setVault((prev) => {
      const filtered = prev.filter((v) => v.itemId !== entry.itemId);
      return [{ ...entry, addedAt: new Date().toISOString() }, ...filtered];
    });
  };

  const removeFromVault = (itemId: string) => {
    setVault((prev) => prev.filter((v) => v.itemId !== itemId));
  };

  const toggleWatchlist = (itemId: string, targetPriceAUD?: number) => {
    setWatchlist((prev) => {
      if (prev.some((w) => w.itemId === itemId)) {
        return prev.filter((w) => w.itemId !== itemId);
      }
      return [{ itemId, targetPriceAUD, addedAt: new Date().toISOString() }, ...prev];
    });
  };

  const toggleWishlist = (itemId: string, note?: string) => {
    setWishlist((prev) => {
      if (prev.some((w) => w.itemId === itemId)) {
        return prev.filter((w) => w.itemId !== itemId);
      }
      return [{ itemId, note, addedAt: new Date().toISOString() }, ...prev];
    });
  };

  const seedDemoCollection = () => {
    setVault(DEMO_VAULT);
    setWatchlist(DEMO_WATCHLIST);
    setWishlist([]);
  };

  return (
    <CollectionContext.Provider
      value={{
        hydrated,
        vault: hydrated ? vault : [],
        watchlist: hydrated ? watchlist : [],
        wishlist: hydrated ? wishlist : [],
        isOwned,
        isWatchlisted,
        isWishlisted,
        addToVault,
        removeFromVault,
        toggleWatchlist,
        toggleWishlist,
        seedDemoCollection,
      }}
    >
      {children}
    </CollectionContext.Provider>
  );
}
