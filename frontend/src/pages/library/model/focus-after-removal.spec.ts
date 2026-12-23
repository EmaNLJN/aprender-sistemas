import { describe, expect, it } from 'vitest';
import { focusAfterRemoval } from './focus-after-removal';

describe('focusAfterRemoval', () => {
  it('goes to the card that takes the place of the removed one', () => {
    expect(focusAfterRemoval(['a', 'b', 'c'], 'a')).toBe('b');
    expect(focusAfterRemoval(['a', 'b', 'c'], 'b')).toBe('c');
  });

  it('goes to the previous card when the removed one was the last', () => {
    expect(focusAfterRemoval(['a', 'b', 'c'], 'c')).toBe('b');
  });

  it('has nowhere to go when no card is left', () => {
    expect(focusAfterRemoval(['a'], 'a')).toBeNull();
  });
});
