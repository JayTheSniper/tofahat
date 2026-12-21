import test from 'node:test';
import assert from 'node:assert/strict';
import { referralCode, referralUrl } from '../lib/referral.ts';
test('referral labels are normalized and bounded',()=>{
 assert.equal(referralCode(' abc-123 '),'ABC-123');
 assert.equal(referralCode('bad code'),'');
 assert.equal(referralCode('A'.repeat(65)),'');
});
test('links retain the listing path, query and fragment',()=>{
 const url=new URL(referralUrl('/listing/123?view=full#details','abc123'));
 assert.equal(url.origin,'https://fomodeal.com');
 assert.equal(url.pathname,'/listing/123');
 assert.equal(url.searchParams.get('view'),'full');
 assert.equal(url.searchParams.get('ref'),'ABC123');
 assert.equal(url.searchParams.get('brokerId'),'ABC123');
 assert.equal(url.hash,'#details');
});
