import * as c from '@ckb-ccc/core';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {buildAcceptanceTransaction,ownerLock,K_DEP,Q_HASH} from './wo15e_acceptance_builder.mjs';
const records=JSON.parse(await fs.readFile(new URL('../../evidence/working-pocket-local/transactions.json',import.meta.url),'utf8'));
const publicKey=records.records[0].actor,lock=ownerLock(publicKey),point={tx_hash:'0x'+'23'.repeat(32),index:'0x0'},rate=33222n;
const cell=capacity=>({outPoint:point,cell:{output:{capacity:'0x'+capacity.toString(16),lock:{code_hash:lock.codeHash,hash_type:lock.hashType,args:lock.args},type:null},data:{content:'0x'}}});
const run=buildAcceptanceTransaction({operation:'sign-only',publicKey,cells:[cell(100n*100000000n)],feeRate:rate});
assert.equal(run.tx.inputs.length,1);assert.equal(run.tx.outputs.length,1);assert(run.tx.outputs[0].lock.eq(lock));assert.equal(run.tx.outputsData[0],'0x');assert.equal(run.input-run.change,run.fee);assert.equal(run.fee,rate*2n);assert.equal(run.tx.cellDeps[0].outPoint.txHash,K_DEP.outPoint.txHash);assert.equal(c.Transaction.fromBytes(run.tx.toBytes()).hash(),run.tx.hash());
assert.throws(()=>buildAcceptanceTransaction({operation:'sign-only',publicKey,cells:[cell(61n*100000000n)],feeRate:rate}),/at least 61/);
assert.throws(()=>buildAcceptanceTransaction({operation:'sign-only',publicKey,cells:[{...cell(100n*100000000n),cell:{...cell(100n*100000000n).cell,data:{content:'0x01'}}}],feeRate:rate}),/at least 61/);
assert.throws(()=>buildAcceptanceTransaction({operation:'sign-only',publicKey:'0x02'+'00'.repeat(32),cells:[],feeRate:rate}));
assert.throws(()=>buildAcceptanceTransaction({operation:'sign-only',publicKey,cells:[cell(100n*100000000n)],feeRate:0}),/fee estimate/);
const code=await fs.readFile(new URL('../../policy/build/allowance-native-v2',import.meta.url));
const deployment=buildAcceptanceTransaction({operation:'deployment',publicKey,cells:[cell(24000n*100000000n)],feeRate:rate,code});
const custody={codeHash:lock.codeHash,hashType:lock.hashType,args:'0x'+'f0'.repeat(20)};
const dedicated=buildAcceptanceTransaction({operation:'deployment',publicKey,cells:[cell(24000n*100000000n)],feeRate:rate,code,custodyLock:custody});
assert(dedicated.tx.outputs[0].lock.eq(custody));
assert(dedicated.tx.outputs[1].lock.eq(lock));
assert.throws(()=>buildAcceptanceTransaction({operation:'deployment',publicKey,cells:[cell(24000n*100000000n)],feeRate:rate,code,custodyLock:lock}),/must differ/);
// Both the current and every earlier code cell must stay off limits, even if an index lists one as plain money.
const published=JSON.parse(await fs.readFile(new URL('../../evidence/wo15/pudge-deployment.json',import.meta.url)));
const codeCells=[published.deployed.Q,{txHash:'0xd6654da12e92d44a37b9c48a7b27db325fa3e68cc50f3e17ce74a791523c00d0',index:0}];
assert.notEqual(codeCells[0].txHash,codeCells[1].txHash);
for(const {txHash,index} of codeCells){
const reserved={tx_hash:txHash,index:'0x'+index.toString(16)};
assert.throws(()=>buildAcceptanceTransaction({operation:'deployment',publicKey,cells:[{...cell(24000n*100000000n),outPoint:reserved}],feeRate:rate,code,custodyLock:custody}),/23,722/);
}
assert.equal(deployment.tx.outputs.length,2);assert.equal(deployment.tx.outputs[0].capacity,23661n*100000000n);assert.equal(c.hashCkb(c.bytesFrom(deployment.tx.outputsData[0])),Q_HASH);assert(deployment.tx.outputs[0].lock.eq(lock));assert(deployment.tx.outputs[1].lock.eq(lock));assert.equal(deployment.input-deployment.change-deployment.codeCapacity,deployment.fee);assert.equal(deployment.fee,rate*26n);
assert.throws(()=>buildAcceptanceTransaction({operation:'deployment',publicKey,cells:[cell(23722n*100000000n)],feeRate:rate,code}),/23,722/);
const wrong=Buffer.from(code);wrong[0]^=1;assert.throws(()=>buildAcceptanceTransaction({operation:'deployment',publicKey,cells:[cell(24000n*100000000n)],feeRate:rate,code:wrong}),/hash mismatch/);
assert.throws(()=>buildAcceptanceTransaction({operation:'sign-only',publicKey,cells:[],feeRate:rate,code}),/must not include/);
console.log('PASS sign-only and Q deployment review construction, identities, fees and capacity boundaries; no wallet signatures or network sends');
