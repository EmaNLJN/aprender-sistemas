import type { Shape } from './stage';

// The order of a scene never changes, so the place of a shape is its identity.
const ShapeList = ({ shapes }: { readonly shapes: readonly Shape[] }) =>
  shapes.map((shape, index) =>
    shape.kind === 'path' ? (
      <path
        key={index}
        d={shape.d}
        fill={shape.fill}
        opacity={shape.opacity}
        stroke={shape.outline}
        strokeDasharray={shape.outline === undefined ? undefined : '5 5'}
      />
    ) : (
      <text key={index} transform={shape.transform} fontSize={shape.size} fill={shape.fill}>
        {shape.text}
      </text>
    ),
  );

export default ShapeList;
