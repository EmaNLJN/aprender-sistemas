import { PAINT, type PersonLook, type Stage } from '../../../../shared/ui/miniature';

export const RED: PersonLook = { coat: PAINT.brick };
export const GREEN: PersonLook = { coat: PAINT.leaf, skin: '#c98d63', hair: '#231815' };
export const BLUE: PersonLook = { coat: PAINT.sky, skin: '#f0bd95', hair: '#a34a1f' };
export const YELLOW: PersonLook = { coat: PAINT.sun, skin: '#8a5a3c', hair: '#1b1412' };
export const PURPLE: PersonLook = { coat: PAINT.lilac, hair: '#e9e2d8', bag: PAINT.brick.left };

export const FLAG_RED = PAINT.brick.left;
export const FLAG_GOLD = PAINT.sun.right;

// Most of the buildings stand on this ground.
export function ground(stage: Stage, paint = PAINT.cream): void {
  stage.island([-0.7, -0.7], [6.4, 5.2], paint, 2);
}
