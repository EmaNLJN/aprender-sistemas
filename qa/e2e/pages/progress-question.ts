import type { Locator, Page } from '@playwright/test';

const TITLE = '¿Este progreso es tuyo?';

export class ProgressQuestionPage {
  readonly dialog: Locator;

  constructor(readonly page: Page) {
    this.dialog = page.getByRole('dialog', { name: TITLE });
  }

  title(): Locator {
    return this.dialog.getByRole('heading', { name: TITLE, exact: true });
  }

  button(
    name:
      'Sí, es mío' | 'Sí, confirmo que es mío' | 'No es mío' | 'Seguir estudiando' | 'Entendido',
  ): Locator {
    return this.dialog.getByRole('button', { name, exact: true });
  }

  status(): Locator {
    return this.dialog.getByRole('status');
  }

  alert(): Locator {
    return this.dialog.getByRole('alert');
  }
}
