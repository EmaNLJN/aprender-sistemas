import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import type { Route } from '../../shared/config/url-grammar';
import TopBar from './TopBar';

const topBar = (view: Route, entry = createRef<HTMLDivElement>()) => (
  <TopBar
    view={view}
    languageSwitch={<div role="group" aria-label="Lenguaje del recorrido" />}
    accountEntryRef={entry}
  />
);

const menuButton = () => screen.getByRole('button', { name: /^(Menú|Cerrar)$/ });

describe('the top bar', () => {
  it('holds the brand, the menu, the languages and the host of the account', () => {
    const entry = createRef<HTMLDivElement>();
    render(topBar('atlas', entry));

    expect(screen.getByRole('link', { name: 'Taller, inicio' })).toHaveAttribute(
      'href',
      '#recorrido',
    );
    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Atlas');
    expect(screen.getByRole('group', { name: 'Lenguaje del recorrido' })).toBeInTheDocument();
    expect(entry.current?.id).toBe('account-entry');
  });

  it('opens and closes the menu of the small screens with its button', () => {
    render(topBar('atlas'));
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(menuButton());
    expect(menuButton()).toHaveAttribute('aria-expanded', 'true');
    expect(menuButton()).toHaveTextContent('Cerrar');

    fireEvent.click(menuButton());
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the menu when someone follows a link to the view on screen', () => {
    render(topBar('atlas'));
    fireEvent.click(menuButton());

    fireEvent.click(screen.getByRole('link', { name: 'Atlas' }));

    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(menuButton()).toHaveFocus();
  });

  it('closes the menu when another view arrives, even if no link of the menu asked for it', () => {
    const { rerender } = render(topBar('atlas'));
    fireEvent.click(menuButton());

    rerender(topBar('administracion'));

    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the menu with Escape and gives the focus back to its button', () => {
    render(topBar('atlas'));
    fireEvent.click(menuButton());
    screen.getByRole('link', { name: 'Sistemas' }).focus();

    fireEvent.keyDown(screen.getByRole('link', { name: 'Sistemas' }), { key: 'Escape' });

    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(menuButton()).toHaveFocus();
  });
});
