import {
  LAMP,
  PAINT,
  type Paint,
  type Scene,
  type Spot,
  type Stage,
} from '../../../../../shared/ui/miniature';
import type { Deal } from '../../exercise/scene/owners/one-owner';
import { NUMBERS } from '../../exercise/scene/owners/one-owner';

export const OWNERS_VIEW = { origin: [250, 200], unit: 44, viewBox: '-2 99 618 447' } as const;

interface CardsPicture {
  readonly recipe: readonly number[];
  readonly fresh: readonly number[] | null;
  readonly shared: boolean;
}

const CARD = { width: 2.6, height: 1.5 } as const;
const FIRST: Spot = [0, 0.2, 0];
const SECOND: Spot = [0, 3.6, 0];
const SHELF: Spot = [4.4, 0.2, 0];

// A sign on two feet, with the name of a variable. Without a card it is only an empty frame.
function card(stage: Stage, [x, y, z]: Spot, name: string, paint: Paint): void {
  stage.box([x + 0.2, y, z], [0.14, 0.14, 0.8], PAINT.night);
  stage.box([x + CARD.width - 0.34, y, z], [0.14, 0.14, 0.8], PAINT.night);
  stage.box([x, y - 0.05, z + 0.7], [CARD.width, 0.24, CARD.height], paint);
  stage.sign('left', [x + CARD.width / 2, y + 0.19, z + 1.2], name, 0.62);
}

function places(stage: Stage, [x, y, z]: Spot, numbers: readonly number[], paint: Paint): void {
  numbers.forEach((value, index) => {
    const at = x + index * 1.15;
    stage.box([at, y, z], [1.05, 1.1, 1], paint);
    stage.sign('left', [at + 0.52, y + 1.1, z + 0.26], String(value), 0.66);
  });
}

// A beam of light, from a card to the place where it leads. Each end is given by its lower corner.
function beam(stage: Stage, [fromX, fromY, fromZ]: Spot, [toX, toY, toZ]: Spot): void {
  stage.face(
    [
      [fromX, fromY, fromZ],
      [toX, toY, toZ],
      [toX, toY, toZ + 0.4],
      [fromX, fromY, fromZ + 0.4],
    ],
    LAMP,
    { opacity: 0.9 },
  );
}

const ground = (stage: Stage) => stage.island([-0.7, -0.7], [9.4, 6.4], PAINT.mint, 2.4);
const ofFirst: Spot = [FIRST[0] + CARD.width, FIRST[1] + 0.1, 1.2];
const ofSecond: Spot = [SECOND[0] + CARD.width, SECOND[1] + 0.1, 1.2];
const shelf: Spot = [SHELF[0], SHELF[1] + 0.5, 0.35];

// A list with a single owner: the card is in one hand or in the other, never in both.
export function oneOwner(deal: Deal): Scene {
  return (stage) => {
    ground(stage);
    beam(stage, deal === 'moved' ? ofSecond : ofFirst, shelf);
    card(stage, FIRST, 'lista', deal === 'moved' ? PAINT.mist : PAINT.sun);
    if (deal === 'lent') beam(stage, [1.3, FIRST[1] + 0.2, 0.2], [1.3, SECOND[1], 0.9]);
    places(stage, SHELF, NUMBERS, PAINT.sky);
    const paint = { none: PAINT.mist, moved: PAINT.sun, lent: PAINT.paper }[deal];
    card(stage, SECOND, 'otra', paint);
  };
}

// Two cards. They may lead to the same places, or each one to its own.
export function twoCards({ recipe, fresh, shared }: CardsPicture): Scene {
  const own: Spot = [SHELF[0], SECOND[1] - 0.4, 0];
  return (stage) => {
    ground(stage);
    beam(stage, ofFirst, shelf);
    if (fresh !== null) beam(stage, ofSecond, shared ? shelf : [own[0], own[1] + 0.5, 0.35]);
    card(stage, FIRST, 'receta', PAINT.sun);
    places(stage, SHELF, recipe, PAINT.sky);
    card(stage, SECOND, 'nueva', fresh === null ? PAINT.mist : PAINT.sun);
    if (fresh !== null && !shared) places(stage, own, fresh, PAINT.rose);
  };
}
