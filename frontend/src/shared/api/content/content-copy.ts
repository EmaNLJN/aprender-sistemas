import type { ContentReading, ReadingOrigin } from './content-source';
import type { PortionName } from './portions';

export const COPY_FORMAT = 1;

export interface CopiedPortion {
  readonly etag: string;
  readonly data: unknown;
}

export interface ContentCopy {
  readonly format: number;
  readonly version: string;
  readonly confirmedAt: string;
  readonly portions: Readonly<Record<PortionName, CopiedPortion>>;
}

export interface ContentCopyStore {
  read(): Promise<unknown>;
  write(copy: ContentCopy): Promise<boolean>;
  clear(): Promise<boolean>;
}

export const usableCopy: (record: unknown) => ContentCopy | null = () => {
  throw new Error('not implemented');
};

export const copyOf: (reading: ContentReading) => ContentCopy = () => {
  throw new Error('not implemented');
};

export const readingOf: (
  copy: ContentCopy,
  origin: Exclude<ReadingOrigin, 'server'>,
  confirmedAt: string,
) => ContentReading = () => {
  throw new Error('not implemented');
};
