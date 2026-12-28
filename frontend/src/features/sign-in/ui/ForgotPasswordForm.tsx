import type { FunctionComponent } from 'react';

interface ForgotPasswordFormProps {
  readonly headingLevel: 1 | 2;
  readonly initialEmail: string;
  onBack(email: string): void;
}

const ForgotPasswordForm: FunctionComponent<ForgotPasswordFormProps> = () => {
  throw new Error('not implemented');
};

export default ForgotPasswordForm;
