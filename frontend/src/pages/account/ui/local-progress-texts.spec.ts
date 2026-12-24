import { describe, expect, it } from 'vitest';
import type { ImportQuestion } from '../../../features/progress-sync';
import { questionText, reasonText, writtenText } from './local-progress-texts';

const BUENOS_AIRES = 'America/Argentina/Buenos_Aires';
const FROM_BROWSER: ImportQuestion = {
  source: 'storage',
  summary: { solvedCount: 9, lastResultAt: '2026-10-04T00:22:37.290Z' },
  stage: 'offer',
};

describe('questionText', () => {
  const INTRO = 'Este navegador tiene progreso guardado sin cuenta';
  const OUTRO = 'Si es tuyo, lo sumamos a tu cuenta. Si no, queda como está.';
  const SINCE = 'La última ejecución fue el 3 de octubre de 2026.';
  const summed = (solvedCount: number, lastResultAt: string | null): string =>
    questionText({ ...FROM_BROWSER, summary: { solvedCount, lastResultAt } }, BUENOS_AIRES);
  const RAN = FROM_BROWSER.summary.lastResultAt;

  it('counts the solved ones and dates the last execution, which may have failed', () => {
    expect(summed(9, RAN)).toBe(`${INTRO}: 9 ejercicios resueltos. ${SINCE} ${OUTRO}`);
  });

  it('writes one exercise in singular and leaves out the date it does not have', () => {
    expect(summed(1, null)).toBe(`${INTRO}: 1 ejercicio resuelto. ${OUTRO}`);
  });

  it('says that nothing is solved yet, with the date of the last execution if there is one', () => {
    expect(summed(0, RAN)).toBe(`${INTRO}. Ningún ejercicio resuelto todavía. ${SINCE} ${OUTRO}`);
    expect(summed(0, null)).toBe(`${INTRO}. Ningún ejercicio resuelto todavía. ${OUTRO}`);
  });

  it('asks to confirm, without the reason, when the server wants it (FR-065)', () => {
    expect(questionText({ ...FROM_BROWSER, stage: 'confirm' }, BUENOS_AIRES)).toBe(
      'Antes de sumarlo necesitamos que lo confirmes. Si este progreso es tuyo, lo sumamos a tu cuenta. Si no, queda como está.',
    );
  });

  it('says that a file is not imported when the answer to confirm it is no', () => {
    const fromFile: ImportQuestion = { ...FROM_BROWSER, source: 'export', stage: 'confirm' };
    expect(questionText(fromFile, BUENOS_AIRES)).toBe(
      'Antes de sumarlo necesitamos que lo confirmes. Si este progreso es tuyo, lo sumamos a tu cuenta. Si no, no se importa.',
    );
  });
});

describe('writtenText', () => {
  it('names what was written in each of the twelve areas of the contract', () => {
    expect(
      writtenText({
        exercises: 11,
        drafts: 11,
        attempts: 11,
        campaignSeals: 9,
        campaignCheckpoints: 1,
        workshops: 1,
        workshopObjectives: 3,
        workshopSteps: 1,
        routeMarks: 4,
        routeQuiz: 1,
        routeNotes: 1,
        preferences: 1,
      }),
    ).toBe(
      'Guardamos 11 ejercicios, 11 borradores, 11 intentos, 9 sellos de campaña, 1 punto de control de campaña, 1 taller, 3 objetivos de taller, 1 paso de taller, 4 marcas del recorrido, 1 respuesta del recorrido, 1 nota y 1 preferencia.',
    );
  });

  it('follows the order of the areas and leaves out the zeros', () => {
    expect(writtenText({ routeNotes: 2, drafts: 0, exercises: 1 })).toBe(
      'Guardamos 1 ejercicio y 2 notas.',
    );
  });

  it('does not say the account had everything when some data was left out or kept', () => {
    expect(writtenText({ exercises: 0 }, true)).toBe('No hubo nada nuevo para guardar.');
    expect(writtenText({ exercises: 1 }, true)).toBe('Guardamos 1 ejercicio.');
  });

  it('says the account already had everything when nothing was written', () => {
    expect(writtenText({ exercises: 0, routeMarks: 0 })).toBe(
      'Tu cuenta ya tenía todo lo que traía este progreso.',
    );
  });
});

describe('reasonText', () => {
  it('says each reason of the contract in words', () => {
    expect(
      ['date_out_of_range', 'newer_value_kept', 'replacement_character'].map(reasonText),
    ).toEqual([
      'la fecha está fuera de rango',
      'tu cuenta tenía un valor más nuevo',
      'tenía caracteres que no se podían leer',
    ]);
  });

  it('says that this version does not recognize what only the browser left out', () => {
    expect(reasonText('not_recognized')).toBe('esta versión del taller no lo reconoce');
  });

  it('shows a reason it does not know as it came', () => {
    expect(reasonText('otro_motivo')).toBe('otro_motivo');
  });
});
