import { describe, expect, it } from 'vitest';
import { exceedsCodeLimit } from './code-limit';

describe('the size the server admits (FR-002)', () => {
  it('counts bytes of UTF-8, not characters', () => {
    expect(exceedsCodeLimit('a'.repeat(65_536))).toBe(false);
    expect(exceedsCodeLimit('a'.repeat(65_537))).toBe(true);
    expect(exceedsCodeLimit('€'.repeat(21_845))).toBe(false);
    expect(exceedsCodeLimit('€'.repeat(21_846))).toBe(true);
  });
});
