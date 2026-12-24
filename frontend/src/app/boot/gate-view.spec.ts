import { describe, expect, it } from 'vitest';
import type { ContentFailureKind } from '../../shared/api/content';
import { failureMarkup } from './gate-view';

const GENERAL_KINDS: ContentFailureKind[] = [
  'network',
  'status',
  'timeout',
  'body',
  'missing',
  'shape',
];
const VERSION_TEXT =
  'El contenido del taller se está actualizando. Tu progreso sigue guardado en este navegador. Probá de nuevo en unos segundos.';
const ACCESS_TEXT =
  'Tu cuenta no puede ver el contenido del taller. Si creés que es un error, consultá con quien administra el taller.';

describe('failureMarkup', () => {
  it('says the content is being updated for a version failure', () => {
    expect(failureMarkup('version')).toContain(VERSION_TEXT);
  });

  it('says the account cannot see the content for an access failure', () => {
    expect(failureMarkup('access')).toContain(ACCESS_TEXT);
  });

  it.each(GENERAL_KINDS)('gives the general message for a %s failure', (kind) => {
    const markup = failureMarkup(kind);
    expect(markup).toContain('Revisá tu conexión');
    expect(markup).not.toContain('se está actualizando');
  });

  it.each([...GENERAL_KINDS, 'version'] as ContentFailureKind[])(
    'reassures about saved progress and offers a retry for %s',
    (kind) => {
      const markup = failureMarkup(kind);
      expect(markup).toContain('Tu progreso sigue guardado en este navegador');
      expect(markup).toContain(`data-failure="${kind}"`);
      expect(markup).toContain('role="alert"');
      expect(markup).toContain('id="content-retry"');
      expect(markup).not.toContain('style=');
    },
  );

  it('offers a retry for an access failure too', () => {
    const markup = failureMarkup('access');
    expect(markup).toContain('data-failure="access"');
    expect(markup).toContain('id="content-retry"');
  });
});
