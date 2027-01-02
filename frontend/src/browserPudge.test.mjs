import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { Transaction } from '@ckb-ccc/core';
import { createServer } from 'vite';

test('reloaded signed intents require fresh exact-hash consent and uncertain intents cannot be resent', async () => {
  const vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  const pocket = 'fixture';
  const id = 'request';
  const hash = '0x1234';
  const publicKey = '0x5678';
  const journal = [{ state: 'signed', payment: { id, publicKey }, hash, signed: 'fixture bytes' }];
  let writes = 0;
  const previousStorage = globalThis.localStorage;
  const previousLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');
  globalThis.localStorage = { getItem: () => JSON.stringify(journal), setItem: () => { writes++; } };
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_, action) => action() } });
  try {
    const { actorCreationScope, prepareBrowserOwner, readBrowserIntent, submitBrowserPayment } = await vite.ssrLoadModule('/src/browserPudge.ts');
    assert.equal(readBrowserIntent(pocket, publicKey).hash, hash);
    await assert.rejects(submitBrowserPayment(pocket, id, 'fixture bytes'), /Broadcast approval required/);
    const verifySigner = async () => publicKey;
    await assert.rejects(submitBrowserPayment(pocket, id, 'fixture bytes', { hash: 'wrong hash', publicKey, verifySigner }), /Broadcast approval required/);
    await assert.rejects(submitBrowserPayment(pocket, id, 'fixture bytes', { hash, publicKey: 'wrong signer', verifySigner }), /Broadcast approval required/);
    await assert.rejects(submitBrowserPayment(pocket, id, 'different bytes', { hash, publicKey, verifySigner }), /Unknown or expired/);
    journal[0].state = 'uncertain';
    assert.equal(readBrowserIntent(pocket, publicKey), undefined);
    assert.deepEqual(await submitBrowserPayment(pocket, id, 'fixture bytes', { hash, publicKey, verifySigner }), { txHash: hash, state: 'uncertain' });
    journal[0].state = 'committed';
    const owner = '0x0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
    journal[0].payment.publicKey = owner;
    journal[0].ownerRequest = { operation: 'genesis', draftId: 'same-draft' };
    await assert.rejects(prepareBrowserOwner(actorCreationScope(owner), {
      operation: 'genesis', draftId: 'same-draft', id: crypto.randomUUID(), publicKey: owner,
    }), /draft already has a confirmed creation transaction/);
    assert.equal(writes, 0);
  } finally {
    globalThis.localStorage = previousStorage;
    if (previousLocks) Object.defineProperty(navigator, 'locks', previousLocks);
    else delete navigator.locks;
    await vite.close();
  }
});

test('a saved funding intent cannot sign or broadcast a reserved deployment outpoint', async () => {
  const vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  const deployment = JSON.parse(await readFile(new URL('../../evidence/wo15/pudge-deployment.json', import.meta.url)));
  const publicKey = '0x0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
  const id = 'funding-request';
  const journal = [];
  const previousStorage = globalThis.localStorage;
  const previousLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');
  globalThis.localStorage = { getItem: () => JSON.stringify(journal), setItem: () => assert.fail('A reserved intent must not be persisted') };
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_, action) => action() } });
  try {
    const { validateBeforeSigning, submitBrowserPayment } = await vite.ssrLoadModule('/src/browserPudge.ts');
    const retired = JSON.parse(await readFile(new URL('../../evidence/wo15/retired-code-cells.json', import.meta.url)));
    for (const previousOutput of [deployment.deployed.Q, ...retired.cells]) {
    journal.length = 0;
    const tx = Transaction.from({ inputs: [{ previousOutput, since: 0 }] });
    const prepared = { id, publicKey, genesis: deployment.genesis, fee: '500000', transaction: tx.toHex() };
    journal.push({ operation: 'deposit', state: 'prepared', payment: { id, publicKey }, prepared, hash: tx.hash() });
    await assert.rejects(validateBeforeSigning('fixture', prepared), /reserved deployment dependency/);
    journal[0].state = 'signed';
    journal[0].signed = tx.toHex();
    await assert.rejects(submitBrowserPayment('fixture', id, tx.toHex(), {
      hash: tx.hash(), publicKey, verifySigner: async () => publicKey,
    }), /reserved deployment dependency/);
    }
  } finally {
    globalThis.localStorage = previousStorage;
    if (previousLocks) Object.defineProperty(navigator, 'locks', previousLocks);
    else delete navigator.locks;
    await vite.close();
  }
});
