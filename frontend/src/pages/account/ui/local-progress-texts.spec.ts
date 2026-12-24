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
  it('writes the summary of the browser with the count and the day of the last result', () => {
    expect(questionText(FROM_BROWSER, BUENOS_AIRES)).toBe(
      'Este navegador tiene progreso guardado sin cuenta: 9 ejercicios resueltos, el último el 3 de octubre de 2026. Si es tuyo, lo sumamos a tu cuenta. Si no, queda como está.',
    );
  });

  it('writes one exercise in singular and leaves out the date it does not have', () => {
    const one = { ...FROM_BROWSER, summary: { solvedCount: 1, lastResultAt: null } };
    expect(questionText(one, BUENOS_AIRES)).toBe(
      'Este navegador tiene progreso guardado sin cuenta: 1 ejercicio resuelto. Si es tuyo, lo sumamos a tu cuenta. Si no, queda como está.',
    );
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

  it('shows a reason it does not know as it came', () => {
    expect(reasonText('otro_motivo')).toBe('otro_motivo');
  });
});
