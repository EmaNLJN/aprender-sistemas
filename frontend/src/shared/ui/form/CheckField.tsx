import { useId, type ReactNode } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import FieldMessages from './FieldMessages';

interface CheckFieldProps {
  readonly label: string;
  readonly registration: UseFormRegisterReturn;
  readonly messages: readonly string[];
  readonly required?: boolean;
  readonly children?: ReactNode;
}

const CheckField = ({
  label,
  registration,
  messages,
  required = false,
  children,
}: CheckFieldProps) => {
  const id = useId();
  const errorsId = `${id}-errors`;
  const invalid = messages.length > 0;
  return (
    <div className="form-field">
      <div className="form-check">
        <input
          id={id}
          type="checkbox"
          aria-required={required || undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorsId : undefined}
          {...registration}
        />
        <label htmlFor={id}>{label}</label>
        {children}
      </div>
      <FieldMessages id={errorsId} messages={messages} />
    </div>
  );
};

export default CheckField;
