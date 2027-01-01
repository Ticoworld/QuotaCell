import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const load = async file => JSON.parse((await readFile(new URL(file, import.meta.url), 'utf8')).replace(/^\uFEFF/, ''));
const trial = await load('pudge-public-trial.json');
const prior = await load('pudge-public-independent-verification.json');
const deployment = await load('pudge-beta-restored-deployment.json');
const stages = Object.entries(trial.transactions);
assert.equal(stages.length, 11);
assert.deepEqual(stages.map(([stage, row]) => ({ stage, hash: row.hash, block: row.block })), prior.verified);

const endpoints = ['https://testnet.ckb.dev/', 'https://testnet.ckbapp.dev/'];
const asPoint = ({txHash, index}) => ({tx_hash: txHash, index: `0x${index.toString(16)}`});
const deployedCode = [
  ['K dep group', '0xf66ca3517241864672b7f47d093aec4d6d4d07824068993eacd728eb9078e236'],
  ['A', '0x3b521cc4b552f109d092d8cc468a8048acb53c5952dbe769d2b2f9cf6e47f7f1'],
  ['F', '0x5123908965c711b0ffd8aec642f1ede329649bda1ebdca6bd24124d3796f768a'],
  ['Q', deployment.verification.qDataHash],
];
const memberCode = [
  ['K data', '0x9799bee251b975b82c45a02154ce28cec89c5853ecc14d12b7b8cccfc19e0af4'],
  ['K executable', '0x709f3fda12f561cfacf92273c57a98fede188a3f1a59b1f888d113f9cce08649'],
];

async function rpc(endpoint, method, params = []) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = await response.json();
      if (body.error) throw new Error(JSON.stringify(body.error));
      return body.result;
    } catch (error) {
      if (attempt === 2) throw new Error(`${endpoint} ${method}: ${error.message}`, {cause: error});
      await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
}

async function verifyEndpoint(endpoint) {
  const genesis = await rpc(endpoint, 'get_block_hash', ['0x0']);
  assert.equal(genesis, trial.genesis);
  assert.equal(genesis, deployment.genesis);
  const transactions = [];
  for (let offset = 0; offset < stages.length; offset += 3) {
    transactions.push(...await Promise.all(stages.slice(offset, offset + 3).map(async ([stage, saved]) => {
      const {tx_status: status, transaction: tx} = await rpc(endpoint, 'get_transaction', [saved.hash]);
      assert.equal(status.status, 'committed', stage);
      assert.equal(tx.hash, saved.hash, stage);
      assert.equal(Number(BigInt(status.block_number)), saved.block, stage);
      assert.equal(status.block_hash, saved.blockHash, stage);
      assert.equal(await rpc(endpoint, 'get_block_hash', [status.block_number]), status.block_hash, stage);
      assert.deepEqual(tx.inputs.map(input => input.previous_output), saved.inputs, stage);
      assert.deepEqual(tx.outputs.map(output => Number(BigInt(output.capacity))), saved.outputShannons, stage);
      if (stage === 'close') {
        assert(tx.outputs_data[0].startsWith('0x51435434'));
        assert.equal(BigInt(tx.outputs[0].capacity), 13400000000n);
        assert.equal(BigInt(tx.outputs[1].capacity), 37600000000n);
      }
      return {stage, hash: tx.hash, block: saved.block, blockHash: status.block_hash, status: status.status};
    })));
  }

  async function verifyDependency(name, outpoint, dataHash) {
    const result = await rpc(endpoint, 'get_live_cell', [outpoint, true]);
    assert.equal(result.status, 'live', name);
    assert.equal(result.cell.data.hash, dataHash, name);
    const bytes = Buffer.from(result.cell.data.content.slice(2), 'hex');
    if (name === 'Q') {
      assert.equal(bytes.length, 23600);
      assert.equal(createHash('sha256').update(bytes).digest('hex'), deployment.verification.qSha256);
      assert.equal(await rpc(endpoint, 'get_block_hash', [deployment.verification.blockNumber]), deployment.verification.blockHash);
    }
    return {name, outpoint, dataHash, status: result.status, bytes};
  }

  const dependencies = await Promise.all(deployedCode.map(([name, hash], i) =>
    verifyDependency(name, asPoint(deployment.allDeps[i].outPoint), hash)));
  const group = dependencies[0].bytes;
  assert.equal(group.length, 76);
  assert.equal(group.readUInt32LE(0), 2);
  dependencies.push(...await Promise.all(memberCode.map(([name, hash], i) => {
    const offset = 4 + i * 36;
    return verifyDependency(name, {tx_hash: `0x${group.subarray(offset, offset + 32).toString('hex')}`,
      index: `0x${group.readUInt32LE(offset + 32).toString(16)}`}, hash);
  })));
  const tip = await rpc(endpoint, 'get_tip_header');
  assert.equal(await rpc(endpoint, 'get_block_hash', [tip.number]), tip.hash);
  return {endpoint, genesis, tipHeight: Number(BigInt(tip.number)), tipHash: tip.hash, transactions,
    dependencies: dependencies.map(({ bytes, ...dep }) => dep)};
}

const results = await Promise.all(endpoints.map(verifyEndpoint));
assert.deepEqual(results[0].transactions, results[1].transactions);
assert.deepEqual(results[0].dependencies, results[1].dependencies);
console.log(JSON.stringify({verifiedAtUtc: new Date().toISOString(), results}, null, 2));
