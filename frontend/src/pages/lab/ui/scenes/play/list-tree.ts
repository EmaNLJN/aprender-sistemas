import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { plant, stand, type Place } from './tree';

export const LIST_TREE_VIEW = { origin: [250, 200], unit: 44, viewBox: '52 -21 564 545' } as const;
export const WORD_TREE_VIEW = { origin: [250, 200], unit: 44, viewBox: '52 68 711 540' } as const;
const WORD = 1.7;

// A tree that is kept in a list: under the place i are 2i+1 and 2i+2. The lit places are given.
function placesOf(list: readonly string[], lit: readonly number[]): readonly Place[] {
  const places: Place[] = [];
  plant(places, 0, 0, (index) => {
    const text = list[index] ?? '';
    const onTheWay = lit.includes(index);
    if (text === '' && !onTheWay) return null;
    return {
      text,
      paint: onTheWay ? PAINT.sun : PAINT.sky,
      left: 2 * index + 1,
      right: 2 * index + 2,
    };
  });
  return places;
}

export const listTree =
  (list: readonly string[], lit: readonly number[]): Scene =>
  (stage) =>
    stand(stage, placesOf(list, lit));

// The same tree with wider boxes, so that its words can be read.
export const wordTree =
  (list: readonly string[], lit: readonly number[]): Scene =>
  (stage) =>
    stand(stage, placesOf(list, lit), { wide: WORD });
