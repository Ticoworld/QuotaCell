import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('verified public Pocket snapshots are reused across actor views only after canonical, activity-free revalidation', async () => {
  const vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  try {
    const { pocketSnapshotCacheKey, canReuseUnchangedPocketSnapshot, revalidateUnchangedPocketSnapshot } = await vite.ssrLoadModule('/src/browserPudge.ts');
    assert.equal(pocketSnapshotCacheKey('0xABCD'), '0xabcd');
    assert.equal(canReuseUnchangedPocketSnapshot(true, new AbortController().signal, false), true);
    assert.equal(canReuseUnchangedPocketSnapshot(true, new AbortController().signal, true), false);
    assert.equal(canReuseUnchangedPocketSnapshot(false, new AbortController().signal, false), false);
    const aborted = new AbortController(); aborted.abort();
    assert.equal(canReuseUnchangedPocketSnapshot(true, aborted.signal, false), false);

    const a = `0x${'a'.repeat(64)}`;
    const b = `0x${'b'.repeat(64)}`;
    const priorTip = { block_number: '0x10', block_hash: a };
    const previous = { fundTip: priorTip, historyPolicy: { script: { code_hash: 'policy', hash_type: 'type', args: '0x' } }, marker: 'verified snapshot' };
    const signal = new AbortController().signal;
    const sameCheckpoint = async (method) => {
      if (method === 'get_indexer_tip') return priorTip;
      if (method === 'get_tip_header') return { number: '0x10', hash: a };
      if (method === 'get_block_hash') return a;
      throw new Error(`Unexpected RPC ${method}`);
    };
    assert.equal(await revalidateUnchangedPocketSnapshot('0xpocket', previous, sameCheckpoint, signal), previous);

    const nextTip = { block_number: '0x11', block_hash: b };
    const advanced = async (method, params) => {
      if (method === 'get_indexer_tip') return advanced.opening ? nextTip : (advanced.opening = true, nextTip);
      if (method === 'get_tip_header') return { number: '0x11', hash: b };
      if (method === 'get_block_hash') return params[0] === '0x10' ? a : b;
      if (method === 'get_transactions') return { objects: [], last_cursor: '0x' };
      throw new Error(`Unexpected RPC ${method}`);
    };
    const refreshed = await revalidateUnchangedPocketSnapshot('0xpocket', previous, advanced, signal);
    assert.equal(refreshed.marker, previous.marker);
    assert.deepEqual(refreshed.fundTip, nextTip);

    const activity = async (method, params) => {
      if (method === 'get_indexer_tip') return nextTip;
      if (method === 'get_tip_header') return { number: '0x11', hash: b };
      if (method === 'get_block_hash') return params[0] === '0x10' ? a : b;
      if (method === 'get_transactions') return { objects: [{ tx_hash: '0xactivity' }], last_cursor: '0xactivity' };
      throw new Error(`Unexpected RPC ${method}`);
    };
    assert.equal(await revalidateUnchangedPocketSnapshot('0xpocket', previous, activity, signal), undefined);

    const fork = async (method) => {
      if (method === 'get_indexer_tip') return nextTip;
      if (method === 'get_tip_header') return { number: '0x11', hash: b };
      if (method === 'get_block_hash') return `0x${'c'.repeat(64)}`;
      throw new Error(`Unexpected RPC ${method}`);
    };
    assert.equal(await revalidateUnchangedPocketSnapshot('0xpocket', previous, fork, signal), undefined);
  } finally {
    await vite.close();
  }
});
