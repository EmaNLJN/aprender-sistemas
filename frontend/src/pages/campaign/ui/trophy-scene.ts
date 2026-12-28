import { PAINT, type Scene } from '../../../shared/ui/miniature';

export const trophyScene =
  (earned: boolean): Scene =>
  (stage) => {
    const paint = (name: 'lilac' | 'sun' | 'brick') => (earned ? PAINT[name] : PAINT.mist);
    stage.box([0, 0, 0], [2, 2, 0.5], paint('lilac'));
    stage.box([0.6, 0.6, 0.5], [0.8, 0.8, 0.9], paint('sun'));
    stage.box([0.3, 0.3, 1.4], [1.4, 1.4, 0.3], paint('sun'));
    stage.dome([1, 1, 1.7], 0.6, paint('brick'));
  };
