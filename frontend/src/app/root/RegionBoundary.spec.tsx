import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RegionBoundary from './RegionBoundary';

const BROKEN = new Error('the page broke');

const Broken = () => {
  throw BROKEN;
};

describe('the boundary of a region', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('draws its children while nothing throws', () => {
    const { container } = render(
      <RegionBoundary message="No se pudo mostrar el Atlas.">
        <h1>Atlas</h1>
      </RegionBoundary>,
    );

    expect(container.innerHTML).toBe('<h1>Atlas</h1>');
    expect(console.error).not.toHaveBeenCalled();
  });

  it('empties only its region, and says which one in the console', () => {
    const { container } = render(
      <>
        <nav>Menú</nav>
        <RegionBoundary message="No se pudo mostrar el recorrido.">
          <Broken />
        </RegionBoundary>
      </>,
    );

    expect(container.innerHTML).toBe('<nav>Menú</nav>');
    expect(console.error).toHaveBeenCalledWith('No se pudo mostrar el recorrido.', BROKEN);
  });

  it('tries again when it has something else to show', () => {
    const region = (shown: string, page: ReactElement) => (
      <RegionBoundary message="No se pudo mostrar la página." shown={shown}>
        {page}
      </RegionBoundary>
    );
    const { container, rerender } = render(region('atlas', <Broken />));
    rerender(region('atlas', <h1>Atlas</h1>));
    expect(container.innerHTML).toBe('');

    rerender(region('metodo', <h1>Método</h1>));

    expect(container.innerHTML).toBe('<h1>Método</h1>');
  });

  it('draws the fallback and tells whoever asked to know', () => {
    const onFailed = vi.fn();

    const { container } = render(
      <RegionBoundary
        message="No se pudo mostrar el taller."
        fallback={<main id="main" />}
        onFailed={onFailed}
      >
        <Broken />
      </RegionBoundary>,
    );

    expect(container.innerHTML).toBe('<main id="main"></main>');
    expect(onFailed).toHaveBeenCalledTimes(1);
  });
});
