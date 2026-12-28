import { memo, type ReactNode } from 'react';
import ShapeList from './ShapeList';
import { createStage, type Point, type Scene } from './stage';

interface MiniatureProps {
  // A stable function: the drawing is built again only when it changes.
  readonly scene: Scene;
  readonly origin: Point;
  readonly unit: number;
  readonly viewBox: string;
  // What the drawing shows. Without it, the drawing is decoration and nobody announces it.
  readonly label?: string;
  readonly floating?: boolean;
  // What moves over the scene, in the same coordinates.
  readonly children?: ReactNode;
}

const Miniature = ({
  scene,
  origin,
  unit,
  viewBox,
  label,
  floating = false,
  children,
}: MiniatureProps) => {
  const stage = createStage({ origin, unit });
  scene(stage);
  return (
    <svg
      className="miniature"
      viewBox={viewBox}
      role={label === undefined ? undefined : 'img'}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
    >
      <g className={floating ? 'miniature-float' : undefined}>
        <ShapeList shapes={stage.shapes} />
        {children}
      </g>
    </svg>
  );
};

export default memo(Miniature);
