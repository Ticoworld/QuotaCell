import assert from 'node:assert/strict';
import { createECDH } from 'node:crypto';
import * as c from '@ckb-ccc/core';
import { discoverPublicPocket, discoverPublicPockets, httpRpc, publicDiscoveryNetwork } from './publicDiscovery.ts';

const publicKey = '0x0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
const tip = { number: '0x10', hash: `0x${'11'.repeat(32)}` };
const indexed = { block_number: tip.number, block_hash: tip.hash };
function rpcFor(overrides = {}) {
  return async (method, params = []) => {
    if (method === 'get_consensus') return { id: 'ckb_testnet' };
    if (method === 'get_block_hash') return params[0] === '0x0' ? publicDiscoveryNetwork.genesis : (overrides.canonical === false && params[0] === indexed.block_number ? `0x${'22'.repeat(32)}` : tip.hash);
    if (method === 'get_tip_header') return overrides.tip || tip;
    if (method === 'get_indexer_tip') return overrides.indexed || indexed;
    if (method === 'get_cells') return { objects: [], last_cursor: '0x' };
    throw new Error(`Unexpected RPC method ${method}`);
  };
}

assert.deepEqual(await discoverPublicPockets(publicKey, rpcFor()), []);
const advancedHash = `0x${'66'.repeat(32)}`;
let indexerReads = 0;
assert.deepEqual(await discoverPublicPockets(publicKey, async (method, params) => {
  if (method === 'get_indexer_tip' && ++indexerReads === 2) return { block_number: '0x11', block_hash: advancedHash };
  if (method === 'get_block_hash' && params[0] === '0x11') return advancedHash;
  return rpcFor()(method, params);
}), []);
indexerReads = 0;
await assert.rejects(discoverPublicPockets(publicKey, async (method, params) => {
  if (method === 'get_indexer_tip' && ++indexerReads === 2) return { block_number: '0x11', block_hash: advancedHash };
  return rpcFor()(method, params);
}), /indexer changed/);
await assert.rejects(discoverPublicPocket('bad-id', rpcFor()), /Invalid Pocket ID/);
await assert.rejects(discoverPublicPocket(`0x${'33'.repeat(32)}`, rpcFor()), /Pocket was not found/);
await assert.rejects(discoverPublicPocket(`0x${'33'.repeat(32)}`, async () => { throw new Error('RPC offline'); }), /RPC offline/);
function keyFrom(seed) { const ecdh = createECDH('secp256k1'); ecdh.setPrivateKey(Buffer.from(seed.padStart(64, '0'), 'hex')); return `0x${ecdh.getPublicKey(null, 'compressed').toString('hex')}`; }
function write128(data, offset, value) { let amount = BigInt(value); for (let i = 0; i < 16; i++) { data[offset + i] = Number(amount & 255n); amount >>= 8n; } }
const ownerKey = keyFrom('01'), delegateOne = keyFrom('02'), delegateTwo = keyFrom('03'), recipientOne = keyFrom('04'), recipientTwo = keyFrom('05');
const state = Buffer.alloc(466); Buffer.from('51434e34040000', 'hex').copy(state); state[7] = 3; write128(state, 8, 12200000000n);
Buffer.from(ownerKey.slice(2), 'hex').copy(state, 125);
for (const [index, publicKey, recipient] of [[0, delegateOne, recipientOne], [1, delegateTwo, recipientTwo]]) {
  const offset = 158 + 154 * index;
  Buffer.from(publicKey.slice(2), 'hex').copy(state, offset);
  const lock = c.Script.from({ codeHash: '0x9bd7e06f3ecf4be0f2fcd2188b23f1b9fcc88e5d4b65a8637b17723bbda3cce8', hashType: 'type', args: c.hashCkb(c.bytesFrom(recipient)).slice(0, 42) });
  Buffer.from(lock.toBytes()).copy(state, offset + 33);
  write128(state, offset + 106, 6100000000n); write128(state, offset + 138, 6100000000n);
}
const activeType = { code_hash: '0xd03e5921d5499f74ee734d48e51915a0b996840de1bcfc6a6703007ad810714e', hash_type: 'data2', args: `0x${'44'.repeat(32)}` };
const activeOutput = { capacity: '0x8bb2c97000', lock: { code_hash: '0x3b521cc4b552f109d092d8cc468a8048acb53c5952dbe769d2b2f9cf6e47f7f1', hash_type: 'data1', args: '0x' }, type: activeType };
const activePoint = { tx_hash: `0x${'55'.repeat(32)}`, index: '0x0' }, activeData = `0x${state.toString('hex')}`;
const activePocketId = c.Script.from({ codeHash: activeType.code_hash, hashType: activeType.hash_type, args: activeType.args }).hash();
const activeRpc = async (method, params = []) => {
  if (method === 'get_consensus') return { id: 'ckb_testnet' };
  if (method === 'get_block_hash') return params[0] === '0x0' ? publicDiscoveryNetwork.genesis : tip.hash;
  if (method === 'get_tip_header') return tip;
  if (method === 'get_indexer_tip') return indexed;
  if (method === 'get_cells') return { objects: [{ out_point: activePoint, block_number: tip.number, output: activeOutput, output_data: activeData }], last_cursor: '0x' };
  if (method === 'get_live_cell') return { status: 'live', cell: { output: activeOutput, data: { content: activeData } } };
  if (method === 'get_transaction') return { tx_status: { status: 'committed', block_hash: tip.hash }, transaction: { outputs: [activeOutput], outputs_data: [activeData] } };
  if (method === 'get_header') return tip;
  throw new Error(`Unexpected RPC method ${method}`);
};
const activeResult = await discoverPublicPocket(activePocketId, activeRpc);
assert.equal(activeResult.closed, false);
assert.equal(activeResult.role, 'public');
assert.equal(activeResult.summary.sharedLimit, '12200000000');
assert.equal(activeResult.summary.delegates.length, 2);
// A stranger's Pocket with an impossible delegate key must not hide anyone else's Pockets.
{
  const badState = Buffer.from(state); badState.fill(0, 158, 191); badState[158] = 2; badState[190] = 5;
  const badType = { ...activeType, args: `0x${'77'.repeat(32)}` }, badOutput = { ...activeOutput, type: badType };
  const badData = `0x${badState.toString('hex')}`, badId = c.Script.from({ codeHash: badType.code_hash, hashType: badType.hash_type, args: badType.args }).hash();
  const good = { out_point: activePoint, block_number: tip.number, output: activeOutput, output_data: activeData };
  const bad = { out_point: { tx_hash: `0x${'78'.repeat(32)}`, index: '0x0' }, block_number: tip.number, output: badOutput, output_data: badData };
  const mixed = objects => async (method, params) => method === 'get_cells' ? { objects, last_cursor: '0x' } : activeRpc(method, params);
  const originalWarn = console.warn; let warnings = 0; console.warn = () => { warnings++; };
  try {
    for (const objects of [[bad, good], [good, bad], [bad, good, { ...bad, out_point: { tx_hash: `0x${'79'.repeat(32)}`, index: '0x0' }, output_data: '0x00' }]]) {
      for (const key of [ownerKey, delegateOne, delegateTwo]) {
        assert.deepEqual((await discoverPublicPockets(key, mixed(objects))).map(item => item.pocket), [activePocketId]);
      }
    }
    assert.equal(warnings, 12);
    assert.equal((await discoverPublicPocket(activePocketId, mixed([bad, good]))).pocket, activePocketId);
  } finally { console.warn = originalWarn; }
  // Opening the bad Pocket itself is still refused, and a faulty index still stops the search.
  await assert.rejects(discoverPublicPocket(badId, mixed([bad, good])), /Invalid compressed public key in Pocket state/);
  await assert.rejects(discoverPublicPockets(ownerKey, mixed([good, good])), /Duplicate indexer outpoint/);
}
await assert.rejects(discoverPublicPockets(publicKey, async (method) => method === 'get_consensus' ? { id: 'ckb_dev' } : null), /not the verified Pudge testnet/);
await assert.rejects(discoverPublicPockets(publicKey, rpcFor({ tip: { number: '0x100', hash: tip.hash }, indexed: { block_number: '0x1', block_hash: tip.hash } })), /too far behind/);
await assert.rejects(discoverPublicPockets(publicKey, rpcFor({ canonical: false })), /not canonical/);
await assert.rejects(discoverPublicPockets('0x1234', rpcFor()), /compressed public key/);
console.log('Hosted discovery rejects wrong network, stale/noncanonical indexer snapshots, and malformed wallet identities');

