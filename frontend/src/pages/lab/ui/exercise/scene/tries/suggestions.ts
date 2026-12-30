import { joinWithAnd } from '../../../../../../shared/lib/join-with-and';

export interface Typing {
  readonly typed: string;
  readonly story: string;
}

export const PRODUCTS = ['tarta', 'taza', 'tela', 'telar', 'tele'] as const;
export const KEYS = ['t', 'a', 'e', 'l', 'r', 'z'] as const;

const offered = (typed: string) => PRODUCTS.filter((product) => product.startsWith(typed));

function offer(typed: string): Typing {
  const products = offered(typed);
  const names = joinWithAnd(products);
  return {
    typed,
    story:
      typed === ''
        ? `Todavía no hay nada escrito. Puede ofrecer ${products.length}: ${names}.`
        : `Con «${typed}» puede ofrecer ${products.length}: ${names}.`,
  };
}

export const NOTHING_TYPED = offer('');

export function type({ typed }: Typing, letter: string): Typing {
  const next = typed + letter;
  if (offered(next).length > 0) return offer(next);
  return {
    typed,
    story: `Ninguna palabra empieza con «${next}»: no hay camino por ahí.`,
  };
}

export const erase = ({ typed }: Typing): Typing =>
  typed === '' ? { typed, story: 'No hay nada para borrar.' } : offer(typed.slice(0, -1));
