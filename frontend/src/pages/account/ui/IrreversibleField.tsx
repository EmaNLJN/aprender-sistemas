import type { FunctionComponent } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';

interface IrreversibleFieldProps {
  readonly registration: UseFormRegisterReturn;
  readonly messages: readonly string[];
}

const IrreversibleField: FunctionComponent<IrreversibleFieldProps> = () => {
  throw new Error('not implemented');
};

export default IrreversibleField;
