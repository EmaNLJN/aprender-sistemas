import { joinWithAnd } from '../../../../../../shared/lib/join-with-and';

export interface ReadingDay {
  readonly brought: readonly number[];
  readonly trips: number;
  readonly story: string;
}

export const FILE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export const FIRST_DAY: ReadingDay = {
  brought: [],
  trips: 0,
  story: 'El programa recién se abrió: sus diez páginas siguen en el disco.',
};

function arrivals(pages: readonly number[]): string {
  const names = pages.map((page) => `la ${page}`);
  if (names.length === 1) return `llega ${names[0]}`;
  return `llegan ${joinWithAnd(names)}`;
}

export function askForPage(day: ReadingDay, page: number, ahead: number): ReadingDay {
  if (day.brought.includes(page))
    return { ...day, story: `La página ${page} ya estaba: no hace falta ningún viaje.` };
  const load = FILE.filter((other) => other >= page && other < page + ahead);
  return {
    brought: [...new Set([...day.brought, ...load])],
    trips: day.trips + 1,
    story: `La página ${page} no estaba: un viaje al disco, y ${arrivals(load)}.`,
  };
}
