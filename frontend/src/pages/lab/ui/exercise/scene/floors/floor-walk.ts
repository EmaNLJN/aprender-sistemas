interface Cell {
  readonly name: string;
  readonly text: string;
}

export interface Step {
  readonly story: string;
  readonly table: string;
  readonly cells: readonly Cell[];
  readonly chosen: number;
}

export interface Building {
  readonly picture: string;
  readonly addresses: readonly { readonly bits: number; readonly label: string }[];
  readonly floors: number;
  readonly walk: (address: number) => readonly Step[];
  readonly question: string;
}

const CUT = 'Por ahí no hay nada: el camino se corta.';
const FLOORS = ['Primer', 'Segundo', 'Tercer'] as const;

const TABLES = [
  [1, 0, 2, 0],
  [0, 3, 0, 0],
  [4, 0, 0, 0],
  [0, 0, 6, 8],
  [5, 0, 0, 0],
] as const;

function walkTables(address: number): readonly Step[] {
  const steps: Step[] = [];
  let table = 0;
  for (const [floor, name] of FLOORS.entries()) {
    const chosen = (address >> (8 - floor * 2)) & 3;
    const says = TABLES[table][chosen];
    const last = floor === FLOORS.length - 1;
    const then = last
      ? `Ése es el marco, y el lugar es el ${address & 15}.`
      : `Hay que seguir en la tabla ${says}.`;
    steps.push({
      story: `${name} piso, tabla ${table}: el renglón ${chosen} dice ${says}. ${says === 0 ? CUT : then}`,
      table: `Tabla ${table}`,
      cells: TABLES[table].map((value, row) => ({ name: `renglón ${row}`, text: String(value) })),
      chosen,
    });
    if (says === 0) break;
    table = says;
  }
  return steps;
}

export const RUST_BUILDING: Building = {
  picture: 'Un edificio de tres pisos, con una tabla de cuatro renglones en cada uno',
  floors: 3,
  addresses: [
    { bits: 0b00_01_10_0111, label: '00 01 10 0111' },
    { bits: 0b00_11_00_0000, label: '00 11 00 0000' },
    { bits: 0b10_00_11_0000, label: '10 00 11 0000' },
  ],
  walk: walkTables,
  question: '¿Qué tienen en común los caminos que se cortan?',
};

const BASE = 16;
const TABLES_IN_MEMORY: Readonly<Record<number, number>> = {
  16: 20,
  17: 0,
  18: 0,
  19: 24,
  20: 0,
  21: 48,
  22: 0,
  23: 0,
  24: 32,
  25: 0,
  26: 0,
  27: 0,
};

// The cells that are not a table hold a hundred more than their number, as in the exercise.
const read = (cell: number) => TABLES_IN_MEMORY[cell] ?? 100 + cell;

function reading(count: number, cell: number, meaning: string): Step {
  const first = cell - (cell % 4);
  const says = read(cell);
  return {
    story: `Lectura ${count}, casillero ${cell}: dice ${says}. ${says === 0 ? CUT : meaning}`,
    table: 'Memoria',
    cells: [0, 1, 2, 3].map((offset) => ({
      name: `casillero ${first + offset}`,
      text: String(read(first + offset)),
    })),
    chosen: cell - first,
  };
}

function readMemory(address: number): readonly Step[] {
  const upper = BASE + ((address >> 6) & 3);
  const steps = [reading(1, upper, 'Ahí empieza la otra tabla.')];
  if (read(upper) === 0) return steps;
  const lower = read(upper) + ((address >> 4) & 3);
  steps.push(reading(2, lower, 'Ahí empieza el marco.'));
  if (read(lower) === 0) return steps;
  return [...steps, reading(3, read(lower) + (address & 15), 'Ése es el dato.')];
}

export const GO_BUILDING: Building = {
  picture: 'Dos pisos con una tabla de cuatro renglones, y abajo, el marco donde está el dato',
  floors: 3,
  addresses: [
    { bits: 0b00_01_0011, label: '00 01 0011' },
    { bits: 0b01_00_0000, label: '01 00 0000' },
    { bits: 0b11_10_0000, label: '11 10 0000' },
  ],
  walk: readMemory,
  question: '¿Cuántas veces se leyó la memoria en cada una?',
};
