import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

const stripeBase = 'https://api.stripe.com/v1';

export function shieldOtp() {
  const value = randomInt(0, 10_000).toString().padStart(4, '0');
  const key = process.env.FOMO_SHIELD_OTP_ENCRYPTION_KEY;
  if (!key) throw new Error('OTP encryption is not configured.');
  const encryptionKey = Buffer.from(key, 'base64');
  if (encryptionKey.length !== 32) throw new Error('OTP encryption key must be 32 bytes.');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey, iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return {
    value,
    hash: createHash('sha256').update(value).digest('hex'),
    ciphertext: ciphertext.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
  };
}

export function revealShieldOtp(record: { ciphertext: string; iv: string; tag: string }) {
  const key = process.env.FOMO_SHIELD_OTP_ENCRYPTION_KEY;
  if (!key) throw new Error('OTP encryption is not configured.');
  const encryptionKey = Buffer.from(key, 'base64');
  if (encryptionKey.length !== 32) throw new Error('OTP encryption key must be 32 bytes.');
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey, Buffer.from(record.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(record.tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(record.ciphertext, 'base64')), decipher.final()]).toString('utf8');
}

export function stripeAuthorization() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('Stripe is not configured.');
  return key;
}

export async function stripeRequest(path: string, body?: URLSearchParams, connectedAccount?: string, idempotencyKey?: string) {
  const headers = new Headers({ Authorization: `Bearer ${stripeAuthorization()}` });
  if (body) headers.set('Content-Type', 'application/x-www-form-urlencoded');
  if (connectedAccount) headers.set('Stripe-Account', connectedAccount);
  if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey);
  const response = await fetch(`${stripeBase}${path}`, {
    method: body ? 'POST' : 'GET', headers, body, signal: AbortSignal.timeout(12_000),
  });
  const payload = await response.json().catch(() => ({})) as { id?: string; url?: string; status?: string; error?: { message?: string } };
  if (!response.ok) throw new Error(payload.error?.message || `Stripe request failed (${response.status}).`);
  return payload;
}

export function verifyStripeSignature(payload: string, header: string, secret: string) {
  const parts = header.split(',').map(value => value.split('=', 2));
  const timestamp = parts.find(([key]) => key === 't')?.[1];
  const signatures = parts.filter(([key]) => key === 'v1').map(([, value]) => value || '');
  if (!timestamp || !/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300 || !signatures.length) return false;
  const expected = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest();
  return signatures.some(value => {
    if (!/^[a-f0-9]{64}$/i.test(value)) return false;
    const received = Buffer.from(value, 'hex');
    return received.length === expected.length && timingSafeEqual(received, expected);
  });
}

export function verifyCarrierSignature(payload: string, signature: string, secret: string) {
  if (!/^[a-f0-9]{64}$/i.test(signature) || !secret) return false;
  const expected = createHmac('sha256', secret).update(payload).digest();
  const received = Buffer.from(signature, 'hex');
  return received.length === expected.length && timingSafeEqual(received, expected);
}
