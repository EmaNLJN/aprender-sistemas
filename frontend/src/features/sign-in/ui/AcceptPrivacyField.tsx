import type { UseFormRegisterReturn } from 'react-hook-form';
import { CheckField } from '../../../shared/ui/form';

interface AcceptPrivacyFieldProps {
  readonly registration: UseFormRegisterReturn;
  readonly messages: readonly string[];
  onRead(): void;
}

const AcceptPrivacyField = ({ registration, messages, onRead }: AcceptPrivacyFieldProps) => (
  <CheckField
    label="Leí y acepto el aviso de privacidad"
    registration={registration}
    messages={messages}
    required
  >
    <button type="button" className="text-button" onClick={onRead}>
      Leer el aviso
    </button>
  </CheckField>
);

export default AcceptPrivacyField;
