import type { ReactNode } from 'react';
import { useProgressSync } from '../../../features/progress-sync';
import { SignOutContext } from '../model/sign-out-context';
import SignOutQuestion from './SignOutQuestion';
import useSignOut from './use-sign-out';

interface SignOutFlowProps {
  readonly userId: number;
  readonly children: ReactNode;
  reloadDocument(): void;
  onFailed(): void;
  focusWithoutButton(): void;
}

// Lives outside «Tu cuenta»: closing it must not leave a sign-out without its answer.
const SignOutFlow = ({ children, ...options }: SignOutFlowProps) => {
  const sync = useProgressSync();
  const { question, answer, download, ...state } = useSignOut({ ...options, sync });
  return (
    <SignOutContext value={{ ...state, reloadDocument: options.reloadDocument }}>
      {children}
      {question === null ? null : (
        <SignOutQuestion question={question} onAnswer={answer} onDownload={download} />
      )}
    </SignOutContext>
  );
};

export default SignOutFlow;
