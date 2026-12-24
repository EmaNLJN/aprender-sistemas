import { useState } from 'react';
import type { FailureDescription } from '../../../shared/ui/form';
import type { Confirmation } from '../model/types';
import FailureNotice from './FailureNotice';

interface ConfirmStepProps {
  readonly confirmation: Confirmation;
  readonly failure: FailureDescription | null;
  readonly pending: boolean;
  readonly waiting: boolean;
  onConfirm(): void;
  onCancel(): void;
}

const ConfirmStep = ({
  confirmation,
  failure,
  pending,
  waiting,
  onConfirm,
  onCancel,
}: ConfirmStepProps) => {
  const { body, confirmLabel, pendingLabel, acknowledgement } = confirmation;
  const [acknowledged, setAcknowledged] = useState(acknowledgement === undefined);
  return (
    <>
      {body.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {acknowledgement === undefined ? null : (
        <label className="form-check">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(event) => setAcknowledged(event.target.checked)}
          />
          {acknowledgement}
        </label>
      )}
      <FailureNotice failure={failure} />
      <div className="dialog-actions">
        <button type="button" className="button secondary" disabled={pending} onClick={onCancel}>
          Cancelar
        </button>
        {failure?.offerReload === true ? null : (
          <button
            type="button"
            className="button"
            disabled={pending || waiting || !acknowledged}
            onClick={onConfirm}
          >
            {pending ? pendingLabel : confirmLabel}
          </button>
        )}
      </div>
    </>
  );
};

export default ConfirmStep;
