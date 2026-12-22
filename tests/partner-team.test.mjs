import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { venueCheckInQrDataUrl } from '../lib/venue-qr.ts';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('field activation is phone-OTP verified, signed, and linked to a generated venue QR', () => {
  const page = read('components/team-activation.tsx');
  const route = read('app/api/team/activate/route.ts');
  const migration = read('supabase/migrations/20261229000000_partner_team_wallet_profiles.sql');
  assert.match(page, /phone_confirmed_at/);
  assert.match(page, /merchant-digital-v1/);
  assert.match(page, /venueCheckInQrDataUrl/);
  assert.match(route, /agreementAccepted!==true/);
  assert.match(migration, /signed_by_user_id=owner_user_id/);
  assert.match(migration, /commission_valid_until=clock_timestamp\(\)\+interval '12 months'/);
});

test('venue check-in QR is generated locally and contains no third-party image request', () => {
  const qr = decodeURIComponent(venueCheckInQrDataUrl('A1B2C3D4E5F6').split(',')[1]);
  assert.match(qr, /<svg/);
  assert.match(qr, /viewBox="0 0 37 37"/);
  assert.match(qr, /fomodeal\.com\/ambient\?code=A1B2C3D4E5F6/);
  assert.match(venueCheckInQrDataUrl('A1B2C3D4E5F6'), /^data:image\/svg\+xml,/);
  assert.throws(() => venueCheckInQrDataUrl('short'));
});

test('partner earnings split cash and expiring credits and refresh live', () => {
  const hub = read('components/partner-hub.tsx');
  const migration = read('supabase/migrations/20261229000000_partner_team_wallet_profiles.sql');
  assert.match(hub, /postgres_changes/);
  assert.match(hub, /setInterval\(\(\)=>void refresh\(\),20000\)/);
  assert.match(hub, /Certified/);
  assert.match(hub, /Gold/);
  assert.match(hub, /Diamond/);
  assert.match(migration, /cash_amount:=ceil\(direct_amount\/2\.0\)/);
  assert.match(migration, /interval '60 days'/);
});

test('wallet handover is participant scoped and seller confirmed', () => {
  const route = read('app/api/orders/handover/route.ts');
  const wallet = read('components/wallet-status.tsx');
  assert.match(route, /Order participant required/);
  assert.match(route, /Only the seller can confirm delivery/);
  assert.match(wallet, /handoverToken/);
  assert.match(wallet, /Issue handover code/);
  assert.match(wallet, /Confirm received/);
});

test('public reviews display threaded seller responses', () => {
  const profile = read('components/public-profile.tsx');
  const route = read('app/api/reviews/reply/route.ts');
  const migration = read('supabase/migrations/20261229000000_partner_team_wallet_profiles.sql');
  assert.match(profile, /api\/reviews\/reply/);
  assert.match(profile, /partner_rank/);
  assert.match(route, /reply_to_handover_review_v1/);
  assert.match(migration, /Review owner required/);
});
