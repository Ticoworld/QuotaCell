import assert from 'node:assert/strict';
import test from 'node:test';
import { Transaction } from '@ckb-ccc/core';
import { createServer } from 'vite';

test('a reloaded Trycove wallet resumes only the exact request from its own session', async () => {
  const vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  const storage = new Map();
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const previousFetch = globalThis.fetch;
  const options = { issuer: 'https://trycove.netlify.app' };
  const handoff = { pack: 'fixture', session: 'first-fixture-session', capability: 'fixture' };
  const transaction = Transaction.from({ version: 0, witnesses: ['0x00'] });
  const differentWitness = Transaction.from({ version: 0, witnesses: ['0x01'] });
  const posted = [];
  const replies = [];
  try {
    const { TrycoveWallet } = await vite.ssrLoadModule('/src/trycove-receiver.ts');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key),
    } });
    globalThis.fetch = (_url, request) => {
      posted.push(JSON.parse(request.body));
      return new Promise(resolve => replies.push(resolve));
    };
    const firstPage = new TrycoveWallet(handoff, options);
    assert.equal(firstPage.canResumePayment(transaction.toHex()), false);
    const interrupted = firstPage.signOnlyTransaction(transaction);
    const reloadedPage = new TrycoveWallet(handoff, options);
    assert.equal(reloadedPage.canResumePayment(transaction.toHex()), true);
    assert.equal(differentWitness.hash(), transaction.hash());
    assert.equal(reloadedPage.canResumePayment(differentWitness.toHex()), false);
    assert.equal(new TrycoveWallet({ ...handoff, session: 'other-fixture-session' }, options).canResumePayment(transaction.toHex()), false);

    const resumed = reloadedPage.signOnlyTransaction(transaction);
    assert.deepEqual(posted, [
      { kind: 'payment', sessionId: handoff.session, transaction: transaction.toHex() },
      { kind: 'payment', sessionId: handoff.session, transaction: transaction.toHex() },
    ]);
    for (const reply of replies) reply(Response.json({ state: 'rejected' }));
    await assert.rejects(interrupted, /rejected in Trycove/);
    await assert.rejects(resumed, /rejected in Trycove/);
    assert.equal(new TrycoveWallet(handoff, options).canResumePayment(transaction.toHex()), false);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage);
    else delete globalThis.localStorage;
    await vite.close();
  }
});
