import type { PortionName } from './portions';

export interface SourcePortion {
  readonly name: PortionName;
  readonly version: string;
  readonly data: unknown;
}

export interface ServedPortion extends SourcePortion {
  readonly etag: string;
}

export type ReadingOrigin = 'server' | 'confirmed-copy' | 'offline-copy';

export interface ContentReading {
  readonly version: string;
  readonly origin: ReadingOrigin;
  readonly confirmedAt: string;
  readonly portions: readonly ServedPortion[];
  readonly copyMark: string | null;
  // This browser kept the copy of another version of the page, which may still be open in a tab.
  readonly replacedOtherFormat: boolean;
}

export interface ContentRequest {
  readonly signal: AbortSignal;
}

export interface ContentSource {
  read(names: readonly PortionName[], request: ContentRequest): Promise<ContentReading>;
}

export type ContentFailureKind =
  'network' | 'status' | 'timeout' | 'body' | 'missing' | 'shape' | 'version' | 'access';

export class ContentLoadError extends Error {
  readonly kind: ContentFailureKind;
  readonly detail: string;

  constructor(kind: ContentFailureKind, detail = '') {
    super(`No se pudo cargar el contenido (${kind}${detail ? `: ${detail}` : ''}).`);
    this.name = 'ContentLoadError';
    this.kind = kind;
    this.detail = detail;
  }
}