const originalFetch = globalThis.fetch;
const calls = [];
const primary = publicDiscoveryNetwork.rpc;
const backup = 'https://testnet.ckbapp.dev/';
let backupGenesis = 'wrong genesis';
try {
  globalThis.fetch = async (url, options) => {
    const { id, method } = JSON.parse(options.body);
    calls.push([url, method]);
    if (url === primary) throw new DOMException('signal timed out', 'TimeoutError');
    return Response.json({ jsonrpc: '2.0', id, result: method === 'get_block_hash' ? backupGenesis : { median: '0x4e20' } });
  };
  await assert.rejects(httpRpc('get_fee_rate_statistics', ['0x65']), /Backup RPC is not the verified Pudge testnet/);
  assert.deepEqual(calls.splice(0), [[primary, 'get_fee_rate_statistics'], [backup, 'get_block_hash']]);
  backupGenesis = publicDiscoveryNetwork.genesis;
  assert.deepEqual(await httpRpc('get_fee_rate_statistics', ['0x65']), { median: '0x4e20' });
  await assert.rejects(httpRpc('send_transaction', ['fixture']), /signal timed out/);
  assert.deepEqual(calls, [[primary, 'get_fee_rate_statistics'], [backup, 'get_block_hash'],
    [backup, 'get_fee_rate_statistics'], [primary, 'send_transaction']]);
} finally {
  globalThis.fetch = originalFetch;
}

