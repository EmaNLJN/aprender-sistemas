import type { ImportQuestion, ImportReport } from '../../../features/progress-sync';

export const QUESTION_TITLE = '¿Este progreso es tuyo?';
export const ANSWER_YES = 'Sí, es mío';
export const ANSWER_NO = 'No es mío';
export const IMPORTING = 'Sumando tu progreso…';
export const UNDERSTOOD = 'Entendido';
export const IMPORT_DONE = 'Listo: sumamos este progreso a tu cuenta.';
export const NOTHING_WRITTEN = 'Tu cuenta ya tenía todo lo que traía este progreso.';
export const OMITTED_HEADING = 'No se guardaron estos datos:';
export const REPLACED_HEADING =
  'Estos textos tenían caracteres que no se podían leer, y los reemplazamos:';
export const CONFLICTS_HEADING =
  'En estos datos, tu cuenta ya tenía algo más nuevo, y lo conservamos:';
export const ASKED_AGAIN = 'Te lo volvemos a preguntar la próxima vez que abras el taller.';

export const questionText: (question: ImportQuestion, timeZone?: string) => string = () => {
  throw new Error('not implemented');
};

export const writtenText: (written: ImportReport['written']) => string = () => {
  throw new Error('not implemented');
};

export const reasonText: (reason: string) => string = () => {
  throw new Error('not implemented');
};
