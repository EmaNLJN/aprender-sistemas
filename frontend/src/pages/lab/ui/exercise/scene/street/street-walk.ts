export interface Walk {
  readonly address: number;
  readonly size: number;
  // Somebody wanted to go further than the last address.
  readonly stopped: boolean;
}

export const SIZES = [16, 4096] as const;
export const STEPS = [1, 10, 1000] as const;
export const LAST_ADDRESS = 16383;

export const FIRST_WALK: Walk = { address: 4090, size: 4096, stopped: false };

export function walk({ address, size }: Walk, step: number): Walk {
  const next = address + step;
  return { address: Math.min(next, LAST_ADDRESS), size, stopped: next > LAST_ADDRESS };
}

export function storyOf({ address, size, stopped }: Walk, cell: 'casa' | 'casillero'): string {
  const page = Math.floor(address / size);
  const place = address % size;
  const name = cell === 'casa' ? `La casa ${address}` : `El casillero ${address}`;
  return `${stopped ? 'La memoria termina acá. ' : ''}${name}: página ${page}, lugar ${place}.`;
}
