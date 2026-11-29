import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHandler} from './netlify/functions/playground-redeem.mjs';
import {createHandler as createReadiness} from './netlify/functions/playground-readiness.mjs';
import {verifyPreparedIdentity} from './netlify/functions/playground-readiness.mjs';
import {importInventory} from './netlify/inventory-import.mjs';
import {inventoryStore} from './netlify/playground-inventory.mjs';
const handler=createHandler(async()=>null);
test('inventory import retries are idempotent and conflicting writes are rejected',async()=>{
 const values=new Map();
 const store={setJSON:async(id,value,options)=>{assert.equal(options.onlyIfNew,true);if(values.has(id))return {modified:false};values.set(id,value);return {modified:true}},get:async(id,options)=>{assert.equal(options.consistency,'strong');return values.get(id)}};
 const identity={key:'0x'+'a'.repeat(64),pocket:'0x'+'b'.repeat(64)};
 await importInventory({fixture:identity},store);await importInventory({fixture:identity},store);
 await assert.rejects(importInventory({fixture:{...identity,pocket:'0x'+'c'.repeat(64)}},store));
 assert.deepEqual(values.get('fixture'),identity);
});
test('preview and unrelated deployments cannot open the inventory store',()=>{
 const oldId=process.env.QUOTACELL_PLAYGROUND_SITE_ID,oldOrigin=process.env.QUOTACELL_PLAYGROUND_ORIGIN;
 process.env.QUOTACELL_PLAYGROUND_SITE_ID='fixture-site';process.env.QUOTACELL_PLAYGROUND_ORIGIN='https://play.example';
 try{
  for(const context of [undefined,{deploy:{context:'deploy-preview',published:false},site:{id:'fixture-site',url:'https://play.example'}},{deploy:{context:'production',published:true},site:{id:'other',url:'https://play.example'}},{deploy:{context:'production',published:true},site:{id:'fixture-site',url:'https://other.example'}}])assert.throws(()=>inventoryStore(context));
  let options;
  const store=inventoryStore({deploy:{context:'production',published:true},site:{id:'fixture-site',url:'https://play.example'}},value=>{options=value;return 'store'});
  assert.equal(store,'store');assert.deepEqual(options,{name:'playground-identities',consistency:'strong'});
 }finally{if(oldId===undefined)delete process.env.QUOTACELL_PLAYGROUND_SITE_ID;else process.env.QUOTACELL_PLAYGROUND_SITE_ID=oldId;if(oldOrigin===undefined)delete process.env.QUOTACELL_PLAYGROUND_ORIGIN;else process.env.QUOTACELL_PLAYGROUND_ORIGIN=oldOrigin;}
});
test('readiness is authenticated and bound to application and resource',async()=>{
 process.env.QUOTACELL_PLAYGROUND_SECRET='x'.repeat(40);process.env.QUOTACELL_PLAYGROUND_APPLICATION_ID='fixture';
 const identity={key:'0x'+'a'.repeat(64),pocket:'0x'+'b'.repeat(64)};
 const readiness=createReadiness(async id=>id==='present'?identity:null,async value=>value.key===identity.key&&value.pocket===identity.pocket);
 const request=(auth,applicationId,resourceId)=>new Request('https://play.example/__playground/readiness',{method:'POST',headers:{authorization:`Bearer ${auth}`,'content-type':'application/json'},body:JSON.stringify({applicationId,resourceId})});
 for(const args of [['wrong','fixture','present'],['x'.repeat(40),'other','present'],['x'.repeat(40),'fixture','missing']])assert.equal((await readiness(request(...args))).status,404);
 const response=await readiness(request('x'.repeat(40),'fixture','present'));
 const responseBody=await response.json();
 assert.deepEqual(responseBody,{applicationId:'fixture',resourceId:'present',ready:true});
 assert.equal(JSON.stringify(responseBody).includes(identity.key),false);
 const unavailable=createReadiness(async()=>identity,async()=>false);
 assert.equal((await unavailable(request('x'.repeat(40),'fixture','present'))).status,404,'a stored credential without usable Pocket access is not ready');
 process.env.QUOTACELL_PLAYGROUND_IDENTITIES=JSON.stringify({present:{key:'different',pocket:'different'}});
 try{assert.equal((await readiness(request('x'.repeat(40),'fixture','present'))).status,404);}finally{delete process.env.QUOTACELL_PLAYGROUND_IDENTITIES;}
});
test('provider readiness checks that the prepared key can enter its live Pocket',async()=>{
 const identity={key:'0x'+'a'.repeat(64),pocket:'0x'+'b'.repeat(64)};let calls=0;
 const dependencies={createSigner:value=>{assert.equal(value,identity);return {publicKey:'0x02'+'c'.repeat(64)}},discover:async(pocket,rpc,actor,signal)=>{calls++;assert.equal(pocket,identity.pocket);assert.equal(rpc,undefined);assert.equal(actor,'0x02'+'c'.repeat(64));assert.ok(signal instanceof AbortSignal);return {pocket,role:'alice',closed:false}}};
 assert.equal(await verifyPreparedIdentity(identity,dependencies),true);
 assert.equal(calls,1);
 assert.equal(await verifyPreparedIdentity(identity,{...dependencies,discover:async()=>({pocket:identity.pocket,role:null,closed:false})}),false);
 assert.equal(await verifyPreparedIdentity(identity,{...dependencies,discover:async()=>({pocket:identity.pocket,role:'owner',closed:true})}),false);
 assert.equal(await verifyPreparedIdentity({...identity,key:'bad'},dependencies),false);
});
test('rejects untrusted origins and invalid tokens without contacting issuer', async()=>{
 process.env.QUOTACELL_PLAYGROUND_ORIGIN='https://play.example';process.env.QUOTACELL_PLAYGROUND_ISSUER='https://issuer.example';process.env.QUOTACELL_PLAYGROUND_SECRET='x'.repeat(40);process.env.QUOTACELL_PLAYGROUND_APPLICATION_ID='fixture';
 const old=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw Error('unexpected')};
 try {for(const [origin,token] of [['https://other.example','a'.repeat(43)],['https://play.example','bad']]) {const r=await handler(new Request('https://play.example/__playground/redeem',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({token})}));assert.equal(r.status,404)} assert.equal(calls,0)} finally {globalThis.fetch=old}
});
test('authorized redemption returns only the assigned scenario and original expiry',async()=>{
 process.env.QUOTACELL_PLAYGROUND_ORIGIN='https://play.example';process.env.QUOTACELL_PLAYGROUND_ISSUER='https://issuer.example';process.env.QUOTACELL_PLAYGROUND_SECRET='x'.repeat(40);process.env.QUOTACELL_PLAYGROUND_APPLICATION_ID='fixture';
 const expiry=new Date(Date.now()+60000).toISOString(); const key='0x'+'a'.repeat(64), pocket='0x'+'b'.repeat(64);
 process.env.QUOTACELL_PLAYGROUND_IDENTITIES=JSON.stringify({chosen:{key,pocket},other:{key:'secret'}});
 const old=globalThis.fetch;globalThis.fetch=async(url,options)=>{assert.equal(url,'https://issuer.example/api/playground/redeem');assert.equal(JSON.parse(options.body).applicationId,'fixture');return Response.json({resourceId:'chosen',expiresAt:expiry})};
 try {const r=await handler(new Request('https://play.example/__playground/redeem',{method:'POST',headers:{origin:'https://play.example','content-type':'application/json'},body:JSON.stringify({token:'a'.repeat(43)})}));assert.equal(r.status,200);assert.deepEqual(await r.json(),{privateKey:key,pocket,expiresAt:expiry});assert.equal(r.headers.get('cache-control'),'no-store')} finally {globalThis.fetch=old}
});
test('authorized redemption reads added inventory without replacing the existing identity map',async()=>{
 process.env.QUOTACELL_PLAYGROUND_ORIGIN='https://play.example';process.env.QUOTACELL_PLAYGROUND_ISSUER='https://issuer.example';process.env.QUOTACELL_PLAYGROUND_SECRET='x'.repeat(40);process.env.QUOTACELL_PLAYGROUND_APPLICATION_ID='fixture';
 const expiry=new Date(Date.now()+60000).toISOString(),key='0x'+'c'.repeat(64),pocket='0x'+'d'.repeat(64);
 process.env.QUOTACELL_PLAYGROUND_IDENTITIES=JSON.stringify({existing:{key:'0x'+'a'.repeat(64),pocket:'0x'+'b'.repeat(64)}});
 process.env.QUOTACELL_PLAYGROUND_IDENTITY_INVENTORY=JSON.stringify({newResource:{key,pocket}});
 const old=globalThis.fetch;globalThis.fetch=async()=>Response.json({resourceId:'newResource',expiresAt:expiry});
 try {const r=await handler(new Request('https://play.example/__playground/redeem',{method:'POST',headers:{origin:'https://play.example','content-type':'application/json'},body:JSON.stringify({token:'a'.repeat(43)})}));assert.equal(r.status,200);assert.deepEqual(await r.json(),{privateKey:key,pocket,expiresAt:expiry})} finally {globalThis.fetch=old}
});
test('overlapping receiver maps fail closed',async()=>{
 process.env.QUOTACELL_PLAYGROUND_ORIGIN='https://play.example';process.env.QUOTACELL_PLAYGROUND_ISSUER='https://issuer.example';process.env.QUOTACELL_PLAYGROUND_SECRET='x'.repeat(40);process.env.QUOTACELL_PLAYGROUND_APPLICATION_ID='fixture';
 process.env.QUOTACELL_PLAYGROUND_IDENTITIES=JSON.stringify({same:{key:'0x'+'a'.repeat(64),pocket:'0x'+'b'.repeat(64)}});process.env.QUOTACELL_PLAYGROUND_IDENTITY_INVENTORY=JSON.stringify({same:{key:'0x'+'c'.repeat(64),pocket:'0x'+'d'.repeat(64)}});
 const old=globalThis.fetch;globalThis.fetch=async()=>Response.json({resourceId:'same',expiresAt:new Date(Date.now()+60000).toISOString()});
 try {const r=await handler(new Request('https://play.example/__playground/redeem',{method:'POST',headers:{origin:'https://play.example','content-type':'application/json'},body:JSON.stringify({token:'a'.repeat(43)})}));assert.equal(r.status,404)} finally {globalThis.fetch=old}
});
