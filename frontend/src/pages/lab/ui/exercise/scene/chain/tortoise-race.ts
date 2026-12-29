export interface Race {
  // The song that comes after the last one, or nothing if the list ends there.
  readonly back: number | null;
  readonly tortoise: number;
  readonly hare: number | null;
  readonly steps: number;
  readonly over: boolean;
  readonly story: string;
}

export const SONGS = [1, 2, 3, 4, 5, 6] as const;
const LAST = SONGS.length;

export const startRace = (back: number | null): Race => ({
  back,
  tortoise: 1,
  hare: 1,
  steps: 0,
  over: false,
  story: 'La tortuga y la liebre salen de la 1.',
});

export function step(race: Race): Race {
  const { back, steps } = race;
  const next = (song: number | null) => (song === LAST ? back : song === null ? null : song + 1);
  const tortoise = next(race.tortoise) ?? race.tortoise;
  const hare = next(next(race.hare));
  const walked = { ...race, tortoise, hare, steps: steps + 1 };
  if (hare === null)
    return {
      ...walked,
      over: true,
      story: `Después de la ${LAST} no viene ninguna: la liebre llegó al final. La lista termina.`,
    };
  if (hare === tortoise)
    return {
      ...walked,
      over: true,
      story: `Las dos están en la ${hare}: la lista da vueltas.`,
    };
  return { ...walked, story: `La tortuga está en la ${tortoise}, y la liebre, en la ${hare}.` };
}
