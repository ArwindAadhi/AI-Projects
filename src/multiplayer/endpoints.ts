export const DEFAULT_NATIVE_API_BASE = 'https://hand-cricket-live.hand-cricket-live.workers.dev';

export interface ResolvedMultiplayerEndpoints {
  apiBase: string;
  wsBase: string;
  shareOrigin: string;
}

export function resolveMultiplayerEndpoints(params: {
  isNative: boolean;
  configuredApiBase?: string;
  windowOrigin?: string;
  windowProtocol?: string;
  windowHost?: string;
}): ResolvedMultiplayerEndpoints {
  const configured = (params.configuredApiBase ?? '').trim().replace(/\/+$/, '');

  if (configured) {
    const wsBase = configured.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
    return {
      apiBase: configured,
      wsBase,
      shareOrigin: configured,
    };
  }

  if (params.isNative) {
    return {
      apiBase: DEFAULT_NATIVE_API_BASE,
      wsBase: DEFAULT_NATIVE_API_BASE.replace(/^https:\/\//i, 'wss://'),
      shareOrigin: DEFAULT_NATIVE_API_BASE,
    };
  }

  const proto = params.windowProtocol ?? 'wss:';
  const host = params.windowHost ?? 'localhost';
  const origin = params.windowOrigin ?? DEFAULT_NATIVE_API_BASE;

  return {
    apiBase: '',
    wsBase: `${proto}//${host}`,
    shareOrigin: origin,
  };
}
