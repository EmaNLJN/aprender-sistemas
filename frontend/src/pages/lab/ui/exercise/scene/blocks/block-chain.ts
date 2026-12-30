export interface Block {
  // The fingerprint of the block before, as it was when this one was written.
  readonly kept: number;
  readonly datum: number;
}

export interface Chain {
  readonly blocks: readonly Block[];
  readonly story: string;
}

const seal = ({ kept, datum }: Block) => (kept * 31 + datum) % 1009;
const ALL_GOOD = 'Están los cuatro bien';

export const FIRST_CHAIN: Chain = {
  blocks: [6, 3, 9, 4].reduce<readonly Block[]>(
    (blocks, datum) => [
      ...blocks,
      { kept: blocks.length === 0 ? 0 : seal(blocks[blocks.length - 1]), datum },
    ],
    [],
  ),
  story: 'Cada bloque guarda la huella del anterior. El 0 no tiene anterior, y guarda un 0.',
};

// The first one that does not keep the right fingerprint, or how many there are if all do.
export function goodOnes(blocks: readonly Block[]): number {
  const wrong = blocks.findIndex(
    ({ kept }, index) => kept !== (index === 0 ? 0 : seal(blocks[index - 1])),
  );
  return wrong === -1 ? blocks.length : wrong;
}

export const goodText = (good: number) =>
  good === 1 ? 'Hay 1 bloque bueno.' : `Hay ${good} bloques buenos seguidos.`;

const replace = (blocks: readonly Block[], place: number, change: Partial<Block>) =>
  blocks.map((block, index) => (index === place ? { ...block, ...change } : block));

export function changeDatum({ blocks }: Chain, place: number): Chain {
  const { datum } = blocks[place];
  const next = replace(blocks, place, { datum: datum + 1 });
  const change = `El dato del bloque ${place} pasó de ${datum} a ${datum + 1}.`;
  const after = next[place + 1];
  return {
    blocks: next,
    story:
      after === undefined
        ? `${change} Después no viene ninguno que haya guardado su huella.`
        : `${change} Su huella ahora es ${seal(next[place])}, y el bloque ${place + 1} guarda ${after.kept}.`,
  };
}

export function repair({ blocks }: Chain): Chain {
  const place = goodOnes(blocks);
  if (place === blocks.length) return { blocks, story: `${ALL_GOOD}: no hay nada que arreglar.` };
  const kept = seal(blocks[place - 1]);
  const next = replace(blocks, place, { kept });
  const after = next[place + 1];
  const now = `El bloque ${place} ahora guarda ${kept}`;
  return {
    blocks: next,
    story:
      after === undefined
        ? `${now}. ${ALL_GOOD}.`
        : `${now}, y por eso su huella pasó a ser ${seal(next[place])}. El bloque ${place + 1} guarda ${after.kept}.`,
  };
}
