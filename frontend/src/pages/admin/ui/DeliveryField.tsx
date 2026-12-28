import { useId } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { DELIVERY_OPTIONS } from '../model/mail';

interface DeliveryFieldProps {
  readonly registration: UseFormRegisterReturn;
}

const DeliveryField = ({ registration }: DeliveryFieldProps) => {
  const id = useId();
  return (
    <div className="form-field">
      <label className="field-label" htmlFor={id}>
        Entrega
      </label>
      <select id={id} className="form-input" {...registration}>
        {DELIVERY_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
};

export default DeliveryField;
