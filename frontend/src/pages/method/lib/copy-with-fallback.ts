export type CopyResult = 'clipboard' | 'command' | 'selection';

export const copyWithFallback: (
  text: string,
  fallbackTarget: HTMLElement,
) => Promise<CopyResult> = () => {
  throw new Error('not implemented');
};
