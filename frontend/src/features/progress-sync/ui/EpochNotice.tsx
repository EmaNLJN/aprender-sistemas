import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { downloadJsonFile } from '../../../shared/lib/download-file';
import type { EpochChange, ProgressSync } from '../model/types';
import SyncNoticeItem from './SyncNoticeItem';
import { whenText } from './when-text';

interface EpochNoticeProps {
  readonly sync: ProgressSync;
  readonly change: EpochChange;
}

function keptText(count: number): string {
  if (count === 1)
    return '1 cambio de esta pestaña no llegó a enviarse antes del borrado, y guardamos una copia.';
  return `${count} cambios de esta pestaña no llegaron a enviarse antes del borrado, y guardamos una copia.`;
}

function erasedText({ resetAt, copy }: EpochChange): string {
  const when = resetAt === null ? '' : ` ${whenText(resetAt)}`;
  const erased = `Tu progreso se borró desde otra pestaña o dispositivo${when}. Te mostramos tu cuenta como quedó.`;
  return copy === null ? erased : `${erased} ${keptText(copy.count)}`;
}

function discardQuestion(count: number): string {
  if (count === 1) return '¿Descartar la copia? Ese cambio no se puede recuperar.';
  return `¿Descartar la copia? Esos ${count} cambios no se pueden recuperar.`;
}

const EpochNotice = ({ sync, change }: EpochNoticeProps) => {
  // The change the question was asked about: another one needs another answer.
  const [confirmationFor, setConfirmationFor] = useState<EpochChange | null>(null);
  const discardRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const { copy } = change;

  const ask = (): void => {
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the button has to exist to take the focus
    flushSync(() => setConfirmationFor(change));
    cancelRef.current?.focus();
  };
  const cancel = (): void => {
    // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the button has to exist to take the focus
    flushSync(() => setConfirmationFor(null));
    discardRef.current?.focus();
  };
  const discard = (): void => {
    if (sync.state.getState().epochChange !== confirmationFor) return;
    sync.discardEpochCopy();
    sync.dismissEpochChange();
  };
  const download = (): void => {
    const file = sync.downloadEpochCopy();
    if (file !== null) downloadJsonFile(file);
  };

  if (copy === null) {
    return (
      <SyncNoticeItem text={erasedText(change)}>
        <button
          type="button"
          className="button secondary small"
          onClick={() => sync.dismissEpochChange()}
        >
          Entendido
        </button>
      </SyncNoticeItem>
    );
  }
  return (
    <SyncNoticeItem text={erasedText(change)}>
      {confirmationFor === change ? (
        <>
          <span className="sync-notice-question">{discardQuestion(copy.count)}</span>
          <button type="button" className="button secondary small" onClick={discard}>
            Descartar
          </button>
          <button ref={cancelRef} type="button" className="button dark small" onClick={cancel}>
            Cancelar
          </button>
        </>
      ) : (
        <>
          <button type="button" className="button dark small" onClick={download}>
            Descargar la copia
          </button>
          <button ref={discardRef} type="button" className="button secondary small" onClick={ask}>
            Descartar la copia
          </button>
        </>
      )}
    </SyncNoticeItem>
  );
};

export default EpochNotice;
