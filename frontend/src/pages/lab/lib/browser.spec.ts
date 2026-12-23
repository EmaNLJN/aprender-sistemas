import { describe, expect, it } from 'vitest';
import { preformatted } from './browser';

describe('preformatted', () => {
  it('drops one leading line feed, as the HTML parser does after <pre>', () => {
    expect(preformatted('\nsalida')).toBe('salida');
    expect(preformatted('\n\nsalida')).toBe('\nsalida');
  });

  it('leaves any other text as is', () => {
    expect(preformatted('error\n')).toBe('error\n');
  });
});
