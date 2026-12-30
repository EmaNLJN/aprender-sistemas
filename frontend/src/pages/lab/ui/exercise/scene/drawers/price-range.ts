import { joinWithAnd } from '../../../../../../shared/lib/join-with-and';

export interface Search {
  readonly to: number;
  readonly page: number;
  readonly read: number;
  readonly found: readonly number[];
  readonly over: boolean;
  readonly story: string;
}

export const PAGES = [
  [5, 10],
  [50, 60],
  [15, 20, 25],
  [30, 45],
] as const;
// The page that comes after each one. A 0 means that there are no more.
export const NEXT = [2, 0, 3, 1] as const;
export const FROM = 10;
export const LIMITS = [20, 45, 99] as const;

export const startSearch = (to: number): Search => ({
  to,
  page: 0,
  read: 0,
  found: [],
  over: false,
  story: `El índice dice que el ${FROM} está en la página 0.`,
});

function usefulText(prices: readonly number[]): string {
  if (prices.length === 0) return 'no sirve ninguno';
  const names = joinWithAnd(prices.map((price) => `el ${price}`));
  return `${prices.length === 1 ? 'sirve' : 'sirven'} ${names}`;
}

export function readPage(search: Search): Search {
  const { to, page, read, found } = search;
  const prices: readonly number[] = PAGES[page];
  const last = prices[prices.length - 1];
  const useful = prices.filter((price) => price >= FROM && price <= to);
  const next = NEXT[page];
  const goesOn = last < to && next !== 0;
  const ending = goesOn
    ? `El último es ${last}, menor que ${to}: sigue la página ${next}.`
    : last < to
      ? 'Después de ésta no hay otra.'
      : `El último es ${last}: más adelante no puede haber otro.`;
  return {
    to,
    page: goesOn ? next : page,
    read: read + 1,
    found: [...found, ...useful],
    over: !goesOn,
    story: `Página ${page}: ${usefulText(useful)}. ${ending}`,
  };
}
