export type Name = 'lista' | 'otra';
export type Deal = 'none' | 'moved' | 'lent';

export interface Ownership {
  readonly deal: Deal;
  readonly story: string;
}

const PLACE = 'casa 100';
const BOOKS = '3, 8 y 5';
export const NUMBERS = [3, 8, 5] as const;

export const FIRST_OWNER: Ownership = {
  deal: 'none',
  story: 'lista tiene una ficha: dice que sus números empiezan en la casa 100, y que son 3.',
};

export function give(state: Ownership, deal: 'moved' | 'lent'): Ownership {
  if (state.deal === 'moved')
    return { ...state, story: 'lista ya no tiene la ficha: no puede darla ni prestarla.' };
  return {
    deal,
    story:
      deal === 'moved'
        ? 'La ficha pasó a otra. Los números siguen en el mismo lugar: no se copió ninguno.'
        : 'otra tiene la lista prestada. lista sigue siendo la dueña.',
  };
}

export function use(state: Ownership, name: Name): Ownership {
  const visit = `${name} va a la ${PLACE}, y encuentra ${BOOKS}.`;
  if (name === 'lista')
    return {
      ...state,
      story: state.deal === 'moved' ? 'lista ya no tiene la ficha: Rust no te deja usarla.' : visit,
    };
  if (state.deal === 'none') return { ...state, story: 'otra todavía no existe.' };
  return {
    ...state,
    story:
      state.deal === 'moved' ? visit : `otra mira la lista que le prestaron, y encuentra ${BOOKS}.`,
  };
}

// Who has the card, and so owns the numbers.
export const ownerOf = ({ deal }: Ownership): Name => (deal === 'moved' ? 'otra' : 'lista');

export function cardOf({ deal }: Ownership, name: Name): string {
  const card = `${PLACE}, ${NUMBERS.length} números`;
  if (name === 'lista') return deal === 'moved' ? 'ya no es suya' : card;
  return { none: 'todavía no existe', moved: card, lent: 'prestada, de lista' }[deal];
}