const originalSetTimeout = globalThis.setTimeout;
const originalNow = Date.now;
try {
  Date.now = () => originalNow() + 61_000;
  globalThis.setTimeout = (callback, delay, ...args) => originalSetTimeout(callback, delay === 4_500 ? 1 : delay, ...args);
  calls.length = 0;
  let preferredCancelled = false;
  globalThis.fetch = async (url, options) => {
    const { id, method } = JSON.parse(options.body);
    calls.push([url, method]);
    if (url === primary) {
      if (method === 'get_transaction') return Response.json({ jsonrpc: '2.0', id, error: { message: 'Invalid method parameters' } });
      return new Promise((_, reject) => options.signal.addEventListener('abort', () => {
        preferredCancelled = true;
        reject(options.signal.reason);
      }, { once: true }));
    }
    return Response.json({ jsonrpc: '2.0', id, result: method === 'get_block_hash' ? backupGenesis : { status: 'live' } });
  };
  await assert.rejects(httpRpc('get_transaction', [activePoint.tx_hash], 'safety'), /Invalid method parameters/);
  assert.deepEqual(calls.splice(0), [[primary, 'get_transaction']]);
  assert.deepEqual(await httpRpc('get_live_cell', [activePoint, true]), { status: 'live' });
  assert.equal(preferredCancelled, true);
  assert.deepEqual(calls.splice(0), [[primary, 'get_live_cell'], [backup, 'get_block_hash'], [backup, 'get_live_cell']]);

  globalThis.fetch = async (url, options) => {
    const { id, method } = JSON.parse(options.body);
    calls.push([url, method]);
    if (url === backup) return new Promise((_, reject) => options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true }));
    return Response.json({ jsonrpc: '2.0', id, result: { status: 'live' } });
  };
  assert.deepEqual(await httpRpc('get_live_cell', [activePoint, true]), { status: 'live' });
  assert.deepEqual(await httpRpc('get_live_cell', [activePoint, false]), { status: 'live' });
  assert.deepEqual(calls, [[backup, 'get_live_cell'], [primary, 'get_live_cell'], [primary, 'get_live_cell']]);
} finally {
  globalThis.fetch = originalFetch;
  globalThis.setTimeout = originalSetTimeout;
  Date.now = originalNow;
}
