import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { DROP, stand, type Place } from './tree';

export const TRIES_VIEW = { origin: [250, 200], unit: 44, viewBox: '52 -118 427 563' } as const;

// The longest word has five letters, and its last one stays just above the ground.
const TOP = 4 * DROP + 0.2;
const COLUMNS = 4;

// Each word goes down letter by letter, and shares the ones that were already written.
export function letterTree(words: readonly string[], typed: string): Scene {
  const places: Place[] = [];
  let columns = 0;
  const plant = (start: string): readonly number[] => {
    const next = words.filter((word) => word.startsWith(start) && word.length > start.length);
    const letters = [...new Set(next.map((word) => word[start.length]))];
    return letters.map((letter) => {
      const written = start + letter;
      const index = places.length;
      const column = columns;
      const isWord = words.includes(written);
      const paint =
        typed !== '' && typed.startsWith(written) ? PAINT.sun : isWord ? PAINT.rose : PAINT.sky;
      places.push({ text: letter, column, depth: start.length, paint, children: [] });
      const children = plant(written);
      if (children.length === 0) columns += 1;
      places[index] = { ...places[index], children };
      return index;
    });
  };
  plant('');
  return (stage) => stand(stage, places, { columns: COLUMNS, top: TOP });
}
