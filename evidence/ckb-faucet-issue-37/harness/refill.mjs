import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const quota = new URL('../QuotaCell/', import.meta.url);
const c = await import(new URL('examples/local-chain/node_modules/@ckb-ccc/core/dist/index.mjs', quota));
const { buildGenesis } = await import(new URL('examples/local-chain/pocket_genesis.mjs', quota));
const deployment = JSON.parse(await fs.readFile(new URL('evidence/wo15/pudge-deployment.json', quota)));
const manifest = JSON.parse(await fs.readFile(new URL('test-support/manifest.json', quota)));
const [operation, directory, url, indexer = url] = process.argv.slice(2);
assert(directory && operation);
const root = path.resolve(directory);
const json = (value) => JSON.stringify(value, (_, v) => typeof v === 'bigint' ? v.toString() : v, 2) + '\n';
const read = async (name) => JSON.parse(await fs.readFile(path.join(root, name), 'utf8'));
const write = async (name, value) => {
  const file = await fs.open(path.join(root, name), 'wx', 0o600);
  try { await file.writeFile(json(value)); await file.sync(); }
  finally { await file.close(); }
};
const hex = (bytes) => '0x' + Buffer.from(bytes).toString('hex');
const bytes = (value) => Buffer.from(value.slice(2), 'hex');
const num = (number) => '0x' + BigInt(number).toString(16);
const CKB = 100000000n;
const amount = 10062n * CKB;
const fundAmount = 20500n * CKB;
const policyCapacity = 600n * CKB;
const delegateCapacity = 200n * CKB;
const baselineCapacity = 20400n * CKB;
const plainMinimum = 61n * CKB;
const K = '0x9bd7e06f3ecf4be0f2fcd2188b23f1b9fcc88e5d4b65a8637b17723bbda3cce8';
const roles = ['owner', 'delegate', 'second', 'hot', 'other', 'source', 'baseline'];
const Ksig = c.KnownScript.Secp256k1Blake160;
const scriptJSON = (s) => ({ code_hash: s.codeHash, hash_type: s.hashType, args: s.args });
const script = (s) => c.Script.from({ codeHash: s.code_hash, hashType: s.hash_type, args: s.args });
const point = (txHash, index) => ({ txHash, index });
const isReservedDeploymentInput = input => !local && deployment.allDeps.some(({outPoint}) =>
  outPoint.txHash.toLowerCase() === input.txHash.toLowerCase() && BigInt(outPoint.index) === BigInt(input.index));
const outpoint = (p) => ({ tx_hash: p.txHash, index: num(p.index) });
const depJSON = (d) => ({ out_point: outpoint(d.outPoint), dep_type: d.depType === 'depGroup' ? 'dep_group' : 'code' });
const raw = (tx) => ({
  version: num(tx.version), cell_deps: tx.cellDeps.map(depJSON), header_deps: tx.headerDeps,
  inputs: tx.inputs.map(i => ({ previous_output: outpoint(i.previousOutput), since: num(i.since) })),
  outputs: tx.outputs.map(o => ({ capacity: num(o.capacity), lock: scriptJSON(o.lock), type: o.type ? scriptJSON(o.type) : null })),
  outputs_data: tx.outputsData, witnesses: tx.witnesses,
});

if (operation === 'wallets') {
  // Run on a Unix filesystem. The parent and JSON files are private from creation.
  assert.notEqual(process.platform, 'win32', 'Use WSL/Linux with a Linux-native directory');
  assert(!root.startsWith('/mnt/'), 'Use the Linux home filesystem for temporary wallets');
  await fs.mkdir(root, { mode: 0o700 });
  const actors = {};
  for (const role of roles) {
    const key = hex(randomBytes(32));
    const client = new c.ClientPublicTestnet({ url: 'http://127.0.0.1:1', fallbacks: [] });
    const publicKey = new c.SignerCkbPrivateKey(client, key).publicKey;
    const lock = c.Script.from({ codeHash: K, hashType: 'type', args: c.hashCkb(bytes(publicKey)).slice(0, 42) });
    const address = (await c.Address.fromScript(lock, client)).toString();
    actors[role] = { address, lock, publicKey };
    await write(`${role}.json`, { private_key: key, address });
  }
  await write('actors.json', actors);
  console.log(json({ owner: actors.owner.address }));
  process.exit(0);
}

