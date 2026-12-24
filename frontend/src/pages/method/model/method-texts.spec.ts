import { describe, expect, it } from 'vitest';
import { blankRouteProgress, type RouteProgressV1 } from '../../../entities/guide';
import {
  NOTE_STATE,
  backupSizeLabel,
  languageName,
  noteStateAfterWrite,
  noteStateOnMount,
  tutorPrompt,
} from './method-texts';

const BLANK_RUST_PROMPT =
  'Estoy aprendiendo Rust y ya sé programar. Me interesan los sistemas y el rendimiento. Tengo 25 minutos. Trabajemos un concepto con un ejercicio pequeño relacionado con archivos, memoria o redes.\n\nPrimero pedime predecir qué va a pasar y justificarlo. Esperá mi intento. Después dame una pista por vez, sin escribir ni modificar mi solución.\n\nCuando aparezca una duda de API, consultá Context7 o documentación oficial y enlazá la fuente. Si no tenés acceso, decímelo. Al terminar, pedime resolver una variante y explicar qué aprendí.\n\nMi próximo paso: elegir un desafío pequeño del recorrido.';

function progressWith(overrides: Partial<RouteProgressV1>): RouteProgressV1 {
  return { ...blankRouteProgress(), ...overrides };
}

describe('tutorPrompt', () => {
  it('writes today text for a blank Rust route', () => {
    expect(tutorPrompt(blankRouteProgress())).toBe(BLANK_RUST_PROMPT);
  });

  it('uses the active language, the saved minutes and the next step of that language', () => {
    const prompt = tutorPrompt(
      progressWith({
        language: 'go',
        minutes: 45,
        notes: {
          rust: { learned: '', next: 'paso de Rust' },
          go: { learned: '', next: 'escribir un test' },
        },
      }),
    );
    expect(prompt.startsWith('Estoy aprendiendo Go y ya sé programar.')).toBe(true);
    expect(prompt).toContain('Tengo 45 minutos.');
    expect(prompt.endsWith('\n\nMi próximo paso: escribir un test')).toBe(true);
  });

  it('falls back to the default step only when the note is empty, not when it is blank', () => {
    const empty = progressWith({
      notes: { rust: { learned: '', next: '' }, go: { learned: '', next: 'de Go' } },
    });
    const blank = progressWith({
      notes: { rust: { learned: '', next: '  ' }, go: { learned: '', next: '' } },
    });
    expect(
      tutorPrompt(empty).endsWith('Mi próximo paso: elegir un desafío pequeño del recorrido.'),
    ).toBe(true);
    expect(tutorPrompt(blank).endsWith('Mi próximo paso:   ')).toBe(true);
  });
});

describe('the note status', () => {
  it('says on mount whether the notes are saved', () => {
    expect(noteStateOnMount(true)).toBe('Tus notas se guardan automáticamente en este navegador.');
    expect(noteStateOnMount(false)).toBe(
      'El guardado no está disponible. Exportá tu avance al terminar.',
    );
  });

  it('says after a write whether it could be saved', () => {
    expect(noteStateAfterWrite(true)).toBe(
      'Guardado. Tu próxima sesión ya tiene un punto de partida.',
    );
    expect(noteStateAfterWrite(false)).toBe('No se pudo guardar. Exportá tu avance al terminar.');
  });

  it('keeps the four texts together', () => {
    expect(Object.values(NOTE_STATE)).toHaveLength(4);
  });
});

describe('languageName', () => {
  it('names Rust and Go', () => {
    expect(languageName('rust')).toBe('Rust');
    expect(languageName('go')).toBe('Go');
  });
});

describe('backupSizeLabel', () => {
  it('divides the length by 1024 with one decimal and a dot', () => {
    expect(backupSizeLabel('')).toBe('0.0 KB');
    expect(backupSizeLabel('x'.repeat(2048))).toBe('2.0 KB');
    expect(backupSizeLabel('x'.repeat(1075))).toBe('1.0 KB');
  });

  it('KNOWN DEFECT: counts characters, not bytes', () => {
    expect(backupSizeLabel('ñ'.repeat(1024))).toBe('1.0 KB');
  });
});
