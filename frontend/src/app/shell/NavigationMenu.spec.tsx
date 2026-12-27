import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import NavigationMenu from './NavigationMenu';

const COUNTS = { campana: 4, sistemas: 25, laboratorio: 274, biblioteca: 15 };

function menuLinks() {
  const menu = screen.getByRole('navigation', { name: 'Navegación principal' });
  return within(menu).getAllByRole('link');
}

describe('the navigation menu', () => {
  it('lists the eight views with their links and texts', () => {
    render(<NavigationMenu current="recorrido" counts={COUNTS} />);

    expect(menuLinks().map((link) => link.getAttribute('href'))).toEqual([
      '#recorrido',
      '#campana',
      '#sistemas',
      '#atlas',
      '?#laboratorio',
      '#biblioteca',
      '#proyecto',
      '#metodo',
    ]);
    expect(menuLinks().map((link) => link.textContent)).toEqual([
      '↗ Mi recorrido',
      '✳ Campaña 4',
      '▧ Sistemas 25',
      '{ } Atlas del lenguaje',
      '⌁ Laboratorio 274',
      '▤ Biblioteca 15',
      '⌘ Mi proyecto',
      '✎ Método y notas',
    ]);
  });

  it('marks no view on the administration route', () => {
    render(<NavigationMenu current="administracion" counts={COUNTS} />);

    expect(menuLinks().filter((link) => link.hasAttribute('aria-current'))).toEqual([]);
  });

  it('draws the counted links with the markup of the page', () => {
    render(<NavigationMenu current={null} counts={COUNTS} />);
    const [, campaign, , , lab, library] = menuLinks();

    expect(campaign.outerHTML).toBe(
      '<a href="#campana" data-view="campana"><span class="nav-symbol" aria-hidden="true">✳</span> Campaña <span class="nav-count">4</span></a>',
    );
    expect(lab.outerHTML).toBe(
      '<a href="?#laboratorio" data-view="laboratorio"><span class="nav-symbol" aria-hidden="true">⌁</span> Laboratorio <span class="nav-count lab-nav-count">274</span></a>',
    );
    expect(library.outerHTML).toBe(
      '<a href="#biblioteca" data-view="biblioteca"><span class="nav-symbol" aria-hidden="true">▤</span> Biblioteca <span class="nav-count" id="resource-count">15</span></a>',
    );
  });

  it('marks only the current view', () => {
    render(<NavigationMenu current="sistemas" counts={COUNTS} />);

    expect(screen.getByRole('link', { current: 'page' })).toHaveAttribute('href', '#sistemas');
  });

  it('draws neither counts nor a current view before the content', () => {
    render(<NavigationMenu current={null} counts={{}} />);

    expect(menuLinks()[1].textContent).toBe('✳ Campaña');
    expect(document.querySelector('.nav-count')).toBeNull();
    expect(screen.queryByRole('link', { current: 'page' })).toBeNull();
  });
});