const actors = await read('actors.json');
const local = process.env.REFILL_LOCAL === '1';
const loopback = /^http:\/\/127\.0\.0\.1:\d+\/?$/;
const guardedLoopback = /^http:\/\/127\.0\.0\.1:\d+\/(?:pocket|indexer)$/;
for (const endpoint of new Set([url, indexer])) {
  assert(endpoint && (local ? loopback.test(endpoint) : new URL(endpoint).protocol === 'https:' || guardedLoopback.test(endpoint) || loopback.test(endpoint)));
}
async function rpc(method, params = [], endpoint = url) {
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(20000),
  });
  assert(response.ok, `${method}: HTTP ${response.status}`);
  const body = await response.json();
  if (body.error) throw Object.assign(new Error(`${method}: ${body.error.message}`), { rpc: body.error });
  return body.result;
}
const genesis = await rpc('get_block_hash', ['0x0']);
const chain = (await rpc('get_blockchain_info')).chain;
if (local) {
  assert.equal(chain, 'ckb_dev');
  assert.notEqual(genesis, deployment.genesis);
} else {
  assert.equal(chain, 'ckb_testnet');
  assert.equal(genesis, deployment.genesis);
  if (indexer !== url) assert.equal(await rpc('get_block_hash', ['0x0'], indexer), genesis);
}
const kdep = local ? (await read('local-config.json')).kdep : deployment.kdep;
const client = new c.ClientPublicTestnet({ url, fallbacks: [], scripts: {
  [Ksig]: { codeHash: K, hashType: 'type', cellDeps: [{ cellDep: kdep }] },
  [c.KnownScript.AnyoneCanPay]: await new c.ClientPublicTestnet({ url, fallbacks: [] }).getKnownScript(c.KnownScript.AnyoneCanPay),
} });

