import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhone } from '../lib/phone.ts';
test('Egyptian and international phone normalization',()=>{
 assert.equal(normalizePhone('01012345678'),'+201012345678');
 assert.equal(normalizePhone('٠١٠١٢٣٤٥٦٧٨'),'+201012345678');
 assert.equal(normalizePhone('0020 1012345678'),'+201012345678');
 assert.equal(normalizePhone('+966 501234567'),'+966501234567');
 assert.equal(normalizePhone('not a phone'),null);
 assert.equal(normalizePhone('01012'),null);
});
