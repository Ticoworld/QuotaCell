import { Address, ClientPublicTestnet, SignerSignType, Transaction, hashCkb, type TransactionLike } from '@ckb-ccc/core';

const delay = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));
const sessionPattern = /^[A-Za-z0-9_-]{16,40}$/;
export type Handoff = { pack: string; session: string; capability: string };
type WalletReply = { state: 'approved' | 'rejected' | 'pending'; address?: string; publicKey?: string; transaction?: string };

export function readTrycoveHandoff(storageScope: string): Handoff | null {
  const url = new URL(window.location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const key = storageScope;
  const fromLink = fragment.has('trycoveWallet');
  let saved: Partial<Handoff> = {};
  if (fromLink) {
    saved = {
      pack: fragment.get('trycovePack') || '',
      session: fragment.get('trycoveSession') || '',
      capability: fragment.get('trycoveWallet') || '',
    };
    url.hash = '';
    history.replaceState(history.state, '', url);
  } else {
    try { saved = JSON.parse(sessionStorage.getItem(key) || '{}'); } catch { return null; }
  }
  if (!saved.pack || !/^[A-Za-z0-9_-]{1,100}$/.test(saved.pack) || !saved.session ||
    !sessionPattern.test(saved.session) || !saved.capability || !/^[A-Za-z0-9_-]{43}$/.test(saved.capability)) return null;
  const handoff = { pack: saved.pack, session: saved.session, capability: saved.capability };
  if (fromLink) {
    try { sessionStorage.setItem(key, JSON.stringify(handoff)); } catch { /* Continue in this tab. */ }
  }
  return handoff;
}

export class TrycoveWallet {
  readonly client = new ClientPublicTestnet({ url: 'https://testnet.ckb.dev/', fallbacks: [] });
  readonly signType = SignerSignType.CkbSecp256k1;
  readonly roomUrl: string;
  private readonly requestUrl: string;
  private connection?: Promise<{ address: string; publicKey: string }>;
  private readonly paymentStorageKey: string;
  private readonly paymentAtLaunch: string | null;

  constructor(private readonly handoff: Handoff, options: {issuer: string; endpoint?: string; paymentStoragePrefix?: string}) {
    const issuer = new URL(options.issuer);
    if (issuer.protocol !== 'https:' || issuer.origin !== options.issuer) throw new Error('An exact HTTPS Trycove issuer is required.');
    const endpoint = new URL(options.endpoint || '/api/quota-cell/wallet', issuer);
    if (endpoint.origin !== issuer.origin || endpoint.username || endpoint.password || endpoint.hash || endpoint.search) {
      throw new Error('The approval endpoint must belong to the Trycove issuer.');
    }
    this.requestUrl = endpoint.href;
    this.roomUrl = issuer.origin + '/trials/rooms/' + encodeURIComponent(handoff.pack) + '/resume/' + encodeURIComponent(handoff.session);
    this.paymentStorageKey = (options.paymentStoragePrefix || 'trycove.pending-payment.') + handoff.session;
    try { this.paymentAtLaunch = localStorage.getItem(this.paymentStorageKey); }
    catch { this.paymentAtLaunch = null; }
  }

  canResumePayment(transaction: string) {
    if (!this.paymentAtLaunch) return false;
    try { return hashCkb(Transaction.fromBytes(transaction).toBytes()) === this.paymentAtLaunch; }
    catch { return false; }
  }

  clearPendingPayment() {
    try { localStorage.removeItem(this.paymentStorageKey); } catch { /* Storage can be unavailable. */ }
  }

  private async request(kind: 'connect' | 'payment', transaction?: string): Promise<WalletReply> {
    const deadline = Date.now() + 55 * 60_000;
    while (Date.now() < deadline) {
      let response: Response;
      try {
        response = await fetch(this.requestUrl, {
          method: 'POST', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.handoff.capability },
          body: JSON.stringify({ sessionId: this.handoff.session, kind, transaction }),
          signal: AbortSignal.timeout(30_000),
        });
      } catch {
        await delay(3000);
        continue;
      }
      if (!response.ok) throw new Error('Trycove could not complete the wallet request. Check the trial in Trycove.');
      const reply: WalletReply = await response.json();
      if (reply.state === 'rejected') {
        if (kind === 'payment') this.clearPendingPayment();
        throw new Error('The request was rejected in Trycove.');
      }
      if (reply.state === 'approved') return reply;
      await delay(document.hidden ? 5000 : 2000);
    }
    throw new Error('The Trycove wallet request expired.');
  }

  private connect() {
    return this.connection ??= this.request('connect').then(reply => {
      if (!reply.address || !reply.publicKey) throw new Error('Trycove returned an incomplete wallet identity.');
      return { address: reply.address, publicKey: reply.publicKey };
    }).catch(error => {
      this.connection = undefined;
      throw error;
    });
  }

  async isConnected() { await this.connect(); return true; }
  async getIdentity() { return (await this.connect()).publicKey; }
  async getRecommendedAddressObj() { return Address.fromString((await this.connect()).address, this.client); }
  async signOnlyTransaction(transaction: unknown) {
    const original = Transaction.from(transaction as TransactionLike);
    // A reload may resume only the exact bytes previously sent for review.
    try { localStorage.setItem(this.paymentStorageKey, hashCkb(original.toBytes())); }
    catch { /* In this tab the server can still process the request. */ }
    const result = await this.request('payment', original.toHex());
    if (!result.transaction) throw new Error('Trycove returned an incomplete transaction.');
    const signed = Transaction.fromBytes(result.transaction);
    if (signed.hash() !== original.hash()) throw new Error('Trycove returned a different transaction.');
    return signed;
  }
}

