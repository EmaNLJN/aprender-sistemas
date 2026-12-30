import { joinWithAnd } from '../../../../../../shared/lib/join-with-and';

export type Registers = readonly number[];

export interface BellState {
  readonly registers: Registers;
  readonly sheet: Registers | null;
  readonly answered: boolean;
  readonly finished: boolean;
  readonly story: string;
}

export const BELL = 33;
const OF_THE_PROGRAM: Registers = [50, 60, 70, 80];

export const RINGING: BellState = {
  registers: OF_THE_PROGRAM,
  sheet: null,
  answered: false,
  finished: false,
  story: `El programa dejó sus números en los registros. ¡Suena el timbre ${BELL}!`,
};

const listed = (numbers: Registers) => joinWithAnd(numbers.map(String));

export function writeDown(state: BellState): BellState {
  return {
    ...state,
    sheet: state.registers,
    story: `Anotaste en la ficha ${listed(state.registers)}.`,
  };
}

export function answerBell(state: BellState): BellState {
  if (state.answered) return { ...state, story: `El timbre ${BELL} ya está atendido.` };
  return {
    ...state,
    registers: [BELL, BELL, BELL + BELL, 0],
    answered: true,
    story: `El timbre ${BELL} está atendido. Para hacerlo se usaron los cuatro registros.`,
  };
}

export function putBack(state: BellState): BellState {
  if (state.sheet === null)
    return { ...state, story: 'La ficha está vacía: no hay nada para volver a poner.' };
  return {
    ...state,
    registers: state.sheet,
    story: `En los registros quedó lo de la ficha: ${listed(state.sheet)}.`,
  };
}

export function goOn(state: BellState): BellState {
  if (!state.answered) return { ...state, story: `Todavía no: el timbre ${BELL} sigue sonando.` };
  const intact = state.registers.every((value, index) => value === OF_THE_PROGRAM[index]);
  return {
    ...state,
    finished: true,
    story: intact
      ? 'El programa siguió con sus números, y ni se enteró.'
      : 'El programa siguió con números que no eran los suyos.',
  };
}
