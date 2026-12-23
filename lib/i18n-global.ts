export const supportedLocales = ['ar', 'en', 'hi', 'ur', 'bn', 'zh'] as const;
export type GlobalLocale = (typeof supportedLocales)[number];
export const supportedCurrencies = ['SAR', 'AED', 'EGP', 'INR', 'PKR', 'BDT', 'CNY', 'USD'] as const;
export type GlobalCurrency = (typeof supportedCurrencies)[number];

export const globalStrings = {
  ar: {
    auctionLive: 'السوق مباشر', goingOnce: 'الفرصة الأولى', goingTwice: 'الفرصة الثانية',
    sold: 'انتهى السوق', placeBid: 'قدّم عرضك', signIn: 'سجّل الدخول',
    voiceOnce: 'السعر {price}، الفرصة الأولى', voiceTwice: 'السعر {price}، الفرصة الثانية',
  },
  en: {
    auctionLive: 'Live market', goingOnce: 'First call', goingTwice: 'Final call',
    sold: 'Market ended', placeBid: 'Make an offer', signIn: 'Sign in',
    voiceOnce: '{price}, first call', voiceTwice: '{price}, final call',
  },
  hi: {
    auctionLive: 'लाइव नीलामी', goingOnce: 'पहली बार', goingTwice: 'दूसरी बार',
    sold: 'नीलामी समाप्त', placeBid: 'बोली लगाएँ', signIn: 'साइन इन करें',
    voiceOnce: '{price} की पहली बोली', voiceTwice: '{price} की दूसरी बोली',
  },
  ur: {
    auctionLive: 'براہِ راست نیلامی', goingOnce: 'پہلی آواز', goingTwice: 'دوسری آواز',
    sold: 'نیلامی ختم', placeBid: 'بولی لگائیں', signIn: 'سائن اِن کریں',
    voiceOnce: '{price} کی پہلی آواز', voiceTwice: '{price} کی دوسری آواز',
  },
  bn: {
    auctionLive: 'লাইভ নিলাম', goingOnce: 'প্রথম ডাক', goingTwice: 'দ্বিতীয় ডাক',
    sold: 'নিলাম শেষ', placeBid: 'দর দিন', signIn: 'সাইন ইন করুন',
    voiceOnce: '{price} প্রথম ডাক', voiceTwice: '{price} দ্বিতীয় ডাক',
  },
  zh: {
    auctionLive: '正在竞拍', goingOnce: '第一次出价', goingTwice: '第二次出价',
    sold: '竞拍结束', placeBid: '出价', signIn: '登录',
    voiceOnce: '{price}，第一次', voiceTwice: '{price}，第二次',
  },
} satisfies Record<GlobalLocale, Record<string, string>>;

const localeFallback: Record<GlobalLocale, string> = {
  ar: 'ar-EG', en: 'en', hi: 'hi-IN', ur: 'ur-PK', bn: 'bn-BD', zh: 'zh-CN',
};

export function formatGlobalCurrency(amountMinor: number, currency: GlobalCurrency, locale: GlobalLocale): string {
  if (!Number.isSafeInteger(amountMinor)) throw new RangeError('Amount must be a safe integer in minor units.');
  return new Intl.NumberFormat(localeFallback[locale], {
    style: 'currency', currency, currencyDisplay: 'symbol', maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

export type FxRateSnapshot = {
  base: GlobalCurrency;
  rates: Partial<Record<GlobalCurrency, number>>;
  fetchedAt: string;
};

/** Converts with a caller-supplied, timestamped rate snapshot; this module does not invent FX rates. */
export function convertMinorCurrency(
  amountMinor: number,
  from: GlobalCurrency,
  to: GlobalCurrency,
  snapshot: FxRateSnapshot,
  now = Date.now(),
): number {
  if (!Number.isSafeInteger(amountMinor)) throw new RangeError('Amount must be a safe integer in minor units.');
  const fetchedAt = Date.parse(snapshot.fetchedAt);
  if (!Number.isFinite(fetchedAt) || fetchedAt > now || now - fetchedAt > 6 * 60 * 60 * 1000) {
    throw new Error('A current FX rate snapshot is required.');
  }
  const fromRate = from === snapshot.base ? 1 : snapshot.rates[from];
  const toRate = to === snapshot.base ? 1 : snapshot.rates[to];
  if (!fromRate || !toRate || !Number.isFinite(fromRate) || !Number.isFinite(toRate) || fromRate <= 0 || toRate <= 0) {
    throw new Error(`FX rates for ${from} and ${to} are unavailable.`);
  }
  return Math.round((amountMinor / fromRate) * toRate);
}
