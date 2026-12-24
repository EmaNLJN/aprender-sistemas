import type { RefObject } from 'react';
import type { ActionResult, DialogEnd, DialogStart } from '../model/types';

export interface DialogRequest {
  readonly start: DialogStart;
  readonly notFoundMessage: string;
  send(): Promise<ActionResult>;
}

export interface OpenDialog extends DialogRequest {
  readonly opener: HTMLElement | null;
}

interface ActionDialogControls {
  readonly dialog: OpenDialog | null;
  open(request: DialogRequest, opener: HTMLElement | null): void;
  finish(end: DialogEnd): void;
}

const useActionDialog: (
  ownId: number,
  fallback: RefObject<HTMLElement | null>,
  announce: (message: string) => void,
) => ActionDialogControls = () => {
  throw new Error('not implemented');
};

export default useActionDialog;
