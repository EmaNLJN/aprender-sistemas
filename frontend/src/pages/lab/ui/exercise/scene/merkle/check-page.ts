import { PIECES, join, treeOf } from './fingerprint-tree';

export interface Check {
  readonly page: number;
  readonly real: boolean;
  // What was worked out so far, from the page up.
  readonly climbed: readonly number[];
  readonly story: string;
}

const BOOK = treeOf(PIECES);
export const ROOT = BOOK[0];
const FIRST_PAGE = PIECES.length - 1;
const LEVELS = 2;

// The places of the tree that go from the page to the root.
export const pathOf = (page: number): readonly number[] => {
  const place = FIRST_PAGE + page;
  return [place, Math.floor((place - 1) / 2), 0];
};

const partnerOf = (place: number) => (place % 2 === 0 ? place - 1 : place + 1);

export const neighboursOf = (page: number) =>
  pathOf(page)
    .slice(0, LEVELS)
    .map((place) => BOOK[partnerOf(place)]);

export function startCheck(page: number, real: boolean): Check {
  const fingerprint = PIECES[page] + (real ? 0 : 1);
  return {
    page,
    real,
    climbed: [fingerprint],
    story: `La huella de la página ${page} que te ofrecen es ${fingerprint}.`,
  };
}

export const isChecked = ({ climbed }: Check) => climbed.length > LEVELS;

export function joinNeighbour(check: Check): Check {
  const { page, climbed } = check;
  const level = climbed.length - 1;
  const mine = climbed[level];
  const neighbour = neighboursOf(page)[level];
  const isLeft = pathOf(page)[level] % 2 === 1;
  const joined = isLeft ? join(mine, neighbour) : join(neighbour, mine);
  const next = [...climbed, joined];
  const end =
    next.length <= LEVELS
      ? ''
      : joined === ROOT
        ? ' Es la raíz publicada: la página es auténtica.'
        : ` La raíz publicada es ${ROOT}: la página no es auténtica.`;
  return {
    ...check,
    climbed: next,
    story: `La vecina, ${neighbour}, está a la ${isLeft ? 'derecha' : 'izquierda'}: juntas dan ${joined}.${end}`,
  };
}

// What you know of the tree: your page, what you worked out, the neighbours and the root.
export function knownTree({ page, climbed }: Check): readonly string[] {
  const path = pathOf(page);
  return BOOK.map((fingerprint, place) => {
    const mine = climbed[path.indexOf(place)];
    if (mine !== undefined) return String(mine);
    const isNeighbour = path.slice(0, LEVELS).some((step) => partnerOf(step) === place);
    return isNeighbour || place === 0 ? String(fingerprint) : '?';
  });
}
