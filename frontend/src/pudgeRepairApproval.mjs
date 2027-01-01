import * as c from '@ckb-ccc/connector';
import {wallet} from './wallet.ts';

const review = document.getElementById('review');
const status = document.getElementById('status');
const sign = document.getElementById('sign');
const broadcast = document.getElementById('broadcast');
const connector = document.createElement('ccc-connector');
connector.client = new c.ClientPublicTestnet({url: `${location.origin}/api/ckb`, fallbacks: []});
connector.name = 'QuotaCell';
connector.hideKhie = true;
connector.hidden = true;
let signerInfo;
function attachWallet() {
  wallet.attachConnectorState({ready: true, signer: signerInfo?.signerInfo?.signer,
    walletName: signerInfo?.wallet?.name, isOpen: !connector.hidden,
    open: () => { connector.hidden = false; attachWallet(); },
    disconnect: () => connector.disconnect()});
}
connector.addEventListener('connection', event => {
  signerInfo = event.connectionOwner?.value;
  attachWallet();
});
connector.addEventListener('close', () => { connector.hidden = true; attachWallet(); });
document.body.append(connector);
attachWallet();

async function request(path, data) {
  const response = await fetch(path, data ? {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(data)} : undefined);
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), {retryable: result.recoverable});
  return result;
}

function ckb(value) {
  const shannons = BigInt(value);
  return `${shannons / 100000000n}.${String(shannons % 100000000n).padStart(8, '0')}`;
}

function field(label, value) {
  const term = document.createElement('dt');
  const definition = document.createElement('dd');
  const code = document.createElement('code');
  term.textContent = label;
  code.textContent = value;
  definition.append(code);
  review.append(term, definition);
}

async function approvedAccount(expected) {
  const account = await wallet.identity();
  if (signerInfo?.wallet?.name !== 'UTXO Global Wallet' || account.publicKey.toLowerCase() !== expected.toLowerCase()) {
    throw new Error('Select main in UTXO Global on CKB testnet.');
  }
}

async function initialize() {
  const [config, journal] = await Promise.all([request('/api/repair-config'), request('/api/journal')]);
  if (journal.length) {
    status.textContent = `A broadcast was already attempted for ${journal[0].hash}. Check its status before any further action.`;
    return;
  }
  const prepared = await request('/api/prepare', {operation: 'deployment', publicKey: config.publicKey});
  const tx = c.Transaction.fromBytes(prepared.transaction);
  if (tx.hash() !== config.hash || prepared.review.hash !== config.hash) throw new Error('The repair transaction does not match the reviewed hash.');
  const details = prepared.review;
  const custody = await c.Address.fromString(config.custodyAddress, connector.client);
  if (!tx.outputs[0].lock.eq(custody.script)) throw new Error('The reviewed code custody address changed.');
  field('Transaction hash', config.hash);
  field('Funding input', `${details.input.tx_hash}:${details.input.index}`);
  field('Code custody', `${ckb(details.codeCapacity)} CKB · ${config.custodyAddress}`);
  field('Policy code hash', details.codeHash);
  field('Change to main', `${ckb(details.change)} CKB`);
  field('Network fee', `${ckb(details.fee)} CKB`);
  status.textContent = 'Ready for the wallet signature. Nothing has been broadcast.';
  sign.disabled = false;
  sign.onclick = async () => {
    sign.disabled = true;
    try {
      await wallet.connect();
      await approvedAccount(config.publicKey);
      status.textContent = 'Approve the exact repair in UTXO Global.';
      const signature = await wallet.sign(prepared.transaction, config.publicKey);
      const checked = await request('/api/verify', {token: prepared.token, transaction: signature});
      if (checked.state !== 'dry-run-passed' || checked.review.hash !== config.hash) throw new Error('The exact repair did not pass dry-run validation.');
      status.textContent = `Dry run passed for ${config.hash}. Nothing has been broadcast.`;
      broadcast.disabled = false;
    } catch (error) {
      status.textContent = `${error.message} Reload to start a new review.`;
    }
  };
  broadcast.onclick = async () => {
    broadcast.disabled = true;
    try {
      await approvedAccount(config.publicKey);
      const result = await request('/api/broadcast', {approvedHash: config.hash, broadcastEnabled: true});
      status.textContent = `Broadcast ${result.state} for ${result.hash}. Check this hash before retrying.`;
    } catch (error) {
      status.textContent = error.message;
      broadcast.disabled = !error.retryable;
    }
  };
}

initialize().catch(error => { status.textContent = error.message; });
