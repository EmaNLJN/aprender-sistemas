import { PAINT, type Paint, type Scene, type Stage } from '../../../../../shared/ui/miniature';
import type { Tree } from '../../exercise/scene/tree/rotation';
import type { Sides } from '../../exercise/scene/tree/who-rises';
import { GREEN } from '../looks';

export const TREE_VIEW = { origin: [250, 200], unit: 44, viewBox: '52 5 610 545' } as const;
export const ROTATION_VIEW = { origin: [250, 200], unit: 44, viewBox: '52 -48 473 519' } as const;

export interface Place {
  readonly text: string;
  // The place in order, from the smallest one, and how far from the top.
  readonly column: number;
  readonly depth: number;
  readonly paint: Paint;
  // For the letters that go on a dark box.
  readonly ink?: string;
  readonly children: readonly number[];
}

interface Ground {
  readonly columns: number;
  // How high the first floor of the tree is.
  readonly top: number;
  // The boxes stand on posts, unless something holds them from above.
  readonly posts: boolean;
  // How many times wider than tall the boxes are, for the long words.
  readonly wide: number;
  // The color of the lines, which go over the boxes.
  readonly branches: string;
}

export const COLUMN = 1.2;
const TOP = 5;
export const DROP = 1.6;
const SIZE = 1.05;
const FRONT = 1.8;

const heightOf = (depth: number, top: number) => top - depth * DROP;
const middleOf = (column: number, wide: number) => (column * COLUMN + SIZE / 2) * wide;

// It goes in front of the boxes, from under the parent to above the child: nothing covers it.
function branch(
  stage: Stage,
  parent: Place,
  child: Place,
  { top, wide, branches }: Pick<Ground, 'top' | 'wide' | 'branches'>,
): void {
  const [fromX, fromZ] = [middleOf(parent.column, wide), heightOf(parent.depth, top)];
  const [toX, toZ] = [middleOf(child.column, wide), heightOf(child.depth, top) + SIZE];
  stage.face(
    [
      [fromX - 0.08, FRONT, fromZ],
      [fromX + 0.08, FRONT, fromZ],
      [toX + 0.08, FRONT, toZ],
      [toX - 0.08, FRONT, toZ],
    ],
    branches,
  );
}

// A long word gets smaller letters, so that it fits in its box.
const textSizeOf = (text: string, wide: number) =>
  Math.min(0.62, (1.55 * wide) / Math.max(1, text.length));

// Each box is as high as its floor, and goes from left to right in the order of the numbers.
export function stand(
  stage: Stage,
  places: readonly Place[],
  {
    columns = places.length,
    top = TOP,
    posts = true,
    wide = 1,
    branches = PAINT.night.left,
  }: Partial<Ground> = {},
): void {
  stage.island([-0.8, -0.2], [columns * COLUMN * wide + 1.6, 4.4], PAINT.mint, 2.4);
  if (posts)
    places.forEach(({ column, depth }) => {
      stage.box(
        [middleOf(column, wide) - 0.1, 1.4, 0],
        [0.2, 0.2, heightOf(depth, top)],
        PAINT.cream,
      );
    });
  places.forEach(({ text, column, depth, paint, ink }) => {
    const z = heightOf(depth, top);
    stage.box([column * COLUMN * wide, 1.2, z], [SIZE * wide, FRONT - 1.2, SIZE], paint);
    stage.sign('left', [middleOf(column, wide), FRONT, z + 0.3], text, textSizeOf(text, wide), ink);
  });
  places.forEach((place) => {
    place.children.forEach((child) => branch(stage, place, places[child], { top, wide, branches }));
  });
  stage.person([0.4, 3.3, 0], 0.95, GREEN);
}

interface Sprout<Node> {
  readonly text: string;
  readonly paint: Paint;
  readonly left: Node;
  readonly right: Node;
}

// Adds the places of a tree from left to right, and tells where its top ended up.
export function plant<Node>(
  places: Place[],
  node: Node,
  depth: number,
  read: (node: Node, depth: number) => Sprout<Node> | null,
): readonly number[] {
  const sprout = read(node, depth);
  if (sprout === null) return [];
  const { text, paint } = sprout;
  const left = plant(places, sprout.left, depth + 1, read);
  const column = places.length;
  places.push({ text, column, depth, paint, children: [] });
  const right = plant(places, sprout.right, depth + 1, read);
  places[column] = { ...places[column], children: [...left, ...right] };
  return [column];
}

type Look = (value: number, depth: number) => Paint;

const numbered =
  (look: Look) =>
  (tree: Tree, depth: number): Sprout<Tree> | null =>
    tree && {
      text: String(tree.value),
      paint: look(tree.value, depth),
      left: tree.left,
      right: tree.right,
    };

const FLOORS = [PAINT.sun, PAINT.rose, PAINT.sky, PAINT.lilac] as const;

export function standingTree(tree: Tree): Scene {
  const places: Place[] = [];
  plant(
    places,
    tree,
    0,
    numbered((_, depth) => FLOORS[depth]),
  );
  return (stage) => stand(stage, places);
}

// The place on top is grey while nobody goes up, and who ended up on the wrong side is red.
export function scoreTree(
  top: number | null,
  { less, more }: Sides,
  misplaced: readonly number[],
): Scene {
  const read = numbered((value) => (misplaced.includes(value) ? PAINT.brick : PAINT.sky));
  const places: Place[] = [];
  const left = plant(places, less, 1, read);
  const column = places.length;
  const paint = top === null ? PAINT.mist : PAINT.sun;
  places.push({ text: String(top ?? ''), column, depth: 0, paint, children: [] });
  const right = plant(places, more, 1, read);
  places[column] = { ...places[column], children: [...left, ...right] };
  return (stage) => stand(stage, places);
}
