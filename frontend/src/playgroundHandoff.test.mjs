import assert from 'node:assert/strict';
import test from 'node:test';
import { initialHandoffStatus, validatedTrycoveReturnUrl } from './playgroundHandoff.ts';

test('prepared access hides the app until activation and accepts only an exact Trycove session return URL', () => {
  assert.equal(initialHandoffStatus(false, false), 'idle');
  assert.equal(initialHandoffStatus(true, true), 'connecting');
  assert.equal(initialHandoffStatus(true, false), 'failed');
  const origin = 'https://trycove-pg03b-isolated.netlify.app';
  const session = '/trials/rooms/quotacell-delegated-payment/sessions/XOUHM3Fp1CXM3cUKioTA6ofM';
  assert.equal(validatedTrycoveReturnUrl(session, origin), `${origin}${session}`);
  assert.equal(validatedTrycoveReturnUrl('https://attacker.example/trials/rooms/a/sessions/b', origin), undefined);
  assert.equal(validatedTrycoveReturnUrl(`${session}?token=private`, origin), undefined);
  assert.equal(validatedTrycoveReturnUrl('/not-a-session', origin), undefined);
  assert.equal(validatedTrycoveReturnUrl(session, 'https://trycove.example/path'), undefined);
  assert.equal(validatedTrycoveReturnUrl(session, 'javascript:alert(1)'), undefined);
});
