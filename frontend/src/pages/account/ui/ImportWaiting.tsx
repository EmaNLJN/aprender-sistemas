import { useEffect, useState, type Ref } from 'react';
import { IMPORTING, KEEP_STUDYING, TAKING_LONG } from './local-progress-texts';

const SLOW_AFTER_MS = 8_000;

interface ImportWaitingProps {
  readonly regionRef: Ref<HTMLDivElement>;
  onLeave(): void;
}

const ImportWaiting = ({ regionRef, onLeave }: ImportWaitingProps) => {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <div ref={regionRef} role="status" tabIndex={-1}>
        <p>{IMPORTING}</p>
        {isSlow ? <p>{TAKING_LONG}</p> : null}
      </div>
      {isSlow ? (
        <div className="dialog-actions">
          <button type="button" className="button secondary" onClick={onLeave}>
            {KEEP_STUDYING}
          </button>
        </div>
      ) : null}
    </>
  );
};

export default ImportWaiting;
