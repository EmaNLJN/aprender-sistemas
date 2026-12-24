import type { AdminUser, UserChange } from './types';

export type UserAction = 'disable' | 'enable' | 'promote' | 'demote' | 'delete';

export interface UserActionTexts {
  readonly button: string;
  readonly title: string;
  readonly body: readonly string[];
  readonly confirm: string;
  readonly pending: string;
  readonly done: string;
}

export const ACTION_SLOTS = ['status', 'role', 'delete'] as const;
export const DELETE_ACKNOWLEDGEMENT = 'Entiendo que no se puede deshacer.';

export const actionsFor: (user: AdminUser, ownId: number) => readonly UserAction[] = () => {
  throw new Error('not implemented');
};

export const changeFor: (action: Exclude<UserAction, 'delete'>) => UserChange = () => {
  throw new Error('not implemented');
};

export const userActionTexts: (action: UserAction, user: AdminUser) => UserActionTexts = () => {
  throw new Error('not implemented');
};
