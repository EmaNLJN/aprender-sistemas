interface Request {
  readonly number: number;
  readonly name: string;
}

interface Answer {
  readonly value: string;
  readonly meaning: string;
}

export interface Menu {
  readonly requests: readonly Request[];
  readonly data: readonly number[];
  readonly answer: (number: number, datum: number) => Answer;
}

export const TICKS = 500;
const PAGE = 4096;

export const RUST_MENU: Menu = {
  requests: [
    { number: 1, name: 'mostrar letras' },
    { number: 2, name: '¿cuántos tics?' },
    { number: 3, name: 'dormir' },
    { number: 9, name: '¿?' },
  ],
  data: [24, 5],
  answer: (number, datum) => {
    if (number === 1) return { value: `Some(${datum})`, meaning: `Se mostraron ${datum} letras.` };
    if (number === 2) return { value: `Some(${TICKS})`, meaning: `Pasaron ${TICKS} tics.` };
    if (number === 3)
      return {
        value: `Some(${TICKS + datum})`,
        meaning: `Se despierta en el tic ${TICKS + datum}.`,
      };
    return { value: 'None', meaning: 'Ese pedido no existe.' };
  },
};

export const GO_MENU: Menu = {
  requests: [
    { number: 1, name: 'mostrar letras' },
    { number: 2, name: '¿cuántos tics?' },
    { number: 3, name: 'pedir memoria' },
    { number: 9, name: '¿?' },
  ],
  data: [24, 4096, 5000],
  answer: (number, datum) => {
    if (number === 1) return { value: String(datum), meaning: `Se mostraron ${datum} letras.` };
    if (number === 2) return { value: String(TICKS), meaning: `Pasaron ${TICKS} tics.` };
    if (number === 3) {
      const pages = Math.ceil(datum / PAGE);
      const meaning = pages === 1 ? 'Hace falta 1 página.' : `Hacen falta ${pages} páginas.`;
      return { value: String(pages), meaning };
    }
    return { value: '-38', meaning: 'Eso no está en el menú.' };
  },
};
