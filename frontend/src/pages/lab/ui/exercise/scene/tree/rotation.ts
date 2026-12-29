export interface TreeNode {
  readonly value: number;
  readonly left: Tree;
  readonly right: Tree;
}

export type Tree = TreeNode | null;

export interface Rotated {
  readonly tree: TreeNode;
  readonly story: string;
}

export const node = (value: number, left: Tree = null, right: Tree = null): TreeNode => ({
  value,
  left,
  right,
});

// The same text that the tests of the exercise write: 5(2,-) is a 5 with a 2 on its left.
export function shapeOf(tree: Tree): string {
  if (tree === null) return '-';
  const { value, left, right } = tree;
  return left === null && right === null
    ? String(value)
    : `${value}(${shapeOf(left)},${shapeOf(right)})`;
}

export const inOrder = (tree: Tree): readonly number[] =>
  tree === null ? [] : [...inOrder(tree.left), tree.value, ...inOrder(tree.right)];

export const TREES = [
  node(8, node(4, node(2), node(6)), node(9)),
  node(8, node(4, node(2)), node(9)),
] as const;

export const planted = (tree: TreeNode): Rotated => ({
  tree,
  story: `El árbol es ${shapeOf(tree)}. El ${tree.value} está arriba de todo.`,
});

export function rotateRight(root: TreeNode): Rotated {
  const child = root.left;
  if (child === null)
    return {
      tree: root,
      story: `El ${root.value} no tiene a nadie a la izquierda: el árbol queda igual.`,
    };
  const between = child.right;
  const up = `Subió el ${child.value}, y el ${root.value} bajó a su derecha.`;
  const moved =
    between === null
      ? ''
      : ` El ${between.value}, que estaba a la derecha del ${child.value}, ahora está a la izquierda del ${root.value}.`;
  return {
    tree: node(child.value, child.left, node(root.value, between, root.right)),
    story: `${up}${moved}`,
  };
}
