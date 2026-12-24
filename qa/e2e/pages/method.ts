import type { Download, Locator, Page } from '@playwright/test';
import { E2E_PASSWORD, type FilePayload } from '../lib/method-files';

export class MethodPage {
  readonly learnedNote: Locator;
  readonly nextNote: Locator;
  readonly noteState: Locator;
  readonly tutorPrompt: Locator;
  readonly confirmation: Locator;
  readonly password: Locator;

  constructor(readonly page: Page) {
    this.learnedNote = page.getByRole('textbox', {
      name: 'Lo que entendí / lo que todavía me cuesta',
    });
    this.nextNote = page.getByRole('textbox', { name: 'La próxima vez voy a…' });
    this.noteState = page.locator('#note-state');
    this.tutorPrompt = page.locator('#tutor-prompt');
    this.confirmation = page.getByRole('dialog', { name: '¿Borrar tu progreso?' });
    this.password = this.confirmation.getByLabel('Tu contraseña', { exact: true });
  }

  journalHeading(language: 'Rust' | 'Go'): Locator {
    return this.page.getByRole('heading', { name: `Tu bitácora de ${language}.`, exact: true });
  }

  button(name: string): Locator {
    return this.page.getByRole('button', { name, exact: true });
  }

  resetProgress(): Locator {
    return this.page.getByRole('button', { name: 'Borrar mi progreso' });
  }

  confirmReset(): Locator {
    return this.confirmation.getByRole('button', { name: 'Borrar todo' });
  }

  keepProgress(): Locator {
    return this.confirmation.getByRole('button', { name: 'Conservar mi avance' });
  }

  backupItem(key: string): Locator {
    return this.page.getByRole('listitem').filter({ hasText: key });
  }

  downloadBackup(area: string, key: string): Locator {
    return this.page.getByRole('button', {
      name: `Descargar respaldo de ${area}: ${key}`,
      exact: true,
    });
  }

  async resetAllProgress(): Promise<void> {
    await this.resetProgress().click();
    await this.confirmReset().click();
  }

  async resetEverything(password: string = E2E_PASSWORD): Promise<void> {
    await this.resetProgress().click();
    await this.password.fill(password);
    await this.confirmReset().click();
  }

  async exportFromPage(): Promise<Download> {
    const download = this.page.waitForEvent('download');
    await this.button('Exportar progreso').click();
    return download;
  }

  async exportFromSidebar(): Promise<Download> {
    const download = this.page.waitForEvent('download');
    await this.page.getByRole('button', { name: 'Exportar mi progreso' }).click();
    return download;
  }

  async importFile(file: string | FilePayload): Promise<void> {
    const chooser = this.page.waitForEvent('filechooser');
    await this.button('Importar una copia').click();
    await (await chooser).setFiles(file);
  }

  async importCopy(text: string): Promise<void> {
    await this.page.locator('#import-file').setInputFiles({
      name: 'taller-progreso.json',
      mimeType: 'application/json',
      buffer: Buffer.from(text, 'utf8'),
    });
  }
}
