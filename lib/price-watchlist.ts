'use client';

export type WatchedListing = {
  id: string;
  title: string;
  pricePiasters: number;
  currency: string;
  imageUrl?: string;
  addedAt: number;
  priceDroppedAt?: number;
};

const key = 'fomodeal-price-watchlist-v1';
const eventName = 'fomodeal-watchlist-change';

export function readWatchlist(): WatchedListing[] {
  if (typeof window === 'undefined') return [];
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]') as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter((row): row is WatchedListing => !!row && typeof row === 'object' &&
      typeof (row as WatchedListing).id === 'string' && typeof (row as WatchedListing).title === 'string' &&
      Number.isFinite((row as WatchedListing).pricePiasters));
  } catch { return []; }
}

export function writeWatchlist(items: WatchedListing[]) {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(key, JSON.stringify(items)); } catch {}
  window.dispatchEvent(new Event(eventName));
}

export function toggleWatchedListing(item: Omit<WatchedListing, 'addedAt'>) {
  const items = readWatchlist();
  const exists = items.some(row => row.id === item.id);
  writeWatchlist(exists ? items.filter(row => row.id !== item.id) : [{ ...item, addedAt: Date.now() }, ...items]);
  return !exists;
}

export function watchlistEventName() { return eventName; }
