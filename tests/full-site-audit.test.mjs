import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';

const routeFiles = [
  ['/', 'app/page.tsx'], ['/join', 'app/join/page.tsx'], ['/market', 'app/market/page.tsx'], ['/sell', 'app/sell/page.tsx'],
  ['/auctions', 'app/auctions/page.tsx'], ['/offers', 'app/offers/page.tsx'], ['/wallet', 'app/wallet/page.tsx'],
  ['/merchants', 'app/merchants/page.tsx'], ['/rewards', 'app/rewards/page.tsx'], ['/account', 'app/account/page.tsx'],
  ['/admin', 'app/admin/page.tsx'], ['/terms', 'app/terms/page.tsx'], ['/privacy', 'app/privacy/page.tsx'],
  ['/refund-policy', 'app/refund-policy/page.tsx'], ['/deals/audit-item', 'app/deals/[slug]/page.tsx'],
  ['/profile/audit-user', 'app/profile/[id]/page.tsx'], ['/@audit-user', 'app/[handle]/page.tsx'],
  ['/ambient', 'app/ambient/page.tsx'], ['/nearby', 'app/nearby/page.tsx'], ['/partners', 'app/partners/page.tsx'],
  ['/team/audit-member', 'app/team/[member]/page.tsx'],
];
const apiRoutes = [
  'app/api/merchant/launch/route.ts', 'app/api/merchant/launch/items/route.ts', 'app/api/market/route.ts', 'app/api/auctions/reverse-drop/route.ts', 'app/api/agent/valuate/route.ts',
  'app/api/auctions/bid/route.ts', 'app/api/orders/handover/route.ts', 'app/api/reviews/route.ts',
  'app/api/reviews/reply/route.ts', 'app/api/team/activate/route.ts', 'app/api/admin/team-members/route.ts',
  'app/api/agent/local-blast/route.ts', 'app/api/fx/usd/route.ts', 'app/api/fomo-shield/authorize/route.ts',
  'app/api/agent/parse-listing/route.ts',
  'app/api/auctions/auto-max/route.ts',
  'app/api/fomo-shield/shipment/route.ts', 'app/api/fomo-shield/otp/route.ts', 'app/api/fomo-shield/delivery/route.ts',
  'app/api/webhooks/stripe/route.ts', 'app/api/webhooks/fomo-shield/carrier/route.ts', 'app/api/cron/fomo-shield-expire/route.ts',
];
let server;
let baseUrl;

async function freePort() {
  const listener = createServer();
  await new Promise((resolve, reject) => listener.listen(0, '127.0.0.1', resolve).once('error', reject));
  const { port } = listener.address();
  await new Promise(resolve => listener.close(resolve));
  return port;
}

before(async () => {
  if (!existsSync(new URL('../.next/BUILD_ID', import.meta.url))) return;
  const port = await freePort();
  baseUrl = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  server.stdout.on('data', chunk => { output += chunk.toString(); });
  server.stderr.on('data', chunk => { output += chunk.toString(); });
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) throw new Error(`next start exited early: ${output}`);
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error(`next start did not become ready: ${output}`);
});

after(() => { server?.kill('SIGTERM'); });

test('all user-facing page files exist and are included in the built-route smoke check', () => {
  for (const [, file] of routeFiles) assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `${file} exists`);
});

test('seller capture opens a review sheet before requesting sign-in', () => {
  const form = readFileSync(new URL('../components/account-form.tsx', import.meta.url), 'utf8');
  const signIn = readFileSync(new URL('../components/compact-sign-in.tsx', import.meta.url), 'utf8');
  const camera = readFileSync(new URL('../components/camera-capture.tsx', import.meta.url), 'utf8');
  assert.match(camera, /getUserMedia/);
  assert.match(camera, /capture="environment"/);
  assert.match(form, /<CameraCapture/);
  assert.match(form, /showDraft\(\)/);
  assert.match(form, /className="action-sheet sell-draft-sheet"/);
  assert.match(form, /className="sell-draft-summary"/);
  assert.match(form, /aria-expanded=\{detailsOpen\}/);
  assert.match(form, /Publish Live Now/);
  assert.match(form, /create_live_bidding_v2/);
  assert.match(form, /\/api\/agent\/valuate/);
  assert.match(form, /\/api\/agent\/parse-listing/);
  assert.match(form, /<CompactSignIn consent=\{consent\}/);
  assert.match(signIn, /<PasskeyAction canContinue=\{consent\}/);
  assert.match(signIn, /method==='phone'\?/);
  assert.doesNotMatch(form, /Estimate from photo|قدّر السعر بالصورة/);
});

