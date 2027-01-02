import assert from 'node:assert/strict';
import {test} from 'node:test';
import {WitnessArgs,hexFrom} from '@ckb-ccc/core';
import {classify} from './pocketHistory.ts';

const owner='02'+'11'.repeat(32);
const active='0x51434e34040000'+'00'.repeat(118)+owner+'00'.repeat(308);
const terminal='0x5143543404000100'+'22'.repeat(20);
const close={outputs:[{},{}],outputs_data:[terminal,'0x'],witnesses:['0x',hexFrom(WitnessArgs.from({inputType:'0x5143413104ff0000'}).toBytes())]};

test('closing a Pocket that holds no funds is listed as a close',()=>{
 const item=classify(close,active,0,0,0n,0n);
 assert.deepEqual([item.operation,item.actorRole,item.actor,item.amount],['close','owner','0x'+owner,'0']);
});
test('a close is not claimed when the action or final state does not match',()=>{
 assert.equal(classify({...close,outputs_data:[active,'0x']},active,0,0,0n,0n).operation,'unknown');
 const sweep=hexFrom(WitnessArgs.from({inputType:'0x5143413105ff0000'}).toBytes());
 assert.equal(classify({...close,witnesses:['0x',sweep]},active,0,0,0n,0n).operation,'unknown');
 assert.equal(classify(close,active,0,0,0n,5n).operation,'unknown');
});
