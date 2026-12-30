import { PAINT, type Paint, type Scene, type Stage } from '../../../../../shared/ui/miniature';
import { FROM, PAGES } from '../../exercise/scene/drawers/price-range';
import { GREEN } from '../looks';

export const DRAWERS_VIEW = { origin: [250, 200], unit: 44, viewBox: '6 135 530 360' } as const;

const ROWS = 2;
const CARD = 0.85;
const ROOM = 3;
const LONG = ROOM * CARD + 0.2;

// Three places in a row, some of them with a card standing on it.
function drawer(
  stage: Stage,
  place: number,
  cards: readonly number[],
  { body, card }: { body: Paint; card: (value: number) => Paint },
): void {
  const x = Math.floor(place / ROWS) * (LONG + 0.4);
  const y = (place % ROWS) * 2.6;
  stage.box([x, y, 0], [LONG, 1.5, 0.7], body);
  stage.sign('left', [x + 0.3, y + 1.5, 0.18], String(place), 0.46);
  cards.forEach((value, index) => {
    const at = x + 0.12 + index * CARD;
    stage.box([at, y + 0.4, 0.7], [CARD - 0.08, 0.7, 0.85], card(value));
    stage.sign('left', [at + CARD / 2 - 0.04, y + 1.1, 0.95], String(value), 0.44);
  });
}

const ground = (stage: Stage) =>
  stage.island([-0.7, -0.7], [2 * LONG + 1.8, 6.2], PAINT.cream, 2.4);

export function cabinet(drawers: readonly (readonly number[])[]): Scene {
  return (stage) => {
    ground(stage);
    drawers.forEach((cards, place) =>
      drawer(stage, place, cards, { body: PAINT.sky, card: () => PAINT.paper }),
    );
    stage.person([3, 4.9, 0], 0.95, GREEN);
  };
}

// The page that is being read has another color, and so do the prices that were found.
export function pricePages(page: number, found: readonly number[]): Scene {
  return (stage) => {
    ground(stage);
    PAGES.forEach((prices, place) =>
      drawer(stage, place, prices, {
        body: place === page ? PAINT.sun : PAINT.sky,
        card: (price) =>
          found.includes(price) ? PAINT.mint : price < FROM ? PAINT.mist : PAINT.paper,
      }),
    );
    stage.person([3, 4.9, 0], 0.95, GREEN);
  };
}
