import test from 'node:test';
import assert from 'node:assert/strict';
import {
  marketCategories,
  marketQuickFilters,
  marketQuickFilterNames,
  matchesMarketQuickFilter,
} from '../lib/market-categories.ts';

test('market pills use the requested six high-velocity filters and omit home appliances', () => {
  assert.deepEqual(marketQuickFilters, ['all', 'iphone', 'mac-ipad', 'gaming-perfume', 'nearby', 'wholesale']);
  assert.equal(marketCategories.includes('appliances'), false);
  assert.deepEqual(marketQuickFilterNames.all, { ar: 'الكل 🔥', en: 'All 🔥' });
  assert.deepEqual(marketQuickFilterNames.iphone, { ar: 'آيفون 📱', en: 'iPhone 📱' });
  assert.deepEqual(marketQuickFilterNames['mac-ipad'], { ar: 'ماك وآيباد 💻', en: 'Mac & iPad 💻' });
  assert.deepEqual(marketQuickFilterNames['gaming-perfume'], { ar: 'ألعاب وعطور 🎮', en: 'Gaming & fragrance 🎮' });
  assert.deepEqual(marketQuickFilterNames.nearby, { ar: 'عروض جنبك ☕', en: 'Nearby offers ☕' });
  assert.deepEqual(marketQuickFilterNames.wholesale, { ar: 'تصفيات الجملة 🏷️', en: 'Wholesale lots 🏷️' });
});

test('product filters match Arabic and English high-velocity titles', () => {
  assert.equal(matchesMarketQuickFilter('iphone', 'phones', 'iPhone 16 Pro Max'), true);
  assert.equal(matchesMarketQuickFilter('iphone', 'phones', 'Samsung Galaxy S24 Ultra'), false);
  assert.equal(matchesMarketQuickFilter('mac-ipad', 'computers', 'MacBook Pro M3'), true);
  assert.equal(matchesMarketQuickFilter('mac-ipad', 'computers', 'iPad Pro M4'), true);
  assert.equal(matchesMarketQuickFilter('gaming-perfume', 'gaming', 'PlayStation 5 Slim'), true);
  assert.equal(matchesMarketQuickFilter('gaming-perfume', 'electronics', 'Creed Aventus'), true);
  assert.equal(matchesMarketQuickFilter('gaming-perfume', 'electronics', 'عطر ديور سوفاج أصلي'), true);
  assert.equal(matchesMarketQuickFilter('nearby', 'electronics', 'Madinaty Specialty Coffee pass'), true);
  assert.equal(matchesMarketQuickFilter('nearby', 'electronics', 'iPhone 15 Pro'), false);
  assert.equal(matchesMarketQuickFilter('wholesale', 'electronics', 'B2B iPhone Wholesale Lot (5 Units)'), true);
});
