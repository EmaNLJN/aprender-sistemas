import { useId } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';

interface IrreversibleFieldProps {
  readonly registration: UseFormRegisterReturn;
  readonly messages: readonly string[];
}

const IrreversibleField = ({ registration, messages }: IrreversibleFieldProps) => {
  const id = useId();
  const invalid = messages.length > 0;
  return (
    <div className="form-field">
      <div className="form-check">
        <input
          id={id}
          type="checkbox"
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-errors` : undefined}
          {...registration}
        />
        <label htmlFor={id}>Entiendo que no se puede deshacer.</label>
      </div>
      {invalid ? (
        <ul id={`${id}-errors`} className="form-errors">
          {messages.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};

export default IrreversibleField;
