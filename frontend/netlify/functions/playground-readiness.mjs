import {timingSafeEqual} from 'node:crypto';
import {readIdentity,legacyMatches} from '../playground-inventory.mjs';

export async function verifyPreparedIdentity(identity,dependencies={}) {
 try {
  if(!identity || !/^0x[0-9a-f]{64}$/i.test(identity.key) || !/^0x[0-9a-f]{64}$/i.test(identity.pocket))return false;
  let signer,discover=dependencies.discover;
  if(dependencies.createSigner)signer=dependencies.createSigner(identity);
  else {const c=await import('@ckb-ccc/core');signer=new c.SignerCkbPrivateKey(new c.ClientPublicTestnet({url:'https://testnet.ckb.dev/',fallbacks:[]}),identity.key);}
  if(!discover)({discoverPublicPocket:discover}=await import('../../src/publicDiscovery.ts'));
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),7500);
  try {
   const pocket=await discover(identity.pocket,undefined,signer.publicKey,controller.signal);
   return pocket.pocket.toLowerCase()===identity.pocket.toLowerCase()&&!pocket.closed&&['owner','alice','ben'].includes(pocket.role);
  } finally {clearTimeout(timeout);}
 } catch {return false;}
}

export function createHandler(read=readIdentity,verify=verifyPreparedIdentity) { return async function handler(request,context) {
 const fail=()=>new Response('{}',{status:404,headers:{'cache-control':'no-store','content-type':'application/json'}});
 try {
  const secret=process.env.QUOTACELL_PLAYGROUND_SECRET;
  const given=request.headers.get('authorization')?.replace(/^Bearer /,'') ?? '';
  if(!secret || secret.length<32 || given.length!==secret.length || !timingSafeEqual(Buffer.from(given),Buffer.from(secret))) return fail();
  if(request.method!=='POST' || request.headers.get('content-type')!=='application/json' || Number(request.headers.get('content-length')||0)>512) return fail();
  const body=await request.text(); if(body.length>512)return fail();
  const {applicationId,resourceId}=JSON.parse(body);
  if(applicationId!==process.env.QUOTACELL_PLAYGROUND_APPLICATION_ID)return fail();
  const identity=await read(resourceId,context);
  if(!identity || !legacyMatches(resourceId,identity) || !await verify(identity))return fail();
  return Response.json({applicationId,resourceId,ready:true},{headers:{'cache-control':'no-store'}});
 } catch {return fail();}
}; }
export default createHandler();
export const config={path:'/__playground/readiness'};
