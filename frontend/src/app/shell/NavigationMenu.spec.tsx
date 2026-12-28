import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Route } from '../../shared/config/url-grammar';
import NavigationMenu from './NavigationMenu';

const menu = (current: Route | null, onNavigate = () => undefined) => (
  <NavigationMenu current={current} onNavigate={onNavigate} />
);

function menuLinks() {
  const navigation = screen.getByRole('navigation', { name: 'Navegación principal' });
  return within(navigation).getAllByRole('link');
}

describe('the navigation menu', () => {
  it('lists the eight views with their links and names', () => {
    render(menu('recorrido'));

    expect(menuLinks().map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Recorrido', '#recorrido'],
      ['Laboratorio', '?#laboratorio'],
      ['Campaña', '#campana'],
      ['Sistemas', '#sistemas'],
      ['Atlas', '#atlas'],
      ['Biblioteca', '#biblioteca'],
      ['Proyecto', '#proyecto'],
      ['Método', '#metodo'],
    ]);
  });

  it('marks only the current view', () => {
    render(menu('sistemas'));

    expect(screen.getByRole('link', { current: 'page' })).toHaveAttribute('href', '#sistemas');
  });

  it.each([['administracion' as const], [null]])('marks no view with %s on screen', (route) => {
    render(menu(route));

    expect(menuLinks().filter((link) => link.hasAttribute('aria-current'))).toEqual([]);
  });

  it('tells when someone follows a link', () => {
    const onNavigate = vi.fn();
    render(menu('recorrido', onNavigate));

    fireEvent.click(screen.getByRole('link', { name: 'Atlas' }));

    expect(onNavigate).toHaveBeenCalledTimes(1);
  });
});
