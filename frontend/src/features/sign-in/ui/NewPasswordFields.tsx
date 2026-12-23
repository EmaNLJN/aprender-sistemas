import type { UseFormRegisterReturn } from 'react-hook-form';
import { checkNewPasswordLength } from '../../../entities/session';
import { PasswordField } from '../../../shared/ui/form';
import { MISMATCH, PASSWORD_HINT, REQUIRED } from './access-texts';

export interface NewPasswordValues {
  password: string;
  password_confirmation: string;
}

export const newPasswordRules = {
  required: REQUIRED,
  validate: { length: (value: string) => value === '' || checkNewPasswordLength(value) },
};

export const confirmationRules = {
  required: REQUIRED,
  validate: {
    same: (value: string, values: NewPasswordValues) => value === values.password || MISMATCH,
  },
};

interface FieldBinding {
  readonly label: string;
  readonly registration: UseFormRegisterReturn;
  readonly messages: readonly string[];
}

interface NewPasswordFieldsProps {
  readonly password: FieldBinding;
  readonly confirmation: FieldBinding;
}

const NewPasswordFields = ({ password, confirmation }: NewPasswordFieldsProps) => (
  <>
    <PasswordField {...password} required autoComplete="new-password" hint={PASSWORD_HINT} />
    <PasswordField {...confirmation} required autoComplete="new-password" />
  </>
);

export default NewPasswordFields;
