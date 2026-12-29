import { joinWithAnd } from '../../../../../../shared/lib/join-with-and';
import { inOrder, node, type Tree, type TreeNode } from './rotation';

export interface Sides {
  readonly less: Tree;
  readonly more: Tree;
}

export interface Rise {
  readonly keepsOrder: boolean;
  // Who ended up on the wrong side.
  readonly misplaced: readonly number[];
  readonly story: string;
}

export const GONE = 40;
const LESS = node(15, node(5), node(25));
const MORE = node(70, node(55, null, node(60)), node(85));
export const SCORES = [...inOrder(LESS), ...inOrder(MORE)];

const smallest = (tree: TreeNode): number =>
  tree.left === null ? tree.value : smallest(tree.left);

// Each side stays well built without the one that goes up: only the place on top can be wrong.
function without(tree: Tree, score: number): Tree {
  if (tree === null) return null;
  const { value, left, right } = tree;
  if (score < value) return node(value, without(left, score), right);
  if (score > value) return node(value, left, without(right, score));
  if (left === null) return right;
  if (right === null) return left;
  const next = smallest(right);
  return node(next, left, without(right, next));
}

export const bothSides = (top: number | null): Sides =>
  top === null
    ? { less: LESS, more: MORE }
    : { less: without(LESS, top), more: without(MORE, top) };

function complaint(scores: readonly number[], side: string, one: string, many: string): string {
  const names = joinWithAnd(scores.map((score) => `el ${score}`));
  return scores.length === 1
    ? `${names} queda en ${side}, y es ${one}`
    : `${names} quedan en ${side}, y son ${many}`;
}

export function riseTo(top: number): Rise {
  const { less, more } = bothSides(top);
  const tooBig = inOrder(less).filter((score) => score > top);
  const tooSmall = inOrder(more).filter((score) => score < top);
  const misplaced = [...tooBig, ...tooSmall];
  if (misplaced.length === 0)
    return { keepsOrder: true, misplaced, story: `Con el ${top} arriba, el orden se mantiene.` };
  const reason =
    tooBig.length > 0
      ? complaint(tooBig, 'Menos', 'mayor', 'mayores')
      : complaint(tooSmall, 'Mas', 'menor', 'menores');
  return {
    keepsOrder: false,
    misplaced,
    story: `Con el ${top} arriba, ${reason}. Se rompe el orden.`,
  };
}