async function live(p) {
  const result = await rpc('get_live_cell', [outpoint(p), true]);
  assert.equal(result.status, 'live', JSON.stringify(outpoint(p)));
  return { ...result, outPoint: p };
}
async function confirmed(hash) {
  const receipt = await rpc('get_transaction', [hash]);
  assert.equal(receipt?.tx_status?.status, 'committed', `Recheck ${hash} by original hash`);
  assert.equal(receipt.transaction.hash, hash);
  const block = await rpc('get_header', [receipt.tx_status.block_hash]);
  assert.equal(await rpc('get_block_hash', [block.number]), block.hash);
  return { chain, genesis, hash, block: block.number, blockHash: block.hash, transaction: receipt.transaction };
}
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
async function mineTo(hash) {
  for (let i = 0; i < 22; i++) {
    if ((await rpc('get_transaction', [hash]))?.tx_status?.status === 'committed') return;
    await wait(200);
    await rpc('generate_block');
  }
  throw Error(`No local inclusion for ${hash}`);
}
const fee = BigInt(process.env.REFILL_FEE_SHANNONS ?? (local && operation !== 'funding-dry-run' ? 200000 : 500000));
assert(fee > 0n && fee <= 1000000n);
// Prepare, genesis, fund and revoke debit the owner before close releases capacity.
const ownerBudget = delegateCapacity + baselineCapacity + policyCapacity + fundAmount + plainMinimum + 4n * fee;
const output = (cell) => ({ capacity: BigInt(cell.output.capacity), lock: script(cell.output.lock), type: cell.output.type ? script(cell.output.type) : undefined });
const plain = (capacity, lock) => ({ capacity, lock });
const actorOutput = (capacity, role) => plain(capacity, actors[role].lock);
const cap = (liveCell) => BigInt(liveCell.cell.output.capacity);
function build(inputs, outputs, deps, position, action, data = outputs.map(() => '0x')) {
  const tx = c.Transaction.from({ inputs: inputs.map(previousOutput => ({ previousOutput, since: 0 })), outputs, outputsData: data,
    cellDeps: deps, witnesses: inputs.map(() => '0x') });
  tx.setWitnessArgs(position, { lock: '0x' + '00'.repeat(65), ...(action ? { inputType: action } : {}) });
  return tx;
}
async function signed(tx, role) {
  const signer = new c.SignerCkbPrivateKey(client, (await read(`${role}.json`)).private_key);
  assert.equal(signer.publicKey, actors[role].publicKey);
  const before = tx.hash();
  const result = await signer.signOnlyTransaction(tx);
  assert.equal(result.hash(), before);
  return { hash: before, transaction: raw(result), serializedBytes: result.toBytes().length };
}
async function send(label, tx, role) {
  assert(local || process.env.REFILL_SEND === '1', 'Set REFILL_SEND=1 for this authorized disposable-wallet send');
  assert(!tx.inputs.some(input => isReservedDeploymentInput(input.previousOutput)), 'Transaction input is a reserved deployment dependency');
  if (!local) await depsFor();
  const record = await signed(tx, role);
  // Persist original bytes before any RPC sees a signature. File is create-only.
  await write(`${label}.intent.json`, { chain, genesis, ...record });
  console.log(`${label} ${record.hash}`);
  await rpc('dry_run_transaction', [record.transaction]);
  assert.equal(await rpc('send_transaction', [record.transaction, 'passthrough']), record.hash);
  if (local) {
    await mineTo(record.hash);
    await write(`${label}.committed.json`, await confirmed(record.hash));
  }
}
async function prior(label) {
  const record = await read(`${label}.intent.json`);
  assert.equal(record.genesis, genesis);
  const result = await confirmed(record.hash);
  assert.deepEqual(result.transaction.outputs, record.transaction.outputs);
  return record.hash;
}
async function verifyDeps(deps) {
  const group = bytes((await live(deps[0].outPoint)).cell.data.content);
  assert.equal(group.length, 76);
  assert.equal(group.readUInt32LE(0), 2);
  const hashes = ['0x9799bee251b975b82c45a02154ce28cec89c5853ecc14d12b7b8cccfc19e0af4', '0x709f3fda12f561cfacf92273c57a98fede188a3f1a59b1f888d113f9cce08649'];
  for (const [i, expected] of hashes.entries()) {
    const item = await live(point(hex(group.subarray(4 + i * 36, 36 + i * 36)), group.readUInt32LE(36 + i * 36)));
    assert.equal(c.hashCkb(bytes(item.cell.data.content)), expected);
    if (i === 1) assert.equal(script(item.cell.output.type).hash(), K);
  }
  const expected = [manifest.binaries['always-success'].ckb_blake2b256, manifest.binaries.proxy.ckb_blake2b256, deployment.verification.qDataHash];
  assert(deps.length === 3 || deps.length === 4);
  for (const [i, hash] of expected.slice(0, deps.length - 1).entries()) {
    assert.equal(c.hashCkb(bytes((await live(deps[i + 1].outPoint)).cell.data.content)), hash);
  }
}
const codePaths = ['test-support/binaries/always-success', 'test-support/binaries/proxy', 'policy/build/allowance-native-v2'];
const depsFor = async () => {
  const deployed = local ? await prior('deploy') : undefined;
  const deps = local ? [kdep, ...[0, 1, 2].map(i => ({ outPoint: point(deployed, i), depType: 'code' }))] : [...deployment.allDeps];
  if (local && await read('replace-policy.intent.json').catch(error => {
    if (error.code !== 'ENOENT') throw error;
  })) {
    deps[3] = {outPoint: point(await prior('replace-policy'), 0), depType: 'code'};
  }
  await verifyDeps(deps);
  return deps;
};

async function publicPolicyPlan() {
  await verifyDeps(deployment.allDeps.slice(0, 3));
  const policy = deployment.allDeps[3].outPoint;
  const state = await rpc('get_live_cell', [outpoint(policy), true]);
  const hash = deployment.verification.qDataHash;
  if (state.status === 'live') {
    assert.equal(c.hashCkb(bytes(state.cell.data.content)), hash);
    return {policy, status: 'live', replacementCapacity: 0n};
  }
  const historical = await confirmed(policy.txHash);
  const deployed = historical.transaction.outputs_data[policy.index];
  const replacement = await fs.readFile(new URL(codePaths[2], quota));
  assert.equal(c.hashCkb(replacement), hash);
  assert.equal(hex(replacement), deployed, 'Replacement must match the committed policy byte for byte');
  const replacementCapacity = BigInt(replacement.length) * CKB + plainMinimum;
  return {policy, status: state.status, dataHash: hash, replacementBytes: replacement.length, replacementCapacity};
}

