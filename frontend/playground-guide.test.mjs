import test from 'node:test';
import assert from 'node:assert/strict';
import { isTrialGuideData } from './src/TrialGuide.tsx';

const origin = 'https://trycove.example';
const guide = {
  returnUrl: '/trials/rooms/wallet-room/sessions/abcdefghijklmnop',
  steps: [{ id: 'pay', title: 'Make a payment', instructions: 'Follow the payment flow.', observe: ['Notice where preparation happens.'] }],
};

test('accepts bounded guide instructions and a same-origin Trycove return path', () => {
  assert.equal(isTrialGuideData(guide, origin), true);
});

test('rejects external return destinations and non-session routes', () => {
  assert.equal(isTrialGuideData({ ...guide, returnUrl: 'https://attacker.example/trials/rooms/x/sessions/abcdefghijklmnop' }, origin), false);
  assert.equal(isTrialGuideData({ ...guide, returnUrl: '/login' }, origin), false);
});

test('rejects oversized or excessive guide instructions', () => {
  assert.equal(isTrialGuideData({ ...guide, steps: Array.from({ length: 13 }, (_, index) => ({ ...guide.steps[0], id: `step-${index}` })) }, origin), false);
  assert.equal(isTrialGuideData({ ...guide, steps: [{ ...guide.steps[0], instructions: 'x'.repeat(2401) }] }, origin), false);
  assert.equal(isTrialGuideData({ ...guide, privateKey: 'must not cross the guide boundary' }, origin), false);
  assert.equal(isTrialGuideData({ ...guide, steps: [{ ...guide.steps[0], outcome: 'completed' }] }, origin), false);
});
