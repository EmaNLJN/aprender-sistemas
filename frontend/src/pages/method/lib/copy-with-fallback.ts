export type CopyResult = 'clipboard' | 'command' | 'selection';

function runCopyCommand(): boolean {
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  }
}

function copyWithCommand(text: string): boolean {
  const field = document.createElement('textarea');
  field.value = text;
  field.style.position = 'fixed';
  field.style.top = '-1000px';
  document.body.appendChild(field);
  field.select();
  const copied = runCopyCommand();
  field.remove();
  return copied;
}

function selectContents(target: HTMLElement): void {
  const range = document.createRange();
  range.selectNodeContents(target);
  const selection = document.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

export async function copyWithFallback(
  text: string,
  fallbackTarget: HTMLElement,
): Promise<CopyResult> {
  try {
    await navigator.clipboard.writeText(text);
    return 'clipboard';
  } catch {
    if (copyWithCommand(text)) return 'command';
    selectContents(fallbackTarget);
    return 'selection';
  }
}
