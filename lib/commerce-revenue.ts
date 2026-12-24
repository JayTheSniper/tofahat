import type { PoolClient } from 'pg';
import { rows, transaction } from './commerce-db';
import { allocateRevenue, partnerBracket, type Currency } from './monetization';
import { readPayment, type PaymentRecord } from './providers/payments';

type Partner = { user_id: string; recruiter_id: string | null };
async function bracket(client: PoolClient, user: string) {
 const result = await client.query<{ n: string }>(
  'select count(*)::text n from public.partner_attributions where referrer_id=$1 and valid_until>now()', [user]);
 return partnerBracket(Number(result.rows[0].n));
}
async function recordRevenue(client: PoolClient, record: PaymentRecord, receipt: string, user: string) {
 const attribution = await client.query<Partner>(
  'select referrer_id as user_id,recruiter_id from public.partner_attributions where referred_user_id=$1 and valid_until>now()', [user]);
 const partner = attribution.rows[0];
 const direct = partner ? (await bracket(client, partner.user_id)).percent : 0;
 let override = 0;
 if (partner?.recruiter_id && partner.recruiter_id !== partner.user_id) {
  const tier = (await bracket(client, partner.recruiter_id)).tier;
  override = tier === 'diamond' ? 10 : tier === 'gold' ? 8.5 : 7;
 }
 const allocation = allocateRevenue(record.amount_minor, direct, override);
 const inserted = await client.query<{ id: string }>(
  'insert into private.revenue_stream_ledger(source_kind,source_id,currency,fee_minor,treasury_minor,reward_pool_minor,reserve_minor) values($1,$2,$3,$4,$5,$6,$7) on conflict(source_kind,source_id) do nothing returning id',
  [record.kind, receipt, record.currency, record.amount_minor, allocation.treasury, allocation.pool, allocation.reserve]);
 if (!inserted.rows[0] || !partner) return;
 for (const [id, level, split] of [[partner.user_id,1,allocation.direct],[partner.recruiter_id,2,allocation.override]] as const) {
  if (!id) continue;
  for (const bucket of ['cash','credit'] as const) {
   if (split[bucket] <= 0) continue;
   await client.query('insert into private.fomo_revenue_rewards(ledger_id,user_id,level,bucket,amount_minor,expires_at) values($1,$2,$3,$4,$5,case when $4=\'credit\' then now()+interval \'60 days\' else null end)',
    [inserted.rows[0].id,id,level,bucket,split[bucket]]);
  }
 }
}
type BillingRow = PaymentRecord & { user_id: string; listing_id: string | null; status: string };
export async function reconcileBilling(id: string, userId?: string) {
 const [record] = await rows<BillingRow>(
  'select * from private.fomo_billing_sessions where id=$1' + (userId ? ' and user_id=$2' : ''), userId ? [id,userId] : [id]);
 if (!record) return { status: 'not_found' as const };
 record.amount_minor=Number(record.amount_minor);
 if (!record.external_id) return { status: 'pending' as const };
 const result = await readPayment(record);
 if (!result.paid) return { status: 'pending' as const };
 if (result.reference !== record.id || result.currency !== record.currency || result.amount !== Number(record.amount_minor) || !result.receipt)
  return { status: 'mismatch' as const };
 await transaction(async client => {
  const locked = await client.query<BillingRow>('select * from private.fomo_billing_sessions where id=$1 for update',[id]);
  const current=locked.rows[0]; if (!current) throw new Error('Billing record missing');
  await recordRevenue(client,record,result.receipt,current.user_id);
  if (current.status !== 'paid') {
   if (record.kind === 'boost' && current.listing_id) {
    await client.query("update public.listings set listing_tier='fomo_boost',boost_expires_at=now()+interval '24 hours',boost_budget_minor=$3,boost_budget_currency=$4 where id=$1 and owner_id=$2",
     [current.listing_id,current.user_id,record.amount_minor,record.currency]);
    await client.query('insert into private.fomo_boost_alerts(listing_id,city) select id,city from public.listings where id=$1', [current.listing_id]);
   } else if (record.kind === 'verified') {
    const until = new Date(result.paidUntil || Date.now()+30*86400000);
    await client.query('insert into private.fomo_verified_subscriptions(user_id,paid_until,provider,subscription_id) values($1,$2,$3,$4) on conflict(user_id) do update set paid_until=greatest(private.fomo_verified_subscriptions.paid_until,excluded.paid_until),provider=excluded.provider,subscription_id=excluded.subscription_id,updated_at=now()',
     [current.user_id,until,record.provider,result.subscriptionId||null]);
    await client.query("update public.profiles set verified_subscription_status='active',verified_expires_at=$2 where id=$1",[current.user_id,until]);
   }
   await client.query("update private.fomo_billing_sessions set status='paid',paid_at=now(),subscription_id=$2 where id=$1",
    [id,result.subscriptionId||null]);
  } else if (record.kind === 'verified' && result.paidUntil) {
   const until = new Date(result.paidUntil);
   await client.query('update private.fomo_verified_subscriptions set paid_until=greatest(paid_until,$2),updated_at=now() where user_id=$1 and subscription_id=$3',
    [current.user_id,until,result.subscriptionId||null]);
   await client.query('update public.profiles set verified_expires_at=greatest(verified_expires_at,$2) where id=$1',[current.user_id,until]);
  }
 });
 return { status: 'paid' as const };
}
export async function publicCommerceStatus(userId: string) {
 const [row] = await rows<{ verified: boolean }>(
  "select exists(select 1 from private.fomo_verified_subscriptions s join private.fomo_kyc_applications k on k.user_id=s.user_id where s.user_id=$1 and s.paid_until>now() and k.status='approved') as verified",[userId]);
 return { verified: !!row?.verified };
}
export async function partnerRevenue(userId: string) {
 const [counts] = await rows<{ n: string; stores: string }>(
  "select count(*)::text n,count(m.id) filter(where m.status='active')::text stores from public.partner_attributions a left join public.merchant_accounts m on m.owner_id=a.referred_user_id where a.referrer_id=$1 and a.valid_until>now()",[userId]);
 const entries = await rows<{ currency: string; bucket: string; amount: string }>(
  "select l.currency,r.bucket,sum(r.amount_minor)::text amount from private.fomo_revenue_rewards r join private.revenue_stream_ledger l on l.id=r.ledger_id where r.user_id=$1 and (r.bucket='cash' or r.expires_at>now()) group by l.currency,r.bucket",[userId]);
 const pending = await rows<{ currency: string; amount: string }>(
  "select currency,sum(amount_minor)::text amount from private.fomo_cashout_requests where user_id=$1 and status in ('requested','processing','paid') group by currency",[userId]);
 return { ...partnerBracket(Number(counts?.n || 0)), referrals: Number(counts?.n||0), activeStores: Number(counts?.stores||0), entries, pending };
}
export async function requestCashout(userId: string, currency: Currency, amount: number) {
 return transaction(async client => {
  await client.query('select pg_advisory_xact_lock(hashtext($1))',[userId]);
  const earned = await client.query<{ amount: string }>(
   "select coalesce(sum(r.amount_minor),0)::text amount from private.fomo_revenue_rewards r join private.revenue_stream_ledger l on l.id=r.ledger_id where r.user_id=$1 and r.bucket='cash' and l.currency=$2",[userId,currency]);
  const used = await client.query<{ amount: string }>(
   "select coalesce(sum(amount_minor),0)::text amount from private.fomo_cashout_requests where user_id=$1 and currency=$2 and status in ('requested','processing','paid')",[userId,currency]);
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > Number(earned.rows[0].amount)-Number(used.rows[0].amount)) return false;
  await client.query('insert into private.fomo_cashout_requests(user_id,currency,amount_minor) values($1,$2,$3)',[userId,currency,amount]);
  return true;
 });
}

export async function reconcileCommerce() {
 if (!process.env.DATABASE_URL || process.env.FOMO_GATEWAY_LIVE!=='true') return {checked:0,paid:0};
 const due=await rows<{id:string}>(
  "select id from private.fomo_billing_sessions where external_id is not null and (status='pending' and created_at>now()-interval '7 days' or status='paid' and kind='verified' and provider='stripe') order by last_checked_at nulls first limit 20");
 let paid=0;
 for(let i=0;i<due.length;i+=4)await Promise.all(due.slice(i,i+4).map(async({id})=>{
  try{const result=await reconcileBilling(id);if(result.status==='paid')paid++;}
  catch{console.error('Commerce reconciliation deferred', {sessionId:id});}
  finally{await rows('update private.fomo_billing_sessions set last_checked_at=now() where id=$1',[id]);}
 }));
 await rows("update public.partner_attributions a set valid_until=now()+interval '12 months' where a.valid_until<=now() and (select count(*) from public.partner_attributions b join public.merchant_accounts m on m.owner_id=b.referred_user_id and m.status='active' where b.referrer_id=a.referrer_id)>=12");
 return {checked:due.length,paid};
}
