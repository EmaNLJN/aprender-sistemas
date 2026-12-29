export type Program = 'A' | 'B';

export interface Maps {
  readonly frames: Readonly<Record<Program, readonly number[]>>;
  readonly address: string;
  readonly question: string;
}

export interface Trip {
  readonly page: number;
  readonly left: number;
  readonly frame: number;
}

const PAGE = 4096;
export const ADDRESSES = [100, 4095, 4096, 5000] as const;
export const PROGRAMS: readonly Program[] = ['A', 'B'];

export const RUST_MAPS: Maps = {
  frames: { A: [7, 2], B: [4, 5] },
  address: 'casa',
  question: '¿Hay alguna casa que los dos encuentren en el mismo marco?',
};

export const GO_MAPS: Maps = {
  frames: { A: [3, 5], B: [3, 2] },
  address: 'dirección',
  question: '¿Con qué direcciones llegan los dos al mismo marco?',
};

export function travel(maps: Maps, program: Program, address: number): Trip {
  const page = Math.floor(address / PAGE);
  return { page, left: address % PAGE, frame: maps.frames[program][page] };
}

export function storyOf(maps: Maps, program: Program, address: number): string {
  const { page, left, frame } = travel(maps, program, address);
  return `Para el programa ${program}, la ${maps.address} ${address} está en su página ${page}, y sobran ${left}. Su mapa la manda al marco ${frame}.`;
}
