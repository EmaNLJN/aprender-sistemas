export interface Frame {
  readonly page: number;
  // The number of the use when it was last needed.
  readonly lastUse: number;
}

type Choose = (frames: readonly Frame[], future: readonly number[]) => number;

export interface LeavingRule {
  readonly choose: Choose;
  readonly comparison: (trips: number) => string;
  readonly showsFuture: boolean;
  readonly question: string;
}

export interface MemoryDay {
  readonly frames: readonly Frame[];
  readonly used: number;
  readonly trips: number;
  readonly waiting: boolean;
  readonly story: string;
}

export const ROOM = 3;
export const USES = [1, 2, 3, 1, 4, 1, 2, 5, 1, 2, 4] as const;

export const isOver = ({ used }: MemoryDay) => used === USES.length;

export const RUST_LEAVING: LeavingRule = {
  choose: (frames) =>
    frames.reduce((best, { lastUse }, place) => (lastUse < frames[best].lastUse ? place : best), 0),
  comparison: (trips) => `Sacando siempre a la que hace más que no se usa, son ${trips}.`,
  showsFuture: false,
  question: 'Entran tres páginas. ¿Con cuántos viajes te arreglás?',
};

const waitOf = (page: number, future: readonly number[]) =>
  future.includes(page) ? future.indexOf(page) : future.length;

export const GO_LEAVING: LeavingRule = {
  choose: (frames, future) =>
    frames.reduce(
      (best, { page }, place) =>
        waitOf(page, future) > waitOf(frames[best].page, future) ? place : best,
      0,
    ),
  comparison: (trips) => `La manera perfecta hace ${trips}.`,
  showsFuture: true,
  question: 'Entran tres páginas, y ves lo que viene. ¿Con cuántos viajes te arreglás?',
};

export function tripsOf(uses: readonly number[], choose: Choose): number {
  const frames: Frame[] = [];
  let trips = 0;
  uses.forEach((page, use) => {
    const known = frames.findIndex((frame) => frame.page === page);
    if (known === -1) trips += 1;
    const full = frames.length === ROOM ? choose(frames, uses.slice(use)) : frames.length;
    frames[known === -1 ? full : known] = { page, lastUse: use };
  });
  return trips;
}

export const FIRST_USE: MemoryDay = {
  frames: [],
  used: 0,
  trips: 0,
  waiting: false,
  story: 'Los tres marcos están vacíos.',
};

function settle(rule: LeavingRule, day: MemoryDay): MemoryDay {
  if (!isOver(day)) return day;
  const end = `Fueron ${day.trips} viajes al disco. ${rule.comparison(tripsOf(USES, rule.choose))}`;
  return { ...day, story: `${day.story} ${end}` };
}

export function bringNext(rule: LeavingRule, day: MemoryDay): MemoryDay {
  const { frames, used, trips, waiting } = day;
  const page = USES[used];
  if (waiting) return { ...day, story: `Primero hay que hacerle lugar a la ${page}.` };
  const there = frames.some((frame) => frame.page === page);
  if (there)
    return settle(rule, {
      ...day,
      frames: frames.map((frame) => (frame.page === page ? { page, lastUse: used } : frame)),
      used: used + 1,
      story: `Usó la ${page}, que ya estaba.`,
    });
  if (frames.length === ROOM)
    return {
      ...day,
      waiting: true,
      story: `Hace falta la ${page}, y no hay lugar. ¿A quién sacás?`,
    };
  return settle(rule, {
    ...day,
    frames: [...frames, { page, lastUse: used }],
    used: used + 1,
    trips: trips + 1,
    story: `Usó la ${page}. No estaba: un viaje al disco.`,
  });
}

export function takeOut(rule: LeavingRule, day: MemoryDay, place: number): MemoryDay {
  const { frames, used, trips, waiting } = day;
  if (!waiting)
    return {
      ...day,
      story: `${isOver(day) ? 'Ya terminó: no' : 'Todavía no'} hace falta sacar a nadie.`,
    };
  const page = USES[used];
  return settle(rule, {
    frames: frames.map((frame, index) => (index === place ? { page, lastUse: used } : frame)),
    used: used + 1,
    trips: trips + 1,
    waiting: false,
    story: `Salió la ${frames[place].page}, y entró la ${page}: un viaje al disco.`,
  });
}
