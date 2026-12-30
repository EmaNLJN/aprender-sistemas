import { PAINT, type Scene } from '../../../../../shared/ui/miniature';
import { stand, type Place } from './tree';

export const LIST_TREE_VIEW = { origin: [250, 200], unit: 44, viewBox: '52 -21 564 545' } as const;

// A tree that is kept in a list: under the place i are 2i+1 and 2i+2. The lit places are given.
export function listTree(list: readonly string[], lit: readonly number[]): Scene {
  const places: Place[] = [];
  const plant = (index: number, depth: number): readonly number[] => {
    const text = list[index] ?? '';
    const onTheWay = lit.includes(index);
    if (text === '' && !onTheWay) return [];
    const left = plant(2 * index + 1, depth + 1);
    const column = places.length;
    const paint = onTheWay ? PAINT.sun : PAINT.sky;
    places.push({ text, column, depth, paint, children: [] });
    const right = plant(2 * index + 2, depth + 1);
    places[column] = { ...places[column], children: [...left, ...right] };
    return [column];
  };
  plant(0, 0);
  return (stage) => stand(stage, places);
}
