import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import useSignOutQuestion, { type SignOutQuestionState } from './use-sign-out-question';

const FIRST: SignOutQuestionState = {
  left: { count: 2, reason: 'offline', keepable: true },
  downloadable: false,
  interrupting: false,
  since: null,
};
const SECOND: SignOutQuestionState = {
  left: { count: 5, reason: 'error', keepable: true },
  downloadable: false,
  interrupting: false,
  since: null,
};

describe('the question of «Salir» as a promise', () => {
  it('asks until it is answered, once', async () => {
    const { result } = renderHook(useSignOutQuestion);
    let answered!: Promise<string>;

    act(() => {
      answered = result.current.ask(FIRST);
    });
    expect(result.current.question).toEqual(FIRST);
    act(() => result.current.answer('discard'));
    act(() => result.current.answer('keep'));

    await expect(answered).resolves.toBe('discard');
    expect(result.current.question).toBeNull();
  });

  it('stays when a question is already open', async () => {
    const { result } = renderHook(useSignOutQuestion);
    act(() => void result.current.ask(FIRST));
    let second!: Promise<string>;

    act(() => {
      second = result.current.ask(SECOND);
    });

    await expect(second).resolves.toBe('stay');
    expect(result.current.question).toEqual(FIRST);
  });

  it('stays when the screen goes away with the question open', async () => {
    const { result, unmount } = renderHook(useSignOutQuestion);
    let answered!: Promise<string>;
    act(() => {
      answered = result.current.ask(FIRST);
    });

    unmount();

    await expect(answered).resolves.toBe('stay');
  });

  it('stays when the screen was gone before asking', async () => {
    const { result, unmount } = renderHook(useSignOutQuestion);
    unmount();

    await expect(result.current.ask(FIRST)).resolves.toBe('stay');
  });
});
