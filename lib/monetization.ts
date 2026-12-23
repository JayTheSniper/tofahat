export const listingModes = ['deal', 'fomo_live', 'fomo_boost'] as const;
export type ListingMode = typeof listingModes[number];
export type BillingKind = 'boost' | 'verified';
export type Currency = 'EGP' | 'SAR' | 'AED' | 'USD';
export const currencies: Currency[] = ['EGP', 'SAR', 'AED', 'USD'];
export function isListingMode(value: unknown): value is ListingMode {
 return typeof value === 'string' && listingModes.some(mode => mode === value);
}
export function partnerBracket(count: number) {
 const n = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
 return n > 30 ? { tier: 'diamond' as const, percent: 30 } :
  n > 10 ? { tier: 'gold' as const, percent: 22 } :
  { tier: 'certified' as const, percent: 15 };
}
export function allocateRevenue(feeMinor: number, directPercent: number, overridePercent: number) {
 if (!Number.isSafeInteger(feeMinor) || feeMinor < 0 || ![0,15,22,30].includes(directPercent) ||
  ![0,7,8.5,10].includes(overridePercent)) throw new Error('Invalid allocation');
 const pool = Math.floor(feeMinor / 2), treasury = feeMinor - pool;
 const direct = Math.floor(feeMinor * directPercent / 100);
 const override = Math.floor(feeMinor * overridePercent / 100);
 if (direct + override > pool) throw new Error('Reward pool exceeded');
 const split = (n: number) => ({ cash: Math.ceil(n / 2), credit: Math.floor(n / 2) });
 return { treasury, pool, direct: split(direct), override: split(override), reserve: pool - direct - override };
}
export function checkoutPrice(kind: BillingKind, currency: Currency, env: Record<string,string|undefined>) {
 const value = Number(env['FOMO_' + kind.toUpperCase() + '_PRICE_' + currency + '_MINOR']);
 if(Number.isSafeInteger(value) && value > 0 && value <= 100000000)return value;
 if(currency==='EGP')return kind==='boost'?15000:25000;
 return null;
}
export function currencyForCountry(country: string): Currency {
 return country === 'EG' ? 'EGP' : country === 'SA' ? 'SAR' : country === 'AE' ? 'AED' : 'USD';
}
