import type { Locator, Page } from '@playwright/test';
import type { AdminPage } from './admin';

export type UsageViewName = 'Resumen' | 'Ejercicios' | 'Alumnos' | 'Ejecuciones';

export class UsagePage {
  constructor(
    readonly page: Page,
    private readonly admin: AdminPage,
  ) {}

  async open(): Promise<void> {
    await this.admin.open();
    await this.admin.button('Uso del taller').click();
  }

  views(): Locator {
    return this.admin.region.getByRole('group', { name: 'Vistas de Uso del taller' });
  }

  async openView(name: UsageViewName): Promise<void> {
    await this.views().getByRole('button', { name, exact: true }).click();
  }

  heading(name: string): Locator {
    return this.admin.region.getByRole('heading', { name, exact: true });
  }

  table(name: string): Locator {
    return this.admin.region.getByRole('table', { name, exact: true });
  }

  row(table: string, name: RegExp): Locator {
    return this.table(table).getByRole('row', { name });
  }

  field(label: string): Locator {
    return this.admin.field(label);
  }

  button(name: string): Locator {
    return this.admin.button(name);
  }

  figure(label: string): Locator {
    return this.admin.region.locator('dt', { hasText: label }).locator('..');
  }

  periodForm(): Locator {
    return this.admin.region.getByRole('form', { name: 'Período' });
  }

  async applyPeriod(
    from: string,
    to: string,
    granularity?: 'Día' | 'Semana' | 'Mes',
  ): Promise<void> {
    const form = this.periodForm();
    await form.getByLabel('Desde', { exact: true }).fill(from);
    await form.getByLabel('Hasta', { exact: true }).fill(to);
    if (granularity !== undefined) {
      await form.getByLabel('Agrupar por', { exact: true }).selectOption({ label: granularity });
    }
    await form.getByRole('button', { name: 'Aplicar' }).click();
  }

  chart(name: string): Locator {
    return this.admin.region.getByRole('region', { name, exact: true });
  }

  bars(name: string): Locator {
    return this.chart(name).locator('[aria-hidden="true"] path');
  }

  async drawnSeries(name: string): Promise<number> {
    return this.bars(name).evaluateAll(
      (paths) =>
        paths.filter((path) => {
          const { width, height } = path.getBoundingClientRect();
          return width > 0 && height > 0;
        }).length,
    );
  }
}
