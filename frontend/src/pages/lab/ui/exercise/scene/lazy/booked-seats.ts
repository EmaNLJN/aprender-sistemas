export interface Booking {
  // The pages that already have a frame.
  readonly spent: readonly number[];
  readonly story: string;
}

const PAGE = 4096;
export const BOOKED = [0, 1, 2, 3, 4, 5] as const;
export const CELLS = [10, 4095, 4096, 12000, 20000] as const;

export const FIRST_BOOKING: Booking = {
  spent: [],
  story: 'El programa pidió la memoria, y todavía no escribió en ninguna casa.',
};

export function writeIn({ spent }: Booking, cell: number): Booking {
  const page = Math.floor(cell / PAGE);
  const place = `La casa ${cell} es de la página ${page}`;
  if (spent.includes(page)) return { spent, story: `${place}, que ya tenía marco.` };
  return {
    spent: [...spent, page],
    story: `${place}, que no tenía marco: el kernel le consigue uno.`,
  };
}
