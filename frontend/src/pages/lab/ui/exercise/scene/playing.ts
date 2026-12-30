import { screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

// What the specs of the scenes do: tap buttons, and read what is written.
export const press = (name: string) => screen.getByRole('button', { name });
export const status = () => screen.getByRole('status');
export const listed = () => screen.getAllByRole('listitem').map((item) => item.textContent);

export async function tap(user: UserEvent, ...names: string[]) {
  for (const name of names) await user.click(press(name));
}
