import { DARKNESS, PAINT, type Paint } from './paint';

export type Point = readonly [x: number, y: number];
export type Spot = readonly [x: number, y: number, z: number];
// The two sides that anyone sees: the left one looks at +y and the right one, at +x.
export type Side = 'left' | 'right';

export interface PathShape {
  readonly kind: 'path';
  readonly d: string;
  readonly fill: string;
  readonly opacity?: number;
  readonly outline?: string;
}

export interface TextShape {
  readonly kind: 'text';
  readonly text: string;
  readonly size: number;
  readonly transform: string;
  readonly fill?: string;
}

export type Shape = PathShape | TextShape;

export interface View {
  // Where the corner (0, 0, 0) falls in the drawing, and how much a unit measures.
  readonly origin: Point;
  readonly unit: number;
}

export interface PersonLook {
  readonly coat: Paint;
  readonly skin?: string;
  readonly hair?: string;
  readonly bag?: string;
}

const COS_30 = Math.cos(Math.PI / 6);
const SIN_30 = 0.5;
const ARCH_STEPS = 14;

const round = (value: number): string => String(Math.round(value * 10) / 10);

export function project({ origin, unit }: View, [x, y, z]: Spot): Point {
  return [origin[0] + (x - y) * COS_30 * unit, origin[1] + (x + y) * SIN_30 * unit - z * unit];
}

function outlineOf(points: readonly Point[]): string {
  return `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}Z`;
}

function archProfile(width: number, height: number): Point[] {
  const radius = width / 2;
  const curve = Array.from({ length: ARCH_STEPS - 1 }, (_, index): Point => {
    const angle = ((index + 1) * Math.PI) / ARCH_STEPS;
    return [radius - radius * Math.cos(angle), height - radius + radius * Math.sin(angle)];
  });
  return [[0, 0], [0, height - radius], ...curve, [width, height - radius], [width, 0]];
}

// Each shape covers the ones before it: a scene draws from the back to the front.
export function createStage(view: View) {
  const { unit } = view;
  const shapes: Shape[] = [];

  function face(spots: readonly Spot[], fill: string, extra: Partial<PathShape> = {}): void {
    shapes.push({ kind: 'path', d: outlineOf(spots.map((s) => project(view, s))), fill, ...extra });
  }

  function box([x, y, z]: Spot, [w, d, h]: Spot, paint: Paint): void {
    const front = y + d;
    const end = x + w;
    const roof = z + h;
    face(
      [
        [x, front, z],
        [end, front, z],
        [end, front, roof],
        [x, front, roof],
      ],
      paint.left,
    );
    face(
      [
        [end, y, z],
        [end, front, z],
        [end, front, roof],
        [end, y, roof],
      ],
      paint.right,
    );
    face(
      [
        [x, y, roof],
        [end, y, roof],
        [end, front, roof],
        [x, front, roof],
      ],
      paint.top,
    );
  }

  function arch(side: Side, [x, y, z]: Spot, width: number, height: number, fill: string): void {
    const onWall = ([along, up]: Point): Spot =>
      side === 'left' ? [x + along, y, z + up] : [x, y - along, z + up];
    face(archProfile(width, height).map(onWall), fill);
  }

  function door(
    side: Side,
    [x, y, z]: Spot,
    [width, height]: Point,
    frame: string,
    inside: string = DARKNESS,
  ): void {
    const rim = width * 0.12;
    const inner: Spot = side === 'left' ? [x + rim, y, z] : [x, y - rim, z];
    arch(side, [x, y, z], width, height, frame);
    arch(side, inner, width - 2 * rim, height - rim, inside);
  }

  function stairs(
    [x, y, z]: Spot,
    { towards, count, width, run, rise }: StairsShape,
    paint: Paint,
  ): void {
    for (let step = 0; step < count; step += 1) {
      const height = (count - step) * rise;
      if (towards === 'left') box([x, y + step * run, z], [width, run, height], paint);
      else box([x + step * run, y, z], [run, width, height], paint);
    }
  }

  function dome(center: Spot, radius: number, paint: Paint): void {
    const [cx, cy] = project(view, center);
    const r = radius * unit;
    const at = (dx: number, dy: number) => `${round(cx + r * dx)} ${round(cy + r * dy)}`;
    const over = `${round(r)} ${round(r * 1.06)}`;
    const under = `${round(r)} ${round(r * 0.55)}`;
    shapes.push(
      {
        kind: 'path',
        d: `M${at(-1, 0)}A${over} 0 0 1 ${at(1, 0)}A${under} 0 0 1 ${at(-1, 0)}Z`,
        fill: paint.left,
      },
      {
        kind: 'path',
        d: `M${at(0.12, -1.05)}A${over} 0 0 1 ${at(1, 0)}A${under} 0 0 1 ${at(0.2, 0.54)}C${at(0.62, 0.1)} ${at(0.6, -0.7)} ${at(0.12, -1.05)}Z`,
        fill: paint.right,
      },
    );
  }

  function flag(foot: Spot, height: number, fill: string): void {
    const [x, y] = project(view, foot);
    const h = height * unit;
    const thick = Math.max(1.5, unit * 0.05);
    const top = y - h;
    shapes.push(
      {
        kind: 'path',
        d: `M${round(x - thick / 2)} ${round(y)}V${round(top)}h${round(thick)}V${round(y)}Z`,
        fill: 'var(--color-white)',
      },
      {
        kind: 'path',
        d: `M${round(x)} ${round(top)}l${round(h * 0.62)} ${round(h * 0.17)}l${round(-h * 0.62)} ${round(h * 0.2)}Z`,
        fill,
      },
    );
  }

  function sign(side: Side, foot: Spot, text: string, size: number, fill?: string): void {
    const [x, y] = project(view, foot);
    const slope = side === 'left' ? SIN_30 : -SIN_30;
    const matrix = [COS_30.toFixed(3), slope, 0, 1, round(x), round(y)].join(' ');
    shapes.push({ kind: 'text', text, size: size * unit, transform: `matrix(${matrix})`, fill });
  }

  function person(foot: Spot, size: number, look: PersonLook): void {
    shapes.push(...personShapes(project(view, foot), unit * size, look));
  }

  // An island that floats: its underside narrows in steps.
  function island([x, y]: Point, [w, d]: Point, paint: Paint, depth = 2.2): void {
    const layers = 5;
    for (let layer = layers - 1; layer >= 0; layer -= 1) {
      const inset = 0.35 + layer * 0.5;
      if (w - 2 * inset <= 0.3 || d - 2 * inset <= 0.3) continue;
      const z = -0.35 - ((layer + 1) * depth) / layers;
      box([x + inset, y + inset, z], [w - 2 * inset, d - 2 * inset, depth / layers], paint);
    }
    box([x, y, -0.35], [w, d, 0.35], paint);
  }

  return { shapes, face, box, arch, door, stairs, dome, flag, sign, person, island };
}