test('legal consent links wrap naturally in the narrow sell form', () => {
  const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
  assert.match(css, /\.signup-consent > span \{ grid-column:2; display:block/);
  assert.match(css, /grid-template-columns:18px minmax\(0,1fr\)/);
});

test('live stage bids optimistically and auto-max is backed by private Supabase RPCs', () => {
  const stage = readFileSync(new URL('../components/swipe-stage.tsx', import.meta.url), 'utf8');
  const api = readFileSync(new URL('../app/api/auctions/auto-max/route.ts', import.meta.url), 'utf8');
  const migration = readFileSync(new URL('../supabase/migrations/20261231000000_live_auction_auto_max.sql', import.meta.url), 'utf8');
  assert.match(stage, /setOptimisticBid\(\{price:estimate,isLeading:true,pending:true\}\)/);
  assert.match(stage, /navigator\.vibrate\?\.\(12\)/);
  assert.match(stage, /onPointerUp/);
  assert.match(stage, /className="stage-bid-dock"/);
  assert.match(stage, /Place custom bid/);
  assert.match(stage, /amountPiasters:estimate/);
  assert.match(stage, /Smart auto-max|مزايدة تلقائية ذكية/);
  assert.match(api, /set_live_auto_bid_v1/);
  assert.match(migration, /private\.auction_auto_bid_limits/);
  assert.match(migration, /place_live_bid_minimum_v1/);
  assert.match(migration, /m\.max_amount_piasters>=p_amount\+a\.increment_piasters/);
});

test('app installation is user initiated and supports configured native stores',()=>{
  const prompt = readFileSync(new URL('../components/pwa-install-prompt.tsx', import.meta.url), 'utf8');
  const menu = readFileSync(new URL('../components/header-menu.tsx', import.meta.url), 'utf8');
  const worker = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  assert.match(prompt, /beforeinstallprompt/);
  assert.match(prompt, /Add to Home Screen/);
  assert.match(prompt, /FOMODEAL_IOS_STORE_URL/);
  assert.match(prompt, /FOMODEAL_ANDROID_STORE_URL/);
  assert.match(prompt, /serviceWorker\.register\('\/sw\.js'/);
  assert.match(menu, /new Event\('fomodeal-install'\)/);
  assert.match(worker, /startsWith\('\/_next\/static\/'\)/);
});

test('nearest offer banner requires granted geolocation and limits offers to 300 metres', () => {
  const banner = readFileSync(new URL('../components/nearest-venue-banner.tsx', import.meta.url), 'utf8');
  const agent = readFileSync(new URL('../components/fomo-agent.tsx', import.meta.url), 'utf8');
  assert.match(banner, /permission\.state!=='granted'/);
  assert.match(banner, /ambient_nearest_venue_card_v1/);
  assert.match(banner, /row\.distance_m<=300/);
  assert.match(banner, /ambient_repeat_habit_v1/);
  assert.doesNotMatch(agent, /قدّر السعر بالصورة/);
});

test('empty home stage exposes Fomo Shield and a direct photo-appraisal CTA', () => {
  const stage = readFileSync(new URL('../components/swipe-stage.tsx', import.meta.url), 'utf8');
  assert.match(stage, /stage-empty[\s\S]*?<FomoShieldBadge ar=\{ar\}\/>/);
  assert.match(stage, /href="\/sell"[^>]*>\s*<Camera[\s\S]*?قدّر السعر بالصورة/);
});

test('shared menus, tabs, profiles, and agent have explicit high-contrast styles', () => {
  const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
  assert.match(css, /--fomo-yellow:#ffed00/);
  assert.match(css, /--fomo-obsidian:#0a0a0a/);
  assert.match(css, /\.header-menu-card[\s\S]*?background:#0a0a0a/);
  assert.match(css, /\.agent-tabs button[\s\S]*?background:#efefef; color:#111/);
  assert.match(css, /\.public-profile-header/);
  assert.match(css, /html\[data-theme=dark\] \.agent-tabs button\.selected[\s\S]*?background:#ffed00; color:#0a0a0a/);
});

test('every requested page responds with HTTP 200 after a production build', async t => {
  if (!baseUrl) return t.skip('Run after npm run build to start the production-route smoke check.');
  for (const [path] of routeFiles) {
    const response = await fetch(baseUrl + path);
    assert.equal(response.status, 200, `${path} rendered successfully`);
  }
});

test('core API handlers return controlled statuses for empty and invalid requests', async t => {
  if (!baseUrl) return t.skip('Run after npm run build to start the production API smoke check.');
  for (const file of apiRoutes) assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `${file} exists`);
  const checks = await Promise.all([
    fetch(baseUrl + '/api/market'),
    fetch(baseUrl + '/api/auctions/reverse-drop'),
    fetch(baseUrl + '/api/agent/valuate', { method: 'POST' }),
    fetch(baseUrl + '/api/agent/parse-listing', { method: 'POST' }),
    fetch(baseUrl + '/api/auctions/bid', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' }),
    fetch(baseUrl + '/api/auctions/auto-max'),
    fetch(baseUrl + '/api/orders/handover', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
    fetch(baseUrl + '/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
    fetch(baseUrl + '/api/reviews/reply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
    fetch(baseUrl + '/api/team/activate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
    fetch(baseUrl + '/api/admin/team-members', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
    fetch(baseUrl + '/api/agent/local-blast', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
    fetch(baseUrl + '/api/fx/usd'),
    fetch(baseUrl + '/api/fomo-shield/authorize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
    fetch(baseUrl + '/api/fomo-shield/shipment', { method: 'POST' }),
    fetch(baseUrl + '/api/fomo-shield/otp'),
    fetch(baseUrl + '/api/fomo-shield/delivery', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
    fetch(baseUrl + '/api/webhooks/stripe', { method: 'POST' }),
    fetch(baseUrl + '/api/webhooks/fomo-shield/carrier', { method: 'POST' }),
    fetch(baseUrl + '/api/cron/fomo-shield-expire', { method: 'POST' }),
  ]);
  for (const response of checks) assert.notEqual(response.status, 500, `${response.url} returns a handled response`);
  assert.equal(checks[2].status, 400, 'valuation rejects an empty request without crashing');
  assert.equal(checks[3].status, 400, 'voice listing rejects an empty request without crashing');
  assert.equal(checks[11].status, 401, 'local AI blast requires an authenticated merchant');
});
