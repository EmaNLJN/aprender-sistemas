import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { useStore } from 'zustand';
import type { ProgressSync, ProgressSyncState, StorageMode } from '../../../features/progress-sync';
import type { SharedComputer } from '../model/shared-computer-context';
import {
  ACTIVATE,
  CANCEL,
  SHARED_FAILED,
  SHARED_HINT,
  SHARED_LEFT,
  SHARED_OPTION,
  SHARED_WARNING,
  STORAGE_BLOCKED,
} from './local-progress-texts';

type Step = 'idle' | 'confirming' | 'entering' | 'failed' | 'left';

interface SharedComputerOptionProps {
  readonly sync: ProgressSync;
  readonly sharedComputer: SharedComputer;
}

const selectBootedMode = (state: ProgressSyncState): StorageMode | null =>
  state.status === null ? null : state.mode;

const SharedComputerOption = ({ sync, sharedComputer }: SharedComputerOptionProps) => {
  const mode = useStore(sync.state, selectBootedMode);
  const [step, setStep] = useState<Step>('idle');
  const optionRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const id = useId();

  useEffect(() => {
    if (step === 'confirming' || step === 'left') messageRef.current?.focus();
  }, [step]);

  if (mode === null) return null;
  if (mode === 'blocked') {
    return (
      <div className="account-shared-computer">
        <p className="form-hint">{STORAGE_BLOCKED}</p>
      </div>
    );
  }
  if (step === 'left' || (mode === 'shared' && sharedComputer.hasLeft())) {
    return (
      <div className="account-shared-computer">
        <p ref={messageRef} role="status" tabIndex={-1}>
          {SHARED_LEFT}
        </p>
      </div>
    );
  }

  const backToOption = (next: Step): void => {
    setStep(next);
    optionRef.current?.focus();
  };
  const choose = (event: ChangeEvent<HTMLInputElement>): void => {
    if (step === 'entering') return;
    if (mode === 'browser' && event.target.checked) setStep('confirming');
    if (mode === 'shared' && !event.target.checked) {
      sharedComputer.leave();
      setStep('left');
    }
  };
  const activate = async (): Promise<void> => {
    setStep('entering');
    try {
      await sharedComputer.enter();
      backToOption('idle');
    } catch {
      backToOption('failed');
    }
  };
  const confirming = step === 'confirming' || step === 'entering';

  return (
    <div className="account-shared-computer">
      <div className="form-check">
        <input
          ref={optionRef}
          id={id}
          type="checkbox"
          checked={mode === 'shared'}
          aria-describedby={`${id}-hint`}
          onChange={choose}
        />
        <label htmlFor={id}>{SHARED_OPTION}</label>
      </div>
      <p id={`${id}-hint`} className="form-hint">
        {SHARED_HINT}
      </p>
      {confirming ? (
        <div className="account-shared-confirm">
          <p ref={messageRef} tabIndex={-1}>
            {SHARED_WARNING}
          </p>
          <div className="form-actions">
            <button
              type="button"
              className="button dark"
              disabled={step === 'entering'}
              onClick={() => void activate()}
            >
              {ACTIVATE}
            </button>
            <button
              type="button"
              className="button secondary"
              disabled={step === 'entering'}
              onClick={() => backToOption('idle')}
            >
              {CANCEL}
            </button>
          </div>
        </div>
      ) : null}
      {step === 'failed' ? (
        <p className="form-server-error" role="alert">
          {SHARED_FAILED}
        </p>
      ) : null}
    </div>
  );
};

export default SharedComputerOption;
