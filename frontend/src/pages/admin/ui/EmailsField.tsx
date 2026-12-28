import { useId } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { FieldMessages } from '../../../shared/ui/form';

interface EmailsFieldProps {
  readonly registration: UseFormRegisterReturn;
  readonly messages: readonly string[];
}

const EmailsField = ({ registration, messages }: EmailsFieldProps) => {
  const id = useId();
  const lines = [...new Set(messages)];
  const invalid = lines.length > 0;
  return (
    <div className="form-field">
      <label className="field-label" htmlFor={id}>
        Emails
      </label>
      <textarea
        id={id}
        className="form-input admin-emails"
        rows={6}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-hint ${id}-errors` : `${id}-hint`}
        {...registration}
      />
      <p id={`${id}-hint`} className="form-hint">
        Uno por línea. Hasta 100 por vez.
      </p>
      <FieldMessages id={`${id}-errors`} messages={lines} />
    </div>
  );
};

export default EmailsField;
