import type { FunctionComponent } from 'react';
import type { FailureDescription } from '../../../shared/ui/form';
import type { Confirmation } from '../model/types';

interface ConfirmStepProps {
  readonly confirmation: Confirmation;
  readonly failure: FailureDescription | null;
  readonly pending: boolean;
  readonly waiting: boolean;
  onConfirm(): void;
  onCancel(): void;
}

const ConfirmStep: FunctionComponent<ConfirmStepProps> = () => {
  throw new Error('not implemented');
};

export default ConfirmStep;
