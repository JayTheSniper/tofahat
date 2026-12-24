export type UserMemory = {
  name?: string;
  ageGroup?: 'young' | 'adult';
  gender?: 'man' | 'woman';
  location?: 'EG' | 'SA' | 'AE';
  browsingInterests: string[];
  orderHistory: string[];
};
const KEY = 'mosta-user-memory-v1';
const empty: UserMemory = { browsingInterests: [], orderHistory: [] };
export function readUserMemory(): UserMemory {
  if (typeof window === 'undefined') return empty;
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<UserMemory>;
    return { ...empty, ...value, browsingInterests: Array.isArray(value.browsingInterests) ? value.browsingInterests.slice(-30) : [], orderHistory: Array.isArray(value.orderHistory) ? value.orderHistory.slice(-30) : [] };
  } catch { return empty; }
}
export function saveUserMemory(value: UserMemory) {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(KEY, JSON.stringify({ ...value, name: value.name?.slice(0, 60), browsingInterests: value.browsingInterests.slice(-30), orderHistory: value.orderHistory.slice(-30) })); } catch { /* local storage may be disabled */ }
}
export function rememberInterest(term: string) {
  const value = term.trim().toLowerCase().slice(0, 60);
  if (!value) return;
  const memory = readUserMemory();
  saveUserMemory({ ...memory, browsingInterests: [...memory.browsingInterests.filter(item => item !== value), value] });
}
