// The fingerprint of a pair, as the exercises of this topic work it out.
export const join = (left: number, right: number) => (left * 31 + right) % 1009;

export const PIECES = [21, 8, 64, 17] as const;

// The tree in a list: the root in the place 0, and the pieces at the end.
export function treeOf(pieces: readonly number[]): readonly number[] {
  if (pieces.length === 1) return pieces;
  const pairs = pieces.flatMap((piece, index) =>
    index % 2 === 0 ? [join(piece, pieces[index + 1])] : [],
  );
  return [...treeOf(pairs), ...pieces];
}
