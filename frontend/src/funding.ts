export const REQUIRED_PROTECTED_CHANGE_RESERVE_SHANNONS = 7_300_000_000n;
export const MINIMUM_PAYMENT_SHANNONS = 6_100_000_000n;

export type PaymentDisabledReason =
  | 'read-only'
  | 'prepare-only'
  | 'unsupported-network'
  | 'stale-state'
  | 'unresolved-operation'
  | 'verifying-funds'
  | 'funds-unavailable'
  | 'funds-not-canonical'
  | 'no-funds'
  | 'insufficient-funds';

export function paymentDisabledReason(input: {
  readOnly: boolean;
  prepareOnly: boolean;
  browserMode: boolean;
  networkMode?: string;
  stale: boolean;
  unresolved: boolean;
  fundStatus?: 'verifying' | 'verified' | 'unavailable' | 'canonical';
  hasFunds: boolean;
  availableShannons: string | bigint;
}): PaymentDisabledReason | null {
  if (input.readOnly) return 'read-only';
  if (input.prepareOnly) return 'prepare-only';
  if (input.browserMode && input.networkMode !== 'pudge-browser') return 'unsupported-network';
  if (input.stale) return 'stale-state';
  if (input.unresolved) return 'unresolved-operation';
  if (input.browserMode) {
    if (input.fundStatus === 'unavailable') return 'funds-unavailable';
    if (input.fundStatus === 'canonical') return 'funds-not-canonical';
    if (input.fundStatus !== 'verified') return 'verifying-funds';
  }
  if (!input.hasFunds) return 'no-funds';
  if (BigInt(input.availableShannons) < MINIMUM_PAYMENT_SHANNONS) return 'insufficient-funds';
  return null;
}

export function minimumProtectedFundingShannons(sharedAllowanceShannons: string | bigint) {
  return BigInt(sharedAllowanceShannons) + REQUIRED_PROTECTED_CHANGE_RESERVE_SHANNONS;
}
