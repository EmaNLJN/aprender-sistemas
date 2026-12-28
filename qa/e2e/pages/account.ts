import type { Locator, Page } from '@playwright/test';

export type AccountAction = 'Cambiar la contraseña' | 'Descargar mis datos' | 'Borrar mi cuenta';

const ACTION_TITLES: Readonly<Record<AccountAction, string>> = {
  'Cambiar la contraseña': 'Cambiar la contraseña',
  'Descargar mis datos': 'Descargá los datos de tu cuenta',
  'Borrar mi cuenta': 'Borrar tu cuenta',
};

export class AccountPage {
  readonly entry: Locator;
  readonly dialog: Locator;
  readonly topbar: Locator;
  readonly question: Locator;
  readonly progress: Locator;

  constructor(readonly page: Page) {
    this.entry = page.getByRole('button', { name: 'Tu cuenta', exact: true });
    this.dialog = page.getByRole('dialog', { name: 'Tu cuenta', exact: true });
    this.topbar = page.locator('.topbar');
    this.question = page.getByRole('dialog', {
      name: 'Hay cambios que no llegaron a tu cuenta',
      exact: true,
    });
    this.progress = this.dialog.getByRole('definition');
  }

  // On a small screen «Tu cuenta» lives inside the menu of the top bar.
  async open(): Promise<void> {
    const menu = this.page.getByRole('button', { name: 'Menú', exact: true });
    if (await menu.isVisible()) await menu.click();
    await this.entry.click();
  }

  button(name: string): Locator {
    return this.dialog.getByRole('button', { name, exact: true });
  }

  questionButton(name: string): Locator {
    return this.question.getByRole('button', { name, exact: true });
  }

  sharedComputer(): Locator {
    return this.dialog.getByRole('checkbox', {
      name: 'Estoy en una computadora compartida',
      exact: true,
    });
  }

  async signOut(): Promise<void> {
    await this.button('Salir').click();
  }

  actionDialog(action: AccountAction): Locator {
    return this.page.getByRole('dialog', { name: ACTION_TITLES[action], exact: true });
  }

  async openAction(action: AccountAction): Promise<Locator> {
    await this.button(action).click();
    const dialog = this.actionDialog(action);
    await dialog.waitFor();
    return dialog;
  }

  async changePassword(current: string, next: string, confirmation = next): Promise<void> {
    const dialog = this.actionDialog('Cambiar la contraseña');
    await dialog.getByLabel('Contraseña actual', { exact: true }).fill(current);
    await dialog.getByLabel('Contraseña nueva', { exact: true }).fill(next);
    await dialog.getByLabel('Repetí la contraseña nueva', { exact: true }).fill(confirmation);
    await dialog.getByRole('button', { name: 'Cambiar la contraseña', exact: true }).click();
  }

  async confirmWithPassword(
    action: 'Descargar mis datos' | 'Borrar mi cuenta',
    password: string,
  ): Promise<void> {
    const dialog = this.actionDialog(action);
    await dialog.getByLabel('Tu contraseña', { exact: true }).fill(password);
    if (action === 'Borrar mi cuenta') {
      await dialog.getByRole('checkbox', { name: 'Entiendo que no se puede deshacer.' }).check();
    }
    await dialog.getByRole('button', { name: action, exact: true }).click();
  }
}
