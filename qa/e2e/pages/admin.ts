import type { Locator, Page } from '@playwright/test';
import type { AccountPage } from './account';

export class AdminPage {
  readonly region: Locator;
  readonly title: Locator;

  constructor(
    readonly page: Page,
    private readonly account: AccountPage,
  ) {
    this.region = page.getByRole('region', { name: 'Administración' });
    this.title = this.region.getByRole('heading', { name: 'Administración', exact: true });
  }

  async open(): Promise<void> {
    await this.account.open();
    await this.page.getByRole('link', { name: 'Administrar el taller' }).click();
    await this.region.waitFor();
  }

  button(name: string): Locator {
    return this.region.getByRole('button', { name, exact: true });
  }

  field(label: string): Locator {
    return this.region.getByLabel(label, { exact: true });
  }

  inviteForm(): Locator {
    return this.region.getByRole('form', { name: 'Invitar' });
  }

  table(name: string): Locator {
    return this.region.getByRole('table', { name });
  }

  row(name: RegExp): Locator {
    return this.region.getByRole('row', { name });
  }

  actions(name: RegExp): Locator {
    return this.row(name).getByRole('group', { name: /^Acciones sobre/ });
  }

  notice(text: string): Locator {
    return this.region.getByRole('status').filter({ hasText: text });
  }

  dialog(name: string): Locator {
    return this.page.getByRole('dialog', { name });
  }

  async openSection(name: 'Cuentas' | 'Invitaciones'): Promise<void> {
    await this.button(name).click();
  }

  async invite(
    emails: readonly string[],
    role: 'Alumno' | 'Admin' = 'Alumno',
    delivery?: 'Por correo' | 'Enlace para copiar',
  ): Promise<void> {
    await this.openSection('Invitaciones');
    await this.inviteForm().getByLabel('Emails', { exact: true }).fill(emails.join('\n'));
    await this.inviteForm().getByLabel('Rol', { exact: true }).selectOption({ label: role });
    if (delivery !== undefined)
      await this.inviteForm()
        .getByLabel('Entrega', { exact: true })
        .selectOption({ label: delivery });
    await this.inviteForm().getByRole('button', { name: 'Crear las invitaciones' }).click();
  }

  async confirmPassword(password: string): Promise<void> {
    const dialog = this.dialog('Confirmá tu contraseña para seguir');
    await dialog.getByLabel('Tu contraseña', { exact: true }).fill(password);
    await dialog.getByRole('button', { name: 'Confirmar', exact: true }).click();
  }
}
