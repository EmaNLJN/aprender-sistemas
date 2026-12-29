export type Wish = 'leer' | 'escribir' | 'ejecutar';
export type Traveller = 'Un programa' | 'El kernel';

interface Paper {
  readonly name: string;
  readonly cable: number;
  readonly given: boolean;
}

interface Wire {
  readonly cable: number;
  readonly meaning: string;
}

export interface CustomsWords {
  readonly wishes: readonly Wish[];
  readonly papers: readonly Paper[];
  readonly wires: readonly Wire[];
  readonly picture: string;
  readonly pageLegend: string;
  readonly changed: string;
  readonly note: string;
}

export interface Access {
  readonly who: Traveller;
  readonly wish: Wish;
}

export const PRESENT = 1;
export const WRITABLE = 2;
export const FOR_PROGRAMS = 4;
export const NOT_EXECUTABLE = 8;

const PAPERS: readonly Paper[] = [
  { name: 'Está en la memoria', cable: PRESENT, given: true },
  { name: 'Se puede escribir', cable: WRITABLE, given: false },
  { name: 'Es para programas', cable: FOR_PROGRAMS, given: true },
];
const WIRES: readonly Wire[] = [
  { cable: 1, meaning: 'estaba' },
  { cable: 2, meaning: 'quería escribir' },
  { cable: 4, meaning: 'fue un programa' },
];

export const RUST_CUSTOMS: CustomsWords = {
  wishes: ['leer', 'escribir'],
  papers: PAPERS,
  wires: WIRES,
  picture: 'Una barrera, y alguien que quiere usar una página',
  pageLegend: 'La página',
  changed: 'Cambió la página: falta pedir.',
  note: 'Cambiá la página, y pedí otra vez.',
};

export const GO_CUSTOMS: CustomsWords = {
  wishes: ['leer', 'escribir', 'ejecutar'],
  papers: [...PAPERS, { name: 'Está prohibido ejecutarla', cable: NOT_EXECUTABLE, given: true }],
  wires: [...WIRES, { cable: 16, meaning: 'quería ejecutar' }],
  picture: 'Una aduana con su barrera, y alguien que quiere usar una página',
  pageLegend: 'Papeles de la página',
  changed: 'Cambiaron los papeles: falta pedir.',
  note: 'Cambiá los papeles de la página, y pedí otra vez.',
};

export function papersOf({ papers }: CustomsWords): number {
  return papers.reduce((row, { cable, given }) => (given ? row | cable : row), 0);
}

export function isAllowed(row: number, { who, wish }: Access): boolean {
  if ((row & PRESENT) === 0) return false;
  if (wish === 'escribir' && (row & WRITABLE) === 0) return false;
  if (who === 'Un programa' && (row & FOR_PROGRAMS) === 0) return false;
  return !(wish === 'ejecutar' && (row & NOT_EXECUTABLE) !== 0);
}

export function noteOf(row: number, { who, wish }: Access): number {
  return (
    (row & PRESENT) |
    (wish === 'escribir' ? 2 : 0) |
    (who === 'Un programa' ? 4 : 0) |
    (wish === 'ejecutar' ? 16 : 0)
  );
}
