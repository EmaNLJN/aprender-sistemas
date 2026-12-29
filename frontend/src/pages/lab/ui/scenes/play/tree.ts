import { PAINT, type Paint, type Scene, type Stage } from '../../../../../shared/ui/miniature';
import type { Tree } from '../../exercise/scene/tree/rotation';
import { GREEN } from '../looks';

export const TREE_VIEW = { origin: [250, 200], unit: 44, viewBox: '52 -21 610 571' } as const;

interface Spotted {
  readonly text: string;
  // The place in order, from the smallest one, and how far from the top.
  readonly column: number;
  readonly depth: number;
  readonly paint: Paint;
  readonly parent: { readonly column: number; readonly depth: number } | null;
}

const COLUMN = 1.2;
const TOP = 4.4;
const DROP = 1.35;
const SIZE = 1.05;

const heightOf = (depth: number) => TOP - depth * DROP;

function branch(stage: Stage, { column, depth, parent }: Spotted): void {
  if (parent === null) return;
  const [x, z] = [column * COLUMN + SIZE / 2, heightOf(depth) + SIZE - 0.2];
  const [parentX, parentZ] = [parent.column * COLUMN + SIZE / 2, heightOf(parent.depth) + 0.2];
  stage.face(
    [
      [x - 0.12, 1.5, z],
      [x + 0.12, 1.5, z],
      [parentX + 0.12, 1.5, parentZ],
      [parentX - 0.12, 1.5, parentZ],
    ],
    PAINT.night.top,
  );
}

// Each box is as high as its floor, and goes from left to right in the order of the numbers.
function hang(stage: Stage, nodes: readonly Spotted[]): void {
  const width = nodes.length * COLUMN;
  stage.island([-0.8, -0.2], [width + 1.6, 4.4], PAINT.mint, 2.4);
  nodes.forEach(({ column, depth }) => {
    stage.box([column * COLUMN + 0.42, 1.4, 0], [0.2, 0.2, heightOf(depth)], PAINT.cream);
  });
  nodes.forEach((node) => branch(stage, node));
  nodes.forEach(({ text, column, depth, paint }) => {
    const x = column * COLUMN;
    stage.box([x, 1.2, heightOf(depth)], [SIZE, 0.6, SIZE], paint);
    stage.sign('left', [x + SIZE / 2, 1.8, heightOf(depth) + 0.26], text, 0.62);
  });
  stage.person([0.4, 3.3, 0], 0.95, GREEN);
}

const FLOORS = [PAINT.sun, PAINT.rose, PAINT.sky, PAINT.lilac] as const;

export function standingTree(tree: Tree): Scene {
  const nodes: Spotted[] = [];
  const visit = (node: Tree, depth: number): number | null => {
    if (node === null) return null;
    const left = visit(node.left, depth + 1);
    const column = nodes.length;
    nodes.push({ text: String(node.value), column, depth, paint: FLOORS[depth], parent: null });
    const right = visit(node.right, depth + 1);
    for (const child of [left, right]) {
      if (child !== null) nodes[child] = { ...nodes[child], parent: { column, depth } };
    }
    return column;
  };
  visit(tree, 0);
  return (stage) => hang(stage, nodes);
}

// The tree of the scores: 40 on top, 15 and 70 under it, and so on. The 60 hangs from the 55.
const SCORE_PLACES = [
  { score: 5, depth: 2, parent: 1 },
  { score: 15, depth: 1, parent: 3 },
  { score: 25, depth: 2, parent: 1 },
  { score: 40, depth: 0, parent: null },
  { score: 55, depth: 2, parent: 6 },
  { score: 60, depth: 3, parent: 4 },
  { score: 70, depth: 1, parent: 3 },
  { score: 85, depth: 2, parent: 6 },
] as const;

// The empty places are grey, and who ended up on the wrong side is red.
export function scoreTree(top: number | null, misplaced: readonly number[]): Scene {
  const nodes = SCORE_PLACES.map(({ score, depth, parent }, column): Spotted => {
    const isRoot = depth === 0;
    const gone = isRoot ? top === null : score === top;
    const paint = misplaced.includes(score) ? PAINT.brick : isRoot ? PAINT.sun : PAINT.sky;
    return {
      text: gone ? '' : String(isRoot ? top : score),
      column,
      depth,
      paint: gone ? PAINT.mist : paint,
      parent: parent === null ? null : { column: parent, depth: SCORE_PLACES[parent].depth },
    };
  });
  return (stage) => hang(stage, nodes);
}
