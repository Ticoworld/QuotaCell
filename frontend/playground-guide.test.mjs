import test from 'node:test';
import assert from 'node:assert/strict';
import { isTrialGuideData } from './src/TrialGuide.tsx';
import { canConfirmPreparedAccess, publicPocketFailureKey, safePublicPocketErrorDetail } from './src/playgroundActivation.ts';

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

const verifiedAccess = {
  networkMode: 'pudge-browser',
  genesis: `0x${'a'.repeat(64)}`,
  pocket: `0x${'b'.repeat(64)}`,
  closed: false,
  indexedTip: { block_number: '0x10', block_hash: `0x${'c'.repeat(64)}` },
  fundTip: { block_number: '0x10', block_hash: `0x${'c'.repeat(64)}` },
  owner: `0x${'d'.repeat(66)}`,
  delegates: [{ publicKey: `0x${'e'.repeat(66)}` }],
};

test('confirms integrated access only after matching Pudge policy, funds, and assigned identity checks', () => {
  assert.equal(canConfirmPreparedAccess(verifiedAccess, verifiedAccess.pocket, verifiedAccess.delegates[0].publicKey, verifiedAccess.genesis), true);
  assert.equal(canConfirmPreparedAccess({ ...verifiedAccess, fundTip: undefined }, verifiedAccess.pocket, verifiedAccess.delegates[0].publicKey, verifiedAccess.genesis), false);
  assert.equal(canConfirmPreparedAccess(verifiedAccess, `0x${'f'.repeat(64)}`, verifiedAccess.delegates[0].publicKey, verifiedAccess.genesis), false);
  assert.equal(canConfirmPreparedAccess(verifiedAccess, verifiedAccess.pocket, `0x${'f'.repeat(66)}`, verifiedAccess.genesis), false);
  assert.equal(canConfirmPreparedAccess({ ...verifiedAccess, networkMode: 'read-only' }, verifiedAccess.pocket, verifiedAccess.delegates[0].publicKey, verifiedAccess.genesis), false);
});

test('classifies public verification failures and redacts long identifiers from details', () => {
  assert.equal(publicPocketFailureKey('Failed to fetch'), 'publicRpcUnavailable');
  assert.equal(publicPocketFailureKey('Pudge indexer is too far behind the node.'), 'publicIndexerLag');
  assert.equal(publicPocketFailureKey('Malformed QCN4/QCT4 state.'), 'publicStateInvalid');
  assert.doesNotMatch(safePublicPocketErrorDetail(`Pocket ${verifiedAccess.pocket} could not be checked.`), /b{64}/i);
});
