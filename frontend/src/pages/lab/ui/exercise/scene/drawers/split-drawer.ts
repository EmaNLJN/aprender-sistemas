export interface Cabinet {
  readonly drawers: readonly (readonly number[])[];
  readonly story: string;
}

const CAPACITY = 4;
export const CARDS = [10, 30, 40, 60, 80, 90] as const;

export const FIRST_CABINET: Cabinet = {
  drawers: [[20, 50, 70]],
  story: `Hay un cajón con tres fichas. En cada uno entran ${CAPACITY}.`,
};

export function keep({ drawers }: Cabinet, card: number): Cabinet {
  const place = Math.max(0, drawers.filter((cards) => cards[0] <= card).length - 1);
  if (drawers[place].includes(card))
    return { drawers, story: `La ${card} ya está guardada, en el cajón ${place}.` };
  const all = [...drawers[place], card].sort((one, other) => one - other);
  const replaceWith = (...cards: readonly (readonly number[])[]) => [
    ...drawers.slice(0, place),
    ...cards,
    ...drawers.slice(place + 1),
  ];
  if (all.length <= CAPACITY)
    return { drawers: replaceWith(all), story: `La ${card} entró en el cajón ${place}.` };
  const middle = Math.floor(all.length / 2);
  return {
    drawers: replaceWith(all.slice(0, middle), all.slice(middle)),
    story: `Con la ${card}, en el cajón ${place} habría ${all.length} fichas, y entran ${CAPACITY}: se partió en dos.`,
  };
}
