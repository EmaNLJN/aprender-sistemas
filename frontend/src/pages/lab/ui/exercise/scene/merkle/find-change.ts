import { PIECES, treeOf } from './fingerprint-tree';

export interface Hunt {
  readonly changed: number;
  // The places that were visited, from the root down.
  readonly path: readonly number[];
  readonly over: boolean;
  readonly story: string;
}

export const MINE = treeOf(PIECES);

// Each change adds a different amount: two of them would end in the same root by chance.
export const otherTree = (changed: number) =>
  treeOf(PIECES.map((piece, index) => (index === changed ? piece + 1 + index : piece)));

export const startHunt = (changed: number): Hunt => ({
  changed,
  path: [0],
  over: false,
  story: `Las raíces no coinciden, ${MINE[0]} y ${otherTree(changed)[0]}: algún pedazo es distinto.`,
});

export function compareLeft({ changed, path }: Hunt): Hunt {
  const other = otherTree(changed);
  const left = 2 * path[path.length - 1] + 1;
  const differ = MINE[left] !== other[left];
  const place = differ ? left : left + 1;
  const next = [...path, place];
  const firstPiece = PIECES.length - 1;
  const over = place >= firstPiece;
  const found = over
    ? ` Es el pedazo ${place - firstPiece}, con ${path.length} comparaciones.`
    : '';
  const answer = differ
    ? 'distintas. El cambio está ahí.'
    : 'coinciden. El cambio está a la derecha.';
  return {
    changed,
    path: next,
    over,
    story: `A la izquierda, ${MINE[left]} y ${other[left]}: ${answer}${found}`,
  };
}
