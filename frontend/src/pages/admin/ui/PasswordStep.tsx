import type { FunctionComponent } from 'react';

interface PasswordStepProps {
  readonly adminId: number;
  onConfirmed(): Promise<void>;
  onCancel(): void;
  onSignedOut(): void;
}

const PasswordStep: FunctionComponent<PasswordStepProps> = () => {
  throw new Error('not implemented');
};

export default PasswordStep;
