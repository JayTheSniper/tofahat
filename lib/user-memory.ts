export type UserMemory = {
  name?: string;
  userName?: string;
  ageGroup?: 'young' | 'adult';
  gender?: 'man' | 'woman';
  location?: 'EG' | 'SA' | 'AE';
  city?: string;
  country?: 'EG' | 'SA' | 'AE';
  lastVisitTimestamp?: number;
  browsingInterests: string[];
  orderHistory: string[];
  pastSearches?: string[];
  viewedItems?: string[];
  ordersCount?: number;
  referralPartnerId?: string;
};
const KEY = 'mosta-user-memory-v1';
const empty: UserMemory = { browsingInterests: [], orderHistory: [] };
export function readUserMemory(): UserMemory {
  if (typeof window === 'undefined') return empty;
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<UserMemory>;
    return { ...empty, ...value, name: value.userName || value.name, location: value.country || value.location, browsingInterests: Array.isArray(value.browsingInterests) ? value.browsingInterests.slice(-30) : Array.isArray(value.pastSearches) ? value.pastSearches.slice(-30) : [], pastSearches: Array.isArray(value.pastSearches) ? value.pastSearches.slice(-30) : [], viewedItems: Array.isArray(value.viewedItems) ? value.viewedItems.slice(-50) : [], orderHistory: Array.isArray(value.orderHistory) ? value.orderHistory.slice(-30) : [], ordersCount: Math.max(0, Number(value.ordersCount) || 0) };
  } catch { return empty; }
}
export function saveUserMemory(value: UserMemory) {
  if (typeof window === 'undefined') return;
  try { const bounded = { ...value, name: value.name?.slice(0, 60), userName: value.name?.slice(0, 60), city: value.city?.slice(0, 80), country: value.location, browsingInterests: value.browsingInterests.slice(-30), pastSearches: (value.pastSearches || value.browsingInterests).slice(-30), viewedItems: (value.viewedItems || []).slice(-50), orderHistory: value.orderHistory.slice(-30) }; localStorage.setItem(KEY, JSON.stringify(bounded)); } catch { /* local storage may be disabled */ }
}
export function rememberInterest(term: string) {
  const value = term.trim().toLowerCase().slice(0, 60);
  if (!value) return;
  const memory = readUserMemory();
  const pastSearches = [...(memory.pastSearches || []), value].slice(-30);
  saveUserMemory({ ...memory, browsingInterests: [...memory.browsingInterests.filter(item => item !== value), value], pastSearches });
}
export function registerVisit(): { memory: UserMemory; returning: boolean } {
  const memory = readUserMemory();
  const returning = Boolean(memory.lastVisitTimestamp && Date.now() - memory.lastVisitTimestamp > 4 * 60 * 60 * 1000);
  const updated = { ...memory, lastVisitTimestamp: Date.now() };
  saveUserMemory(updated);
  return { memory, returning };
}

export function recordViewedItem(itemId: string) {
  const value = itemId.trim().slice(0, 100);
  if (!value) return;
  const memory = readUserMemory();
  saveUserMemory({ ...memory, viewedItems: [...(memory.viewedItems || []).filter(item => item !== value), value] });
}

export function recordCompletedOrder(orderId: string) {
  const value = orderId.trim().slice(0, 100);
  if (!value) return;
  const memory = readUserMemory();
  if (memory.orderHistory.includes(value)) return;
  const orderHistory = [...memory.orderHistory, value].slice(-30);
  saveUserMemory({ ...memory, orderHistory, ordersCount: (memory.ordersCount || 0) + 1 });
}

export function setReferralPartner(partnerId: string) {
  const value = partnerId.trim().slice(0, 64);
  if (!value) return;
  saveUserMemory({ ...readUserMemory(), referralPartnerId: value });
}
