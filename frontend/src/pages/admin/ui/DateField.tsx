import { useId } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { FieldMessages } from '../../../shared/ui/form';

interface DateFieldProps {
  readonly label: string;
  readonly registration: UseFormRegisterReturn;
  readonly messages: readonly string[];
}

const DateField = ({ label, registration, messages }: DateFieldProps) => {
  const id = useId();
  const errorsId = `${id}-errors`;
  const invalid = messages.length > 0;
  return (
    <div className="form-field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="form-input"
        type="date"
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorsId : undefined}
        {...registration}
      />
      <FieldMessages id={errorsId} messages={messages} />
    </div>
  );
};

export default DateField;
