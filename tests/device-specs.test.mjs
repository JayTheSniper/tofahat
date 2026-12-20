import test from 'node:test';
import assert from 'node:assert/strict';
import { deviceSpec } from '../lib/device-specs.ts';
test('device dimensions match exact supported models',()=>{
 const max=deviceSpec('iPhone 16 Pro Max 256GB');
 assert.equal(max.height,163);
 assert.equal(max.width,77.6);
 assert.equal(max.depth,8.25);
 assert.equal(max.source,'https://support.apple.com/en-us/121032');
 assert.equal(deviceSpec('iPhone 14').height,146.7);
 assert.equal(deviceSpec('iPad Air 5'),null);
 assert.equal(deviceSpec('iPhone 16 Plus'),null);
});
