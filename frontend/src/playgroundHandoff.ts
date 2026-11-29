export type HandoffStatus = 'idle' | 'connecting' | 'active' | 'failed';

export function initialHandoffStatus(marked: boolean, hasOpener: boolean): HandoffStatus {
  return marked ? hasOpener ? 'connecting' : 'failed' : 'idle';
}

export function validatedTrycoveReturnUrl(candidate: string | null | undefined, expectedOrigin: string | undefined): string | undefined {
  if (!candidate || !expectedOrigin) return undefined;
  try {
    const origin = new URL(expectedOrigin);
    if (origin.origin !== expectedOrigin || origin.protocol !== 'https:' && !(origin.protocol === 'http:' && /^http:\/\/127\.0\.0\.1:\d+$/.test(expectedOrigin))) return undefined;
    const target = new URL(candidate, expectedOrigin);
    if (target.origin !== expectedOrigin || target.search || target.hash || target.username || target.password || !/^\/trials\/rooms\/[^/]+\/sessions\/[^/]+$/.test(target.pathname)) return undefined;
    return target.href;
  } catch { return undefined; }
}
