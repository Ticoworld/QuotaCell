type Checkpoint = { block_number: string; block_hash: string } | null | undefined;

export type PreparedAccessState = {
  networkMode: string;
  genesis: string;
  pocket?: string;
  closed?: boolean;
  indexedTip?: Checkpoint;
  fundTip?: Checkpoint;
  owner?: string;
  delegates?: Array<{ publicKey?: string }>;
};

function verifiedCheckpoint(checkpoint: Checkpoint) {
  return Boolean(checkpoint && /^0x[0-9a-f]+$/i.test(checkpoint.block_number) && /^0x[0-9a-f]{64}$/i.test(checkpoint.block_hash));
}

export function canConfirmPreparedAccess(state: PreparedAccessState, pocket: string, actor: string, genesis: string) {
  const normalizedPocket = pocket.toLowerCase();
  const normalizedActor = actor.toLowerCase();
  const assigned = state.owner?.toLowerCase() === normalizedActor ||
    state.delegates?.some(delegate => delegate.publicKey?.toLowerCase() === normalizedActor) === true;
  return state.networkMode === 'pudge-browser' && state.genesis.toLowerCase() === genesis.toLowerCase() &&
    state.pocket?.toLowerCase() === normalizedPocket && state.closed === false && assigned &&
    verifiedCheckpoint(state.indexedTip) && verifiedCheckpoint(state.fundTip);
}

export function publicPocketFailureKey(message: string): 'publicWrongNetwork' | 'publicIndexerLag' | 'publicRpcUnavailable' | 'publicStateInvalid' {
  if (/not the verified Pudge testnet|wrong network|genesis/i.test(message)) return 'publicWrongNetwork';
  if (/index|canonical|checkpoint|changed during discovery|cursor|too far behind|page limit|regressed/i.test(message)) return 'publicIndexerLag';
  if (/public CKB read failed|Pudge discovery failed|failed to fetch|fetch failed|load failed|networkerror|timeout|timed out/i.test(message)) return 'publicRpcUnavailable';
  return 'publicStateInvalid';
}

export function safePublicPocketErrorDetail(message: string) {
  return message
    .replace(/0x[0-9a-f]{64,}/gi, '[redacted identifier]')
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, '[redacted token]')
    .replace(/https?:\/\/[^\s)]+/gi, '[endpoint]')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .trim()
    .slice(0, 240);
}
