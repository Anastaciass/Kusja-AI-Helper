import { AI_TIMEOUT_MS } from '../character/timing';

export class AbortedError extends Error {
  constructor() {
    super('Aborted');
    this.name = 'AbortedError';
  }
}

export class ProviderRequestError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`AI provider returned status ${status}`);
    this.name = 'ProviderRequestError';
    this.status = status;
  }
}

export function isUserAbort(signal?: AbortSignal): boolean {
  return Boolean(signal?.aborted);
}

export async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  parent: AbortSignal | undefined,
  ms = AI_TIMEOUT_MS,
): Promise<Response> {
  if (parent?.aborted) throw new AbortedError();
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), ms);
  const onParent = () => timeout.abort();
  parent?.addEventListener('abort', onParent);
  try {
    return await fetchImpl(url, { ...init, signal: timeout.signal });
  } catch (error) {
    if (parent?.aborted) throw new AbortedError();
    throw error;
  } finally {
    clearTimeout(timer);
    parent?.removeEventListener('abort', onParent);
  }
}

/** Removes a secret from a string before it can reach a log or an error. */
export function redact(text: string, secret: string): string {
  if (!secret) return text;
  return text.split(secret).join('[redacted]');
}
