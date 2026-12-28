import type { Locator, Page } from '@playwright/test';
import type { Language } from '../lib/curriculum';
import type { View } from '../lib/urls';

const MENU_NAME: Record<View, string> = {
  recorrido: 'Recorrido',
  campana: 'Campaña',
  sistemas: 'Sistemas',
  atlas: 'Atlas',
  laboratorio: 'Laboratorio',
  biblioteca: 'Biblioteca',
  proyecto: 'Proyecto',
  metodo: 'Método',
};

// The campaign has the title of the world on screen: these are the first ones of each language.
const HEADING: Record<View, RegExp> = {
  recorrido: /^Entendé lo que pasa por dentro$/,
  campana: /^(Estación del robot|La estación del rover)$/,
  sistemas: /^Abrí la caja$/,
  atlas: /^Un cuarto por idea$/,
  laboratorio: /^Aprendé tocando$/,
  biblioteca: /^Tu propio estante$/,
  proyecto: /^Tu edificio, piso por piso$/,
  metodo: /^Un poco cada día$/,
};

const LANGUAGE_NAME: Record<Language, string> = { rust: 'Rust', go: 'Go' };

export class ShellPage {
  readonly menu: Locator;
  readonly languages: Locator;
  readonly toast: Locator;
  readonly body: Locator;
  readonly contentAlert: Locator;
  readonly contentFailure: Locator;
  readonly retryButton: Locator;
  readonly accountStatus: Locator;
  readonly mismatchDialog: Locator;
  readonly syncNotices: Locator;
  readonly syncParagraphs: Locator;
  readonly accountChangedDialog: Locator;
  readonly main: Locator;
  readonly skipLink: Locator;
  readonly progressBar: Locator;
  readonly exportButton: Locator;
  readonly topBar: Locator;
  readonly footer: Locator;
  readonly brand: Locator;
  readonly menuButton: Locator;

  constructor(readonly page: Page) {
    this.menu = page.getByRole('navigation', { name: 'Navegación principal' });
    this.languages = page.getByRole('group', { name: 'Lenguaje del recorrido' });
    // No accessible name and other status regions exist: the id is the toast contract.
    this.toast = page.locator('#toast');
    this.body = page.locator('body');
    this.contentFailure = page.locator('#main [data-content-gate="failed"]');
    this.contentAlert = page.getByRole('alert');
    this.retryButton = page.getByRole('button', { name: 'Reintentar' });
    // A line of text, neither a status nor a live region (F13 FR-008).
    this.accountStatus = page.locator('#account-status .account-status');
    this.mismatchDialog = page.getByRole('alertdialog', {
      name: 'Esta pestaña quedó con otra cuenta',
      exact: true,
    });
    // No role, so that it is not one more status region: the id is its contract.
    this.syncNotices = page.locator('#sync-notices');
    this.syncParagraphs = this.syncNotices.locator('.sync-notice p');
    this.accountChangedDialog = page.getByRole('alertdialog', { name: 'Cambiaste de cuenta' });
    this.main = page.locator('#main');
    this.skipLink = page.getByRole('link', { name: 'Ir al contenido' });
    this.progressBar = page.getByRole('progressbar', { name: 'Pasos completados' });
    this.exportButton = page
      .getByRole('contentinfo')
      .getByRole('button', { name: 'Exportar mi progreso' });
    this.topBar = page.getByRole('banner');
    this.footer = page.getByRole('contentinfo');
    this.brand = page.getByRole('link', { name: 'Taller, inicio' });
    this.menuButton = page.getByRole('button', { name: /^(Menú|Cerrar)$/ });
  }

  syncButton(name: string): Locator {
    return this.syncNotices.getByRole('button', { name, exact: true });
  }

  async goto(url: string): Promise<void> {
    await this.page.goto(url);
    await this.page.locator('#main > :not([data-content-gate="loading"])').first().waitFor();
  }

  mismatchButton(name: string): Locator {
    return this.mismatchDialog.getByRole('button', { name, exact: true });
  }

  menuLink(view: View): Locator {
    return this.menu.getByRole('link', { name: MENU_NAME[view], exact: true });
  }

  async openFromMenu(view: View): Promise<void> {
    await this.menuLink(view).click();
  }

  heading(view: View): Locator {
    return this.page.getByRole('heading', { level: 1, name: HEADING[view] });
  }

  languageButton(language: Language): Locator {
    return this.languages.getByRole('button', { name: LANGUAGE_NAME[language], exact: true });
  }

  async switchLanguage(language: Language): Promise<void> {
    await this.languageButton(language).click();
  }

  saveStatus(text: 'Guardado en este navegador' | 'Exportá para conservar tu avance'): Locator {
    return this.page.getByText(text, { exact: true });
  }

  footerText(text: string): Locator {
    return this.footer.getByText(text, { exact: true });
  }
}
