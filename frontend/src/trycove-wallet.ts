import {readTrycoveHandoff,TrycoveWallet} from './trycove-receiver';

const issuer = import.meta.env.VITE_TRYCOVE_WALLET_ORIGIN || 'https://trycove.netlify.app';
const pocket = typeof window === 'undefined' ? '' : new URLSearchParams(location.search).get('pocket') || '';
const handoff = /^0x[0-9a-f]{64}$/.test(pocket) ? readTrycoveHandoff('quotacell.trycove.' + pocket) : null;
export const trycoveWallet = handoff ? new TrycoveWallet(handoff,{
  issuer,
  paymentStoragePrefix: 'quotacell.trycove.pending-payment.',
}) : undefined;