import test from 'node:test';
import assert from 'node:assert/strict';
import { auctionCadenceLabel, auctionCadencePhase } from '../lib/auction-cadence.ts';
import { convertMinorCurrency, formatGlobalCurrency, globalStrings } from '../lib/i18n-global.ts';

test('auction cadence changes at the configured final three and one-and-a-half seconds', () => {
  assert.equal(auctionCadencePhase(3.1), 'active');
  assert.equal(auctionCadencePhase(3), 'once');
  assert.equal(auctionCadencePhase(1.5), 'twice');
  assert.equal(auctionCadencePhase(0), 'ended');
  assert.equal(auctionCadenceLabel('twice', 'ar-EG'), 'حراج · اثنين');
});

test('global copy includes all supported launch locales and currency formatting', () => {
  assert.deepEqual(Object.keys(globalStrings).sort(), ['ar', 'bn', 'en', 'hi', 'ur', 'zh']);
  assert.match(formatGlobalCurrency(25000, 'SAR', 'ar'), /٢٥٠/);
  assert.match(formatGlobalCurrency(8200, 'EGP', 'en'), /82/);
});

test('currency conversion requires a fresh explicit rate snapshot', () => {
  const now = Date.parse('2026-12-24T12:00:00.000Z');
  const snapshot = { base: 'USD', rates: { EGP: 50, SAR: 3.75 }, fetchedAt: '2026-12-24T11:00:00.000Z' };
  assert.equal(convertMinorCurrency(10000, 'USD', 'EGP', snapshot, now), 500000);
  assert.throws(() => convertMinorCurrency(10000, 'USD', 'EGP', { ...snapshot, fetchedAt: '2026-12-23T00:00:00.000Z' }, now), /current FX rate/);
});
