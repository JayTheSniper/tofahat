import type { BillingKind, Currency } from '../monetization';
export type Provider = 'stripe' | 'paymob' | 'tap';
export type PaymentRecord = {
 id: string; kind: BillingKind; currency: Currency; amount_minor: number;
 provider: Provider; external_id: string | null; subscription_id: string | null;
};
export type Customer = { firstName: string; lastName: string; email: string; phone: string; city: string; country: string };
export type PaymentResult = { paid: boolean; amount: number; currency: string; reference: string; receipt: string; subscriptionId?: string; paidUntil?: number };
export const providerNames: Provider[] = ['stripe','paymob','tap'];
export function providerReady(provider: Provider) {
 if (process.env.FOMO_GATEWAY_LIVE !== 'true' || !process.env.DATABASE_URL) return false;
 if (provider === 'stripe') return !!process.env.STRIPE_SECRET_KEY?.startsWith('sk_live_');
 if (provider === 'tap') return !!(process.env.TAP_SECRET_KEY?.startsWith('sk_live_') && process.env.TAP_MERCHANT_ID);
 return !!(/^sk_?live(?:_|$)/.test(process.env.PAYMOB_SECRET_KEY||'') && process.env.PAYMOB_PUBLIC_KEY &&
  process.env.PAYMOB_API_KEY && (process.env.PAYMOB_INTEGRATION_IDS || ['EGP','SAR','AED','USD'].some(c=>Object.keys(paymobMethods(c as Currency)).length)));
}
async function json(url: string, init: RequestInit = {}) {
 const r = await fetch(url, { ...init, signal: AbortSignal.timeout(15000), cache: 'no-store' });
 if (!r.ok) throw new Error('Payment provider request failed');
 return await r.json() as Record<string, unknown>;
}
const jsonHeaders = { 'Content-Type': 'application/json' };
async function stripe(path: string, form?: URLSearchParams) {
 return json('https://api.stripe.com/v1/' + path, {
  method: form ? 'POST' : 'GET',
  headers: { Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY,
   ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
  ...(form ? { body: form.toString() } : {})
 });
}
export function paymobMethods(currency:Currency='EGP') {
 const methods:Record<string,number>={};
 for(const [name,value] of Object.entries(process.env)){
  const match=name.match(new RegExp('^PAYMOB_'+currency+'_([A-Z0-9_]+)_INTEGRATION_ID$'))||
   (currency==='EGP'&&!/^PAYMOB_(EGP|SAR|AED|USD)_/.test(name)?name.match(/^PAYMOB_([A-Z0-9_]+)_INTEGRATION_ID$/):null);
  const id=Number(value);
  if(match&&Number.isSafeInteger(id)&&id>0)methods[match[1].toLowerCase()]=id;
 }
 return methods;
}
export async function createPayment(record: PaymentRecord, customer: Customer, origin: string, method?:string) {
 const { id, kind, amount_minor: amount, currency, provider } = record;
 const label = kind === 'boost' ? 'FOMO Boost · 24 hours' : 'FOMO Verified · monthly';
 const redirect = origin + '/billing?session=' + encodeURIComponent(id);
 if (provider === 'stripe') {
  const form = new URLSearchParams({
   mode: kind === 'verified' ? 'subscription' : 'payment',
   success_url: redirect, cancel_url: redirect + '&cancelled=1',
   client_reference_id: id,
   'line_items[0][price_data][currency]': currency.toLowerCase(),
   'line_items[0][price_data][unit_amount]': String(amount),
   'line_items[0][price_data][product_data][name]': label,
   'line_items[0][quantity]': '1'
  });
  if (customer.email) form.set('customer_email',customer.email);
  if (kind === 'verified') form.set('line_items[0][price_data][recurring][interval]', 'month');
  const result = await stripe('checkout/sessions', form);
  if (typeof result.id !== 'string' || typeof result.url !== 'string') throw new Error('Invalid checkout response');
  return { externalId: result.id, url: result.url };
 }
 if (provider === 'paymob') {
  const selected=method?paymobMethods(currency)[method]:undefined;
  if(method&&!selected)throw new Error('Payment method unavailable');
  const defaults=currency==='EGP'?(process.env.PAYMOB_INTEGRATION_IDS||'').split(',').map(Number).filter(n=>Number.isSafeInteger(n)&&n>0):[];
  const ids=selected?[selected]:[...new Set([...defaults,...Object.values(paymobMethods(currency))])];
  if (!ids.length) throw new Error('Paymob integration IDs missing');
  const result = await json('https://accept.paymob.com/v1/intention/', {
   method: 'POST', headers: { ...jsonHeaders, Authorization: 'Token ' + process.env.PAYMOB_SECRET_KEY },
   body: JSON.stringify({ amount, currency, payment_methods: ids,
    items: [{ name: label, amount, quantity: 1, description: label }],
    special_reference: id, redirection_url: redirect,
    billing_data: { first_name: customer.firstName, last_name: customer.lastName, email: customer.email,
     phone_number: customer.phone, city: customer.city, country: customer.country,
     street: 'NA', building: 'NA', floor: 'NA', apartment: 'NA', state: customer.city } })
  });
  if (typeof result.client_secret !== 'string' || !result.intention_order_id) throw new Error('Invalid Paymob response');
  const url = new URL('https://accept.paymob.com/unifiedcheckout/');
  url.searchParams.set('publicKey', process.env.PAYMOB_PUBLIC_KEY || '');
  url.searchParams.set('clientSecret', result.client_secret);
  return { externalId: String(result.intention_order_id), url: url.href };
 }
 const result = await json('https://api.tap.company/v2/charges/', {
  method: 'POST', headers: { ...jsonHeaders, Authorization: 'Bearer ' + process.env.TAP_SECRET_KEY },
  body: JSON.stringify({ amount: amount / 100, currency, description: label,
   customer: { first_name: customer.firstName, last_name: customer.lastName, email: customer.email,
    phone: { country_code: customer.phone.split(' ')[0].replace('+',''), number: customer.phone.split(' ')[1] || '' } },
   merchant: { id: process.env.TAP_MERCHANT_ID }, source: { id: 'src_all' },
   reference: { order: id, transaction: id }, redirect: { url: redirect } })
 });
 const transaction = result.transaction as { url?: unknown } | undefined;
 if (typeof result.id !== 'string' || typeof transaction?.url !== 'string') throw new Error('Invalid Tap response');
 return { externalId: result.id, url: transaction.url };
}
export async function readPayment(record: PaymentRecord): Promise<PaymentResult> {
 if (!record.external_id) throw new Error('Checkout not created');
 if (record.provider === 'stripe') {
  const session = await stripe('checkout/sessions/' + encodeURIComponent(record.external_id));
  if (record.kind === 'verified' && session.payment_status === 'paid' && typeof session.subscription === 'string') {
   const subscription = await stripe('subscriptions/' + encodeURIComponent(session.subscription) + '?expand%5B%5D=latest_invoice');
   const invoice = subscription.latest_invoice as Record<string, unknown> | null;
   const items = subscription.items as { data?: Array<{ current_period_end?: number }> } | undefined;
   const end = Number(items?.data?.[0]?.current_period_end || subscription.current_period_end);
   return { paid: !!invoice && invoice.paid === true && subscription.status === 'active' && end > Date.now()/1000,
    amount: Number(invoice?.amount_paid), currency: String(invoice?.currency || '').toUpperCase(),
    reference: String(session.client_reference_id || ''), receipt: String(invoice?.id || ''),
    subscriptionId: session.subscription, paidUntil: end * 1000 };
  }
  return { paid: session.payment_status === 'paid', amount: Number(session.amount_total),
   currency: String(session.currency || '').toUpperCase(), reference: String(session.client_reference_id || ''), receipt: String(session.id || '') };
 }
 if (record.provider === 'paymob') {
  const auth = await json('https://accept.paymob.com/api/auth/tokens', { method: 'POST', headers: jsonHeaders,
   body: JSON.stringify({ api_key: process.env.PAYMOB_API_KEY }) });
  const result = await json('https://accept.paymob.com/api/ecommerce/orders/transaction_inquiry', {
   method: 'POST', headers: jsonHeaders, body: JSON.stringify({ auth_token: auth.token, order_id: record.external_id }) });
  const order = result.order as Record<string, unknown> | undefined;
  return { paid: result.success === true && result.pending === false && result.is_refunded !== true &&
    result.is_voided !== true && (result.is_capture === true || result.is_standalone_payment === true) && result.is_live === true,
   amount: Number(result.amount_cents), currency: String(result.currency || '').toUpperCase(),
   reference: String(order?.merchant_order_id || ''), receipt: String(result.id || '') };
 }
 const result = await json('https://api.tap.company/v2/charges/' + encodeURIComponent(record.external_id), {
  headers: { Authorization: 'Bearer ' + process.env.TAP_SECRET_KEY } });
 const ref = result.reference as Record<string, unknown> | undefined;
 return { paid: result.status === 'CAPTURED' && result.live_mode === true,
  amount: Math.round(Number(result.amount) * 100), currency: String(result.currency || '').toUpperCase(),
  reference: String(ref?.order || ''), receipt: String(result.id || '') };
}
