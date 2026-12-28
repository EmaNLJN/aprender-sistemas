import { useId } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';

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
      {invalid ? (
        <ul id={errorsId} className="form-errors">
          {messages.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};

export default DateField;
