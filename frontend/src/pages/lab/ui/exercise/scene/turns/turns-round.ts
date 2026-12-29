export type ProgramState = 'listo' | 'corriendo' | 'esperando';

// What a program waits for. Go uses another word: its exercise asks what happens with a key.
export interface RoundWords {
  readonly one: string;
  readonly the: string;
}

export const RUST_ROUND: RoundWords = { one: 'una tecla', the: 'la tecla' };
export const GO_ROUND: RoundWords = { one: 'un archivo', the: 'el archivo' };

export interface RoundState {
  readonly programs: readonly ProgramState[];
  // The program that had the processor last, even while the processor sleeps.
  readonly last: number;
  // The ones that wait, in the order they asked.
  readonly queue: readonly number[];
  readonly story: string;
}

export const FIRST_ROUND: RoundState = {
  programs: ['corriendo', 'listo', 'listo', 'listo'],
  last: 0,
  queue: [],
  story: 'Corre el 0. A los otros tres sólo les falta que les toque.',
};

function nextReady(programs: readonly ProgramState[], last: number): number | null {
  for (let step = 1; step <= programs.length; step += 1) {
    const candidate = (last + step) % programs.length;
    if (programs[candidate] === 'listo') return candidate;
  }
  return null;
}

function put(
  programs: readonly ProgramState[],
  index: number,
  state: ProgramState,
): readonly ProgramState[] {
  return programs.map((current, place) => (place === index ? state : current));
}

export function tick(round: RoundState): RoundState {
  const running = round.programs.indexOf('corriendo');
  if (running < 0)
    return { ...round, story: 'Sonó el reloj, y no hay ninguno listo: sigue durmiendo.' };
  const waiting = put(round.programs, running, 'listo');
  // The one that was running is ready now, so there is always somebody.
  const next = nextReady(waiting, running) ?? running;
  const turn =
    next === running
      ? `no hay otro listo, así que sigue el ${next}.`
      : `al ${running} se le terminó el turno, y le toca al ${next}.`;
  return {
    ...round,
    programs: put(waiting, next, 'corriendo'),
    last: next,
    story: `Sonó el reloj: ${turn}`,
  };
}

export function askFor({ one }: RoundWords, round: RoundState): RoundState {
  const running = round.programs.indexOf('corriendo');
  if (running < 0) return { ...round, story: 'No corre nadie, así que nadie puede pedir.' };
  const programs = put(round.programs, running, 'esperando');
  const queue = [...round.queue, running];
  const next = nextReady(programs, running);
  const asked = `El ${running} pidió ${one} y se puso a esperar.`;
  if (next === null) {
    const story = `${asked} No queda ninguno listo: el procesador duerme.`;
    return { programs, last: running, queue, story };
  }
  return {
    programs: put(programs, next, 'corriendo'),
    last: next,
    queue,
    story: `${asked} Le toca al ${next}.`,
  };
}

export function arrive({ one, the }: RoundWords, round: RoundState): RoundState {
  if (round.queue.length === 0) return { ...round, story: `Nadie esperaba ${one}.` };
  const [first, ...queue] = round.queue;
  const arrived = `Llegó ${the} del ${first}: queda listo`;
  const asleep = !round.programs.includes('corriendo');
  return {
    programs: put(round.programs, first, asleep ? 'corriendo' : 'listo'),
    last: asleep ? first : round.last,
    queue,
    story: asleep
      ? `${arrived} y, como no corre nadie, le toca.`
      : `${arrived}. Sólo le falta que le toque.`,
  };
}
