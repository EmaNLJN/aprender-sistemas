export interface Guessing {
  readonly secret: number;
  readonly from: number;
  readonly to: number;
  readonly said: number | null;
  readonly attempts: number;
  readonly story: string;
}

export const SECRETS = [68, 57, 91] as const;
const HIGHEST = 100;

export const startGame = (secret: number): Guessing => ({
  secret,
  from: 1,
  to: HIGHEST,
  said: null,
  attempts: 0,
  story: `El secreto es el ${secret}. Hacé de cuenta que no lo sabés.`,
});

export const isFound = ({ said, secret }: Guessing) => said === secret;

export function say(game: Guessing, way: 'middle' | 'first'): Guessing {
  if (isFound(game))
    return { ...game, story: 'Ya lo adivinaste. Elegí otro secreto, o empezá de nuevo.' };
  const { secret, from, to } = game;
  const said = way === 'middle' ? Math.floor((from + to) / 2) : from;
  const attempts = game.attempts + 1;
  if (said === secret)
    return {
      ...game,
      from: said,
      to: said,
      said,
      attempts,
      story: `Dijiste el ${said}: ese. Lo adivinaste en el intento ${attempts}.`,
    };
  const range = said < secret ? { from: said + 1, to } : { from, to: said - 1 };
  const left = range.to - range.from + 1;
  const rest =
    left === 1
      ? `Queda sólo el ${range.from}.`
      : `Quedan del ${range.from} al ${range.to}, son ${left}.`;
  return {
    ...game,
    ...range,
    said,
    attempts,
    story: `Dijiste el ${said}: más ${said < secret ? 'alto' : 'bajo'}. ${rest}`,
  };
}
