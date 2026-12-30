import { describe, expect, it } from 'vitest';
import { joinWithAnd } from './join-with-and';

describe('joinWithAnd', () => {
  it.each([
    [['el 5'], 'el 5'],
    [['el 5', 'el 7'], 'el 5 y el 7'],
    [['el 5', 'el 7', 'el 9'], 'el 5, el 7 y el 9'],
  ])('joins %j the way it is said', (names, text) => {
    expect(joinWithAnd(names)).toBe(text);
  });
});
