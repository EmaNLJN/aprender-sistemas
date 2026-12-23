import type { ContentCopyStore } from './content-copy';
import type { ContentReading, ContentRequest } from './content-source';
import type { PortionName } from './portions';

export type SessionRead =
  | { readonly kind: 'ready'; readonly contentVersion: string | null }
  | { readonly kind: 'unreachable'; readonly failure: 'network' | 'timeout' | 'status' };

export interface ContentResponse {
  readonly status: number;
  readonly headers: { get(name: string): string | null };
  text(): Promise<string>;
}

export type ContentFetch = (input: string, init: RequestInit) => Promise<ContentResponse>;

export interface ApiContentSourceOptions {
  readonly fetch: ContentFetch;
  readonly readSession: (request: ContentRequest) => Promise<SessionRead>;
  readonly requestAccess: () => Promise<void>;
  readonly copies: ContentCopyStore;
  readonly mayUseCopy: () => boolean;
  readonly remainingMs: () => number;
  readonly now: () => Date;
}

export const MAX_ROUNDS = 3;

export interface ApiContentSource {
  read(names: readonly PortionName[], request: ContentRequest): Promise<ContentReading>;
}

export const createApiContentSource: (
  options: ApiContentSourceOptions,
) => ApiContentSource = () => ({
  read: () => {
    throw new Error('not implemented');
  },
});
