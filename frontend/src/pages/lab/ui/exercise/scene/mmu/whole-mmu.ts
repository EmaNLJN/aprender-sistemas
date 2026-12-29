export type Wish = 'leer' | 'escribir';
export type Station = 'recuerdos' | 'mapa' | 'kernel' | 'permisos';

interface Row {
  readonly frame: number;
  readonly rights: number;
}

interface Remembered extends Row {
  readonly page: number;
}

interface Stop {
  readonly text: string;
  readonly good: boolean;
}

export interface Computer {
  // One map per program. The rights are 1 if it is there, 2 to write and 4 for programs.
  readonly promised: readonly (readonly number[])[];
  readonly maps: readonly (readonly (Row | null)[])[];
  readonly free: readonly number[];
  readonly remember: (known: readonly Remembered[], row: Remembered) => readonly Remembered[];
  readonly question: string;
}

export interface Request {
  readonly page: number;
  readonly wish: Wish;
}

export interface MmuState extends Request {
  readonly program: number;
  readonly maps: Computer['maps'];
  readonly known: readonly Remembered[];
  readonly free: readonly number[];
  readonly walks: number;
  readonly stops: Readonly<Partial<Record<Station, Stop>>>;
  readonly story: string;
}

export const STATIONS: readonly Station[] = ['recuerdos', 'mapa', 'kernel', 'permisos'];
const WRITE = 2;
const FOR_PROGRAMS = 4;
const CLOSE = 'habría que cerrar el programa.';

// Two places that are used by turns: with both taken, the one that was noted first is erased.
const ROOM = 2;

export const RUST_COMPUTER: Computer = {
  promised: [[7, 5, 7, 0, 0]],
  maps: [[null, null, null, null, { frame: 0, rights: 3 }]],
  free: [6, 3, 5],
  remember: (known, row) => [...known, row].slice(-ROOM),
  question: 'Pedí dos veces lo mismo. ¿Qué cambia?',
};

export const GO_COMPUTER: Computer = {
  promised: [
    [7, 0, 7],
    [7, 5, 5],
  ],
  maps: [
    [null, null, { frame: 1, rights: 7 }],
    [null, null, { frame: 1, rights: 5 }],
  ],
  free: [4, 2, 6],
  remember: (known, row) => [...known, row],
  question: 'Pedí lo mismo desde los dos programas. ¿Van al mismo marco?',
};

export function switchOn({ maps, free }: Computer): MmuState {
  return {
    program: 0,
    page: 0,
    wish: 'leer',
    maps,
    known: [],
    free,
    walks: 0,
    stops: {},
    story: 'La computadora recién se prendió: la MMU no se acuerda de nada.',
  };
}

const nameOf = ({ page, wish }: Request) => `Página ${page}, ${wish}`;

// The answer to the last request says nothing about another one.
export function choose(state: MmuState, change: Partial<Request>): MmuState {
  const next = { ...state, ...change, stops: {} };
  return { ...next, story: `${nameOf(next)}: falta pedirla.` };
}

export function changeProgram(state: MmuState, program: number): MmuState {
  if (program === state.program)
    return {
      ...state,
      stops: {},
      story: `El programa ${program} ya estaba: no hace falta olvidar nada.`,
    };
  return {
    ...state,
    program,
    known: [],
    stops: {},
    story: `Pasó al programa ${program}: cambia el mapa, y los recuerdos empiezan de cero.`,
  };
}

function checkRights({ rights }: Row, wish: Wish): { stop: Stop; story: string } {
  if ((rights & FOR_PROGRAMS) === 0)
    return { stop: { text: 'es del kernel', good: false }, story: `Es del kernel: ${CLOSE}` };
  if (wish === 'escribir' && (rights & WRITE) === 0)
    return { stop: { text: 'sólo leer', good: false }, story: `Es sólo para leer: ${CLOSE}` };
  return { stop: { text: 'pasa', good: true }, story: 'Los permisos alcanzan: pasa.' };
}

function recall(state: MmuState, row: Row): MmuState {
  const { stop, story } = checkRights(row, state.wish);
  return {
    ...state,
    stops: { recuerdos: { text: `marco ${row.frame}`, good: true }, permisos: stop },
    story: `${nameOf(state)}: la MMU se acordaba del marco ${row.frame}. ${story}`,
  };
}

const MISSING: Stop = { text: 'no estaba', good: false };

function walkMap(computer: Computer, state: MmuState): MmuState {
  const { program, page, wish, maps, known, free } = state;
  const walks = state.walks + 1;
  const walked = `${nameOf(state)}: la MMU no se acordaba, y caminó el mapa.`;
  const present = maps[program][page];
  const rights = computer.promised[program][page];
  if (present === null && rights === 0)
    return {
      ...state,
      walks,
      stops: { recuerdos: MISSING, mapa: MISSING, kernel: { text: 'no era suya', good: false } },
      story: `${walked} La página no estaba, y nadie se la había prometido: ${CLOSE}`,
    };
  const row = present ?? { frame: free[0], rights };
  const { stop, story } = checkRights(row, wish);
  const found: Stop = { text: `marco ${row.frame}`, good: true };
  const arrived = present
    ? `La página estaba, en el marco ${row.frame}.`
    : `La página no estaba, y el kernel le consiguió el marco ${row.frame}.`;
  return {
    ...state,
    walks,
    maps: maps.map((map, owner) =>
      owner === program ? map.map((old, index) => (index === page ? row : old)) : map,
    ),
    known: computer.remember(known, { ...row, page }),
    free: present ? free : free.slice(1),
    stops: {
      recuerdos: MISSING,
      ...(present ? { mapa: found } : { mapa: MISSING, kernel: found }),
      permisos: stop,
    },
    story: `${walked} ${arrived} ${story}`,
  };
}

export function ask(computer: Computer, state: MmuState): MmuState {
  const row = state.known.find(({ page }) => page === state.page);
  return row ? recall(state, row) : walkMap(computer, state);
}
