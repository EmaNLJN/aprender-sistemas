import { counted } from '../../../../../../shared/lib/counted';

export interface Trip {
  readonly wanted: number;
  readonly at: number;
  readonly line: number;
  readonly stops: number;
  readonly over: boolean;
  readonly story: string;
}

export const STATIONS = [0, 4, 9, 15, 22, 30, 37, 41] as const;
// How many lines stop at each one, counting from the line 1, which stops at all of them.
export const LINES = [3, 1, 2, 1, 3, 1, 1, 2] as const;
export const WANTED = [41, 30, 20] as const;

export const startTrip = (wanted: number): Trip => ({
  wanted,
  at: 0,
  line: 3,
  stops: 0,
  over: false,
  story: `Salís de la 0 en la línea 3, y vas a la ${wanted}.`,
});

const howMany = (stops: number) => counted(stops, 'parada', 'paradas');

export function travel(trip: Trip): Trip {
  const { wanted, at, line, stops } = trip;
  const next = STATIONS.findIndex(
    (station, place) => place > at && station <= wanted && LINES[place] >= line,
  );
  if (next !== -1) {
    const station = STATIONS[next];
    const arrived = station === wanted;
    const stopped = { ...trip, at: next, stops: stops + 1, over: arrived };
    return {
      ...stopped,
      story: arrived
        ? `La línea ${line} para en la ${station}: llegaste. ${stops === 0 ? 'Fue' : 'Fueron'} ${howMany(stops + 1)}.`
        : `La línea ${line} para en la ${station}, que no se pasa: te detenés ahí.`,
    };
  }
  const nothing = `La línea ${line} no tiene otra parada hasta la ${wanted}`;
  if (line === 1)
    return {
      ...trip,
      over: true,
      story: `${nothing}. No hay estación ${wanted}: quedaste en la ${STATIONS[at]}, con ${howMany(stops)}.`,
    };
  return { ...trip, line: line - 1, story: `${nothing}: cambiás a la ${line - 1}.` };
}
