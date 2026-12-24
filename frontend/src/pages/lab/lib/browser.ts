import { noteDeparture } from '../../../shared/lib/reload-document';

export function currentTime(): number {
  return Date.now();
}

export function pickAtRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function navigateTo(href: string): void {
  noteDeparture(href);
  location.href = href;
}

// The HTML parser drops one line feed right after <pre>: the legacy lab wrote its <pre> with
// innerHTML, and React sets the text as is.
export function preformatted(text: string): string {
  return text.startsWith('\n') ? text.slice(1) : text;
}
