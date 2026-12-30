import { counted } from '../../../../../../shared/lib/counted';

export interface WordTree {
  // In alphabetical order, as in the exercise.
  readonly words: readonly string[];
  readonly story: string;
}

export const WORDS = ['mar', 'mapa', 'mapas', 'misa', 'sol'] as const;

export const EMPTY_TREE: WordTree = {
  words: [],
  story: 'El árbol está vacío. Cada paso va a ser una letra.',
};

function inCommon(one: string, other: string): number {
  let count = 0;
  while (count < one.length && one[count] === other[count]) count += 1;
  return count;
}

// The letters of each word that the one before does not share, all together.
export const lettersOf = (words: readonly string[]) =>
  words.reduce(
    (letters, word, index) =>
      letters + word.length - (index === 0 ? 0 : inCommon(words[index - 1], word)),
    0,
  );

export const looseLetters = (words: readonly string[]) => words.join('').length;

export function add({ words }: WordTree, word: string): WordTree {
  if (words.includes(word)) return { words, story: `«${word}» ya está guardada.` };
  const shared = Math.max(0, ...words.map((other) => inCommon(other, word)));
  const added = word.length - shared;
  const start =
    shared === 0 ? `«${word}» no comparte nada` : `«${word}» comparte «${word.slice(0, shared)}»`;
  const end =
    added === 0
      ? 'no agrega ninguna letra'
      : `agrega ${shared === 0 ? 'sus ' : ''}${counted(added, 'letra', 'letras')}`;
  return { words: [...words, word].sort(), story: `${start}: ${end}.` };
}
