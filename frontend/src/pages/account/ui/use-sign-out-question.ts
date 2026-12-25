import { useCallback, useEffect, useRef, useState } from 'react';
import type { LossMarks } from '../../../features/progress-sync';
import type { SignOutChoice, SignOutLeftover } from '../../../features/sign-in';

export interface SignOutQuestionState {
  readonly left: SignOutLeftover;
  readonly downloadable: boolean;
  // It opened away from «Salir», over whatever the person was doing.
  readonly interrupting: boolean;
  // How the engine stood when it was asked, to tell what has been lost since; null without it.
  readonly since: LossMarks | null;
}

export type SignOutAnswer = SignOutChoice | 'stay';

const useSignOutQuestion = () => {
  const [question, setQuestion] = useState<SignOutQuestionState | null>(null);
  const pendingRef = useRef<((choice: SignOutAnswer) => void) | null>(null);
  const onScreenRef = useRef(true);

  const answer = useCallback((choice: SignOutAnswer): void => {
    const resolve = pendingRef.current;
    if (resolve === null) return;
    pendingRef.current = null;
    setQuestion(null);
    resolve(choice);
  }, []);

  const ask = useCallback((asked: SignOutQuestionState): Promise<SignOutAnswer> => {
    if (!onScreenRef.current || pendingRef.current !== null) return Promise.resolve('stay');
    return new Promise((resolve) => {
      pendingRef.current = resolve;
      setQuestion(asked);
    });
  }, []);

  useEffect(() => {
    onScreenRef.current = true;
    return () => {
      onScreenRef.current = false;
      answer('stay');
    };
  }, [answer]);

  return { question, ask, answer };
};

export default useSignOutQuestion;
