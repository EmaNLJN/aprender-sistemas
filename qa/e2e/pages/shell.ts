import type { Locator, Page } from '@playwright/test';
import type { Language } from '../lib/curriculum';
import type { View } from '../lib/urls';

const MENU_NAME: Record<View, RegExp> = {
  recorrido: /^Mi recorrido/,
  campana: /^Campaña/,
  sistemas: /^Sistemas/,
  atlas: /^Atlas del lenguaje/,
  laboratorio: /^Laboratorio/,
  biblioteca: /^Biblioteca/,
  proyecto: /^Mi proyecto/,
  metodo: /^Método y notas/,
};

const HEADING: Record<View, RegExp> = {
  recorrido: /Entendé lo que\s*pasa por dentro\./,
  campana: /El próximo nivel\s*lo construís vos\./,
  sistemas: /Abrí la caja\.\s*Construí lo que hay adentro\./,
  atlas: /Entender el porqué\./,
  laboratorio: /Aprendé tocando\.\s*Entendé probando\./,
  biblioteca: /Una biblioteca\.\s*Tu propia ruta\./,
  proyecto: /De una función\s*a tu propio sistema\./,
  metodo: /Menos inercia\.\s*Más curiosidad\./,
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
  readonly sidebar: Locator;
  readonly progressBar: Locator;
  readonly exportButton: Locator;
  readonly topBar: Locator;
  readonly footer: Locator;
  readonly brandMark: Locator;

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
    this.accountStatus = page.locator('.sidebar .account-status');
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
    this.sidebar = page.getByRole('complementary').filter({ has: this.menu });
    this.progressBar = this.sidebar.getByRole('progressbar', { name: 'Pasos completados' });
    this.exportButton = this.sidebar.getByRole('button', { name: 'Exportar mi progreso' });
    this.topBar = page.getByRole('banner');
    this.footer = page.getByRole('contentinfo');
    // The mark is aria-hidden: it has no accessible name.
    this.brandMark = page.getByRole('link', { name: 'Taller, inicio' }).locator('.brand-mark');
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
    return this.menu.getByRole('link', { name: MENU_NAME[view] });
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

  sidebarText(text: string): Locator {
    return this.sidebar.getByText(text, { exact: true });
  }
}