async function ownerInventory() {
  const tip = await rpc('get_indexer_tip', [], indexer);
  assert.equal(await rpc('get_block_hash', [tip.block_number]), tip.block_hash, 'Indexer is on a different chain');
  const search = { script: scriptJSON(actors.owner.lock), script_type: 'lock', script_search_mode: 'exact', with_data: true };
  const funding = [];
  let cursor;
  for (;;) {
    const params = cursor ? [search, 'asc', '0x64', cursor] : [search, 'asc', '0x64'];
    const page = await rpc('get_cells', params, indexer);
    for (const item of page.objects) {
      if (item.output.type === null && item.output_data === '0x' &&
          !isReservedDeploymentInput(point(item.out_point.tx_hash, item.out_point.index))) {
        funding.push({ outpoint: item.out_point, capacityShannons: BigInt(item.output.capacity),
          depth: BigInt(tip.block_number) - BigInt(item.block_number) });
      }
    }
    if (page.objects.length < 100) break;
    assert(page.last_cursor && page.last_cursor !== cursor, 'Indexer cursor did not advance');
    cursor = page.last_cursor;
  }
  return { tip, funding };
}

if (operation === 'preflight') {
  const policy = local ? { status: 'live', replacementCapacity: 0n } : await publicPolicyPlan();
  if (local) await depsFor();
  const { tip, funding } = await ownerInventory();
  let usable = 0n;
  for (const item of funding.filter(item => item.depth >= 4n)) {
    const cell = await live(point(item.outpoint.tx_hash, Number(item.outpoint.index)));
    assert(script(cell.cell.output.lock).eq(actors.owner.lock) && !cell.cell.output.type && cell.cell.data.content === '0x');
    assert.equal(cap(cell), item.capacityShannons);
    usable += cap(cell);
  }
  const betaDependencyReady = policy.status === 'live';
  const conditionalTrialShortfall = usable < ownerBudget ? ownerBudget - usable : 0n;
  console.log(json({ chain, genesis, owner: actors.owner.address, indexer: tip,
    policy, funding, betaDependencyReady,
    fundingPlan: { ownerBudget, usable, shortfall: betaDependencyReady ? conditionalTrialShortfall : null,
      conditionalTrialShortfall,
      delegateCapacity, baselineCapacity, policyCapacity, fundAmount, ownerReserve: plainMinimum,
      ownerFeesBeforeClose: 4n * fee, feePerQuotaCellTransaction: fee },
    feeRate: await rpc('get_fee_rate_statistics', ['0x65']) }));
} else if (operation === 'status') {
  for (const file of (await fs.readdir(root)).filter(name => name.endsWith('.intent.json'))) {
    const { hash, genesis: recorded } = await read(file);
    assert.equal(recorded, genesis);
    const receipt = await rpc('get_transaction', [hash]);
    const status = receipt?.tx_status?.status ?? 'unknown';
    const result = status === 'committed' ? await confirmed(hash) : { chain, genesis, hash, status };
    console.log(json({ file, ...result, transaction: undefined }));
  }
} else if (['deploy', 'prepare', 'funding-dry-run'].includes(operation)) {
  if (operation === 'deploy') assert(local, 'Pudge deployment is pinned and reused');
  const fundingDryRun = operation === 'funding-dry-run';
  assert(!fundingDryRun || local, 'Funding dry-run requires an isolated CKB node');
  let policy = local ? {replacementCapacity: 0n} : await publicPolicyPlan();
  assert(local || policy.status === 'live', 'Public trial blocked until the shared beta policy dependency is restored');
  if (fundingDryRun) {
    const replacement = await fs.readFile(new URL(codePaths[2], quota));
    assert.equal(c.hashCkb(replacement), deployment.verification.qDataHash);
    policy = {replacement, replacementCapacity: BigInt(replacement.length) * CKB + plainMinimum};
  }
  let inputs = [];
  if (operation === 'prepare' && local) {
    inputs = [await live(point(await prior('deploy'), 3))];
  } else {
    const { tip, funding } = await ownerInventory();
    const approved = local ? null : new Set((process.env.REFILL_FUNDING_OUTPOINTS ?? '').split(',')
      .filter(Boolean).map(value => value.toLowerCase()));
    if (approved) assert(approved.size && [...approved].every(value => /^0x[0-9a-f]{64}:0x[0-9a-f]+$/.test(value)),
      'Explicit plain funding outpoints must be provided');
    let total = 0n;
    const need = operation === 'deploy' ? 105000n * CKB : ownerBudget + policy.replacementCapacity;
    for (const item of funding) {
      if (approved && !approved.has(`${item.outpoint.tx_hash.toLowerCase()}:${item.outpoint.index.toLowerCase()}`)) continue;
      if (operation === 'deploy' && item.capacityShannons < need) continue;
      if (!local && item.depth < 4n) continue;
      const input = await live(point(item.outpoint.tx_hash, Number(item.outpoint.index)));
      assert(script(input.cell.output.lock).eq(actors.owner.lock) && !input.cell.output.type && input.cell.data.content === '0x');
      assert.equal(cap(input), item.capacityShannons);
      if (!local) {
        const receipt = await confirmed(input.outPoint.txHash);
        assert(BigInt(tip.block_number) - BigInt(receipt.block) >= 4n, 'Owner funding must reach four blocks of indexer depth');
      }
      inputs.push(input);
      total += cap(input);
      if (total >= need) break;
    }
    assert(total >= need, `Need ${need - total} more shannons in confirmed owner cells`);
  }
  const code = operation === 'deploy' ? await Promise.all(codePaths.map(file => fs.readFile(new URL(file, quota)))) : [];
  const outputs = operation === 'deploy' ? code.map(data => actorOutput(BigInt(data.length + 61) * CKB, 'owner')) : [actorOutput(delegateCapacity, 'delegate'), actorOutput(baselineCapacity, 'source')];
  const change = inputs.reduce((sum, input) => sum + cap(input), 0n) - outputs.reduce((sum, row) => sum + row.capacity, fee) - policy.replacementCapacity;
  assert(change >= plainMinimum);
  outputs.push(actorOutput(change, 'owner'));
  const data = [...code.map(hex), ...outputs.slice(code.length).map(() => '0x')];
  if (policy.replacement) {
    outputs.push(actorOutput(policy.replacementCapacity, 'owner'));
    data.push(hex(policy.replacement));
  }
  const tx = build(inputs.map(input => input.outPoint), outputs, [kdep], 0, undefined, data);
  if (fundingDryRun) {
    const inputCapacities = inputs.map(cap).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
    assert.deepEqual(inputCapacities, [10000n * CKB, ownerBudget + policy.replacementCapacity - 10000n * CKB]);
    assert.equal(change - policyCapacity - fundAmount - 3n * fee, plainMinimum);
    const record = await signed(tx, 'owner');
    const validation = await rpc('dry_run_transaction', [record.transaction]);
    assert.equal((await rpc('get_transaction', [record.hash]))?.tx_status?.status ?? 'unknown', 'unknown');
    console.log(json({hash: record.hash, inputCapacities, outputCapacities: outputs.map(item => item.capacity),
      fee, serializedBytes: record.serializedBytes, validation, broadcast: false}));
  } else {
    await send(operation, tx, 'owner');
  }
} else if (operation === 'replace-policy') {
  assert(local, 'Policy replacement fixture requires an isolated CKB node');
  const deps = await depsFor();
  const previous = await live(deps[3].outPoint);
  const owner = await live(point(await prior('fund'), 1));
  const code = previous.cell.data.content;
  assert.equal(c.hashCkb(code), deployment.verification.qDataHash);
  await send(operation, build([previous.outPoint, owner.outPoint],
    [actorOutput(cap(previous), 'owner'), actorOutput(cap(owner) - fee, 'owner')], [kdep], 0, undefined, [code, '0x']), 'owner');
} else if (operation === 'genesis') {
  const input = await live(point(await prior('prepare'), 2));
  const { transaction } = buildGenesis({ ownerPublicKey: actors.owner.publicKey, sharedLimit: 2n * amount, policyCapacity,
    delegates: ['delegate', 'second'].map((role, i) => ({ publicKey: actors[role].publicKey, recipient: actors[i === 0 ? 'hot' : 'other'].lock, limit: 2n * amount, perPayment: amount })),
    ownerInput: input, deps: await depsFor(), fee });
  await send(operation, transaction, 'owner');
} else if (operation === 'fund') {
  const policy = await live(point(await prior('genesis'), 0));
  const owner = await live(point(policy.outPoint.txHash, 1));
  const lock = c.Script.from({ codeHash: manifest.binaries.proxy.ckb_blake2b256, hashType: 'data1', args: script(policy.cell.output.type).hash() });
  await send(operation, build([owner.outPoint], [plain(fundAmount, lock), actorOutput(cap(owner) - fundAmount - fee, 'owner')], [kdep], 0), 'owner');
} else if (['negatives', 'refill', 'refill2', 'revoke', 'close'].includes(operation)) {
  const creation = await prior('genesis');
  const funding = await prior('fund');
  const follow = ['refill2', 'revoke', 'close'].includes(operation);
  const latest = follow ? await prior(operation === 'refill2' ? 'refill' : 'refill2') : undefined;
  const policy = await live(point(operation === 'close' ? await prior('revoke') : latest ?? creation, 0));
  const fund = await live(latest ? point(latest, 1) : point(funding, 0));
  const policyOutput = output(policy.cell);
  const deps = await depsFor();
  const state = bytes(policy.cell.data.content);
  const fundLock = script(fund.cell.output.lock);
  if (['revoke', 'close'].includes(operation)) {
    const replacementOwner = local && deps[3].outPoint.index === 0 ? deps[3].outPoint.txHash : funding;
    const owner = await live(operation === 'close' ? point(policy.outPoint.txHash, 1) : point(replacementOwner, 1));
    const inputs = [policy.outPoint, owner.outPoint];
    let outputs, action, data;
    if (operation === 'revoke') {
      state[7] &= ~1;
      outputs = [policyOutput, actorOutput(cap(owner) - fee, 'owner')];
      action = '0x5143413103ff000001';
      data = [hex(state), '0x'];
    } else {
      inputs.push(fund.outPoint);
      outputs = [{ ...policyOutput, capacity: 134n * CKB }, actorOutput(cap(fund), 'owner'), actorOutput(cap(owner) + cap(policy) - 134n * CKB - fee, 'owner')];
      action = '0x5143413104ff0000';
      data = ['0x5143543404000100' + actors.owner.lock.args.slice(2), '0x', '0x'];
    }
    await send(operation, build(inputs, outputs, deps, 1, action, data), 'owner');
  } else {
    const delegate = await live(latest ? point(latest, 3) : point(await prior('prepare'), 0));
    const candidate = (value, recipient) => {
      const next = Buffer.from(state);
      for (const offset of [24, 280]) next.writeBigUInt64LE(next.readBigUInt64LE(offset) + value, offset);
      return build([policy.outPoint, delegate.outPoint, fund.outPoint], [policyOutput, plain(cap(fund) - value, fundLock), actorOutput(value, recipient), actorOutput(cap(delegate) - fee, 'delegate')], deps, 1, '0x5143413101000000', [hex(next), '0x', '0x', '0x']);
    };
    if (operation !== 'negatives') await send(operation, candidate(amount, 'hot'), 'delegate');
    else {
      await rpc('dry_run_transaction', [(await signed(candidate(amount, 'hot'), 'delegate')).transaction]);
      for (const [label, tx, exit] of [['over-limit', candidate(amount + CKB, 'hot'), 18], ['recipient', candidate(amount, 'other'), 28]]) {
        const record = await signed(tx, 'delegate');
        const method = local ? 'send_transaction' : 'dry_run_transaction';
        const params = local ? [record.transaction, 'passthrough'] : [record.transaction];
        let rejection;
        try { await rpc(method, params); } catch (error) { rejection = error.rpc; }
        assert(rejection, `${label}: no script rejection received`);
        assert.match(rejection.message, new RegExp(`error code ${exit}\\b`));
        if (local) assert.equal(rejection.code, -302);
        await write(`${label}.rejection.json`, { chain, genesis, label, method, hash: record.hash, rejection });
        for (const input of record.transaction.inputs) await live(point(input.previous_output.tx_hash, Number(input.previous_output.index)));
        console.log(json({ label, hash: record.hash, rejection }));
      }
    }
  }
} else {
  throw Error(`Unknown operation ${operation}`);
}
