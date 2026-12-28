// The light comes from above: the top is the palest side and the right one, the darkest.
export interface Paint {
  readonly top: string;
  readonly left: string;
  readonly right: string;
}

const PAINT_NAMES = [
  'rose',
  'cream',
  'lilac',
  'mint',
  'sun',
  'sky',
  'night',
  'brick',
  'water',
  'leaf',
  'mist',
  'paper',
] as const;

export type PaintName = (typeof PAINT_NAMES)[number];

function paintOf(name: PaintName): Paint {
  return {
    top: `var(--paint-${name}-top)`,
    left: `var(--paint-${name}-left)`,
    right: `var(--paint-${name}-right)`,
  };
}

export const PAINT = Object.fromEntries(
  PAINT_NAMES.map((name) => [name, paintOf(name)]),
) as Readonly<Record<PaintName, Paint>>;

export const DARKNESS = 'var(--miniature-darkness)';
export const LAMP = 'var(--miniature-lamp)';
