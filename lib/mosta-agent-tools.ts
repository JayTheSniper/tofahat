import { seedMarketListings } from './seed-market';

export type MostaAction = { type: 'market' | 'sale' | 'cash' | 'merchant' | 'checkout' | 'request'; href: string; summary: string; itemId?: string };

export const externalPriceBenchmarkStatus = {
  status: process.env.FOMO_PRICE_BENCHMARK_URL && process.env.FOMO_PRICE_BENCHMARK_TOKEN ? 'configured' as const : 'not_configured' as const,
  sources: ['Amazon', 'Noon', 'Local retail'],
  guaranteedSavingsPercent: null,
};

export function runMostaTools(text: string): MostaAction {
  const value = text.trim().toLowerCase();
  if (/خصم|تخفيض|sale|عرض/.test(value)) return { type: 'sale', href: '/category/sale', summary: 'عروض SALE المتاحة' };
  if (/لحظ|فومو\s*كاش|flash|drop/.test(value)) return { type: 'cash', href: '/drops', summary: 'صفقات فومو كاش المتاحة' };
  if (/تاجر|مخزون|مبيعات|متجر|أبيع|بيع|merchant|inventory|sales/.test(value)) return { type: 'merchant', href: '/merchants', summary: 'افتح FomoOS لإدارة المخزون والمبيعات' };
  const product = seedMarketListings.find(item => value.includes(item.brand.toLowerCase()) || value.includes(item.model.toLowerCase()) || value.includes(item.title.toLowerCase()));
  if (product && /اشتري|اطلب|شراء|checkout|buy/.test(value)) return { type: 'checkout', href: `/checkout?item=${encodeURIComponent(product.id)}`, summary: product.title, itemId: product.id };
  if (/سوق|ابحث|دور|منتج|جهاز|market|iphone|آيفون/.test(value)) return { type: 'market', href: '/market', summary: product?.title || 'استكشف المنتجات المتاحة' };
  return { type: 'request', href: '/offers', summary: 'أرسل طلبك للمتاجر' };
}
