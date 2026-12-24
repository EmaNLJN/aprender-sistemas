import type { FunctionComponent } from 'react';
import type { ActionResult, DialogEnd, DialogStart } from '../model/types';

interface ActionDialogProps {
  readonly adminId: number;
  readonly start: DialogStart;
  readonly notFoundMessage: string;
  send(): Promise<ActionResult>;
  onFinish(end: DialogEnd): void;
}

const ActionDialog: FunctionComponent<ActionDialogProps> = () => {
  throw new Error('not implemented');
};

export default ActionDialog;