interface StairsShape {
  // The side that the last step reaches.
  readonly towards: Side;
  readonly count: number;
  readonly width: number;
  readonly run: number;
  readonly rise: number;
}

export type Stage = ReturnType<typeof createStage>;
export type Scene = (stage: Stage) => void;

export function drawScene(scene: Scene, view: View): readonly Shape[] {
  const stage = createStage(view);
  scene(stage);
  return stage.shapes;
}

export function personShapes(
  [x, y]: Point,
  u: number,
  {
    coat,
    skin = 'var(--miniature-skin)',
    hair = 'var(--miniature-hair)',
    bag = PAINT.sun.left,
  }: PersonLook,
): PathShape[] {
  const at = (...values: number[]) =>
    values.map((value, index) => round((index % 2 === 0 ? x : y) + u * value)).join(' ');
  const oval = (cx: number, cy: number, rx: number, ry: number) =>
    `M${at(cx - rx, cy)}a${round(u * rx)} ${round(u * ry)} 0 1 0 ${round(2 * u * rx)} 0a${round(u * rx)} ${round(u * ry)} 0 1 0 ${round(-2 * u * rx)} 0Z`;
  const path = (d: string, fill: string, opacity?: number): PathShape => ({
    kind: 'path',
    d,
    fill,
    opacity,
  });
  return [
    path(oval(0, 0, 0.4, 0.19), DARKNESS, 0.2),
    path(`M${at(-0.22, -0.3, -0.08, -0.3, -0.08, 0.02, -0.22, 0.02)}Z`, 'var(--color-ink)'),
    path(`M${at(0.06, -0.3, 0.2, -0.3, 0.2, 0.07, 0.06, 0.07)}Z`, 'var(--color-ink)'),
    path(
      `M${at(0.1, -0.98)}Q${at(0.44, -0.98, 0.44, -0.8)}V${round(y - u * 0.42)}H${round(x + u * 0.1)}Z`,
      bag,
    ),
    path(
      `M${at(-0.3, -0.24)}V${round(y - u * 0.78)}Q${at(-0.3, -1.1, 0, -1.1)}Q${at(0.3, -1.1, 0.3, -0.78)}V${round(y - u * 0.24)}Q${at(0, -0.1, -0.3, -0.24)}Z`,
      coat.left,
    ),
    path(
      `M${at(0.06, -1.09)}Q${at(0.3, -1.06, 0.3, -0.78)}V${round(y - u * 0.24)}Q${at(0.2, -0.18, 0.08, -0.17)}Z`,
      coat.right,
    ),
    path(oval(0, -1.34, 0.31, 0.31), skin),
    path(
      `M${at(-0.32, -1.3)}C${at(-0.38, -1.78, 0.36, -1.8, 0.35, -1.3)}C${at(0.35, -1.12, 0.27, -1.05, 0.2, -1.05)}C${at(0.24, -1.3, 0.12, -1.46, -0.02, -1.47)}C${at(-0.16, -1.46, -0.28, -1.4, -0.32, -1.3)}Z`,
      hair,
    ),
  ];
}
