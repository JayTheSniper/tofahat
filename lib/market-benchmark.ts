export type BenchmarkCurrency = 'EGP' | 'SAR' | 'AED' | 'USD';

export type MarketBenchmark = {
  status: 'verified' | 'unavailable';
  sources: string[];
  currency: BenchmarkCurrency;
  dealPriceMinor: number;
  referencePriceMinor: number | null;
  savingsPercent: number | null;
  checkedAt: string | null;
};

type Comparison = { source?: unknown; productKey?: unknown; currency?: unknown; priceMinor?: unknown; observedAt?: unknown };
const allowedSources = new Map([
  ['amazon', 'Amazon'], ['noon', 'Noon'], ['local_retail', 'Local retail'], ['local retail', 'Local retail'],
]);

function productKey(value: string) {
  return value.normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function unavailable(currency: BenchmarkCurrency, dealPriceMinor: number): MarketBenchmark {
  return { status: 'unavailable', sources: [], currency, dealPriceMinor, referencePriceMinor: null, savingsPercent: null, checkedAt: null };
}

export async function benchmarkMarketPrice(input: { productKey: string; dealPriceMinor: number; currency: BenchmarkCurrency }): Promise<MarketBenchmark> {
  const { productKey: requestedKey, dealPriceMinor, currency } = input;
  const endpoint = process.env.FOMO_PRICE_BENCHMARK_URL;
  const secret = process.env.FOMO_PRICE_BENCHMARK_TOKEN;
  if (!endpoint || !secret || !requestedKey.trim() || !Number.isSafeInteger(dealPriceMinor) || dealPriceMinor <= 0) return unavailable(currency, dealPriceMinor);
  let url: URL;
  try { url = new URL(endpoint); } catch { return unavailable(currency, dealPriceMinor); }
  if (url.protocol !== 'https:' || ['localhost', '127.0.0.1', '::1'].includes(url.hostname)) return unavailable(currency, dealPriceMinor);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ productKey: requestedKey, dealPriceMinor, currency }),
      cache: 'no-store',
      signal: AbortSignal.timeout(1300),
    });
    if (!response.ok) return unavailable(currency, dealPriceMinor);
    const data = await response.json() as { productKey?: unknown; comparisons?: unknown };
    if (typeof data.productKey !== 'string' || productKey(data.productKey) !== productKey(requestedKey) || !Array.isArray(data.comparisons)) return unavailable(currency, dealPriceMinor);
    const freshestAllowed = Date.now() - 24 * 60 * 60 * 1000;
    const comparisons = (data.comparisons as Comparison[]).flatMap(item => {
      const source = typeof item.source === 'string' ? allowedSources.get(item.source.trim().toLocaleLowerCase()) : undefined;
      const key = typeof item.productKey === 'string' ? productKey(item.productKey) : '';
      const price = Number(item.priceMinor);
      const observed = typeof item.observedAt === 'string' ? Date.parse(item.observedAt) : NaN;
      if (!source || key !== productKey(requestedKey) || item.currency !== currency || !Number.isSafeInteger(price) || price <= 0 || !Number.isFinite(observed) || observed < freshestAllowed || observed > Date.now() + 5 * 60 * 1000) return [];
      return [{ source, price, observed }];
    });
    const unique = new Map(comparisons.map(item => [item.source, item]));
    const valid = [...unique.values()];
    if (valid.length < 2) return unavailable(currency, dealPriceMinor);
    const prices = valid.map(item => item.price).sort((a, b) => a - b);
    const middle = Math.floor(prices.length / 2);
    const referencePriceMinor = prices.length % 2 ? prices[middle] : Math.round((prices[middle - 1] + prices[middle]) / 2);
    if (referencePriceMinor <= dealPriceMinor) return unavailable(currency, dealPriceMinor);
    const latest = Math.min(...valid.map(item => item.observed));
    return {
      status: 'verified', sources: valid.map(item => item.source), currency, dealPriceMinor, referencePriceMinor,
      savingsPercent: Math.round((1 - dealPriceMinor / referencePriceMinor) * 1000) / 10,
      checkedAt: new Date(latest).toISOString(),
    };
  } catch { return unavailable(currency, dealPriceMinor); }
}
