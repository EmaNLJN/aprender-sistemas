import { describe, expect, it } from 'vitest';
import { focusAfterToggle } from './focus-after-toggle';

describe('focusAfterToggle', () => {
  it('stays on the toggled card while it is visible', () => {
    expect(focusAfterToggle(['a', 'b', 'c'], ['a', 'b', 'c'], 'b')).toBe('b');
  });

  it('goes to the card that takes the place of the removed one', () => {
    expect(focusAfterToggle(['a', 'b', 'c'], ['b', 'c'], 'a')).toBe('b');
    expect(focusAfterToggle(['a', 'b', 'c'], ['a', 'c'], 'b')).toBe('c');
  });

  it('goes to the previous card when the removed one was the last', () => {
    expect(focusAfterToggle(['a', 'b', 'c'], ['a', 'b'], 'c')).toBe('b');
  });

  it('goes to a card that arrived with the save when nothing else is left', () => {
    expect(focusAfterToggle(['a'], ['z'], 'a')).toBe('z');
  });

  it('has nowhere to go when no card is left', () => {
    expect(focusAfterToggle(['a'], [], 'a')).toBeNull();
  });
});
