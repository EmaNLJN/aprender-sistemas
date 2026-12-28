// The models draw with their own palette, which only admits literal colours. These are the night
// paints that stand for it: the captions of the models keep naming the right colours.
const PAINT_BY_MODEL_COLOR: Readonly<Record<string, string>> = {
  '#14271f': 'var(--paint-night-right)',
  '#eeeae1': 'var(--paint-night-right)',
  '#f3efdb': 'var(--paint-paper-top)',
  '#252c27': 'var(--paint-paper-top)',
  '#355044': 'var(--paint-night-top)',
  '#779286': 'var(--paint-lilac-left)',
  '#edb566': 'var(--paint-sun-left)',
  '#81d9a1': 'var(--paint-mint-left)',
  '#f08c85': 'var(--paint-brick-top)',
  '#83c5e5': 'var(--paint-sky-left)',
  '#203b2e': 'var(--paint-night-left)',
  '#264237': 'var(--paint-night-left)',
  '#85634c': 'var(--paint-brick-right)',
  '#2a503d': 'var(--paint-night-top)',
  '#1b3327': 'var(--paint-night-left)',
};

export const paintFor = (color: string): string =>
  PAINT_BY_MODEL_COLOR[color.toLowerCase()] ?? color;
