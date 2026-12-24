import { useState } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import TextField from './TextField';

interface PasswordFieldProps {
  readonly label: string;
  readonly registration: UseFormRegisterReturn;
  readonly messages: readonly string[];
  readonly autoComplete: 'current-password' | 'new-password';
  readonly hint?: string;
  readonly required?: boolean;
  readonly readOnly?: boolean;
}

const PasswordField = ({
  label,
  registration,
  messages,
  autoComplete,
  hint,
  required,
  readOnly,
}: PasswordFieldProps) => {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      label={label}
      registration={registration}
      messages={messages}
      autoComplete={autoComplete}
      hint={hint}
      required={required}
      readOnly={readOnly}
      type={visible ? 'text' : 'password'}
      adornment={
        <button
          type="button"
          className="text-button form-reveal"
          aria-label={`${visible ? 'Ocultar' : 'Mostrar'}: ${label}`}
          onClick={() => setVisible((shown) => !shown)}
        >
          {visible ? 'Ocultar' : 'Mostrar'}
        </button>
      }
    />
  );
};

export default PasswordField;
