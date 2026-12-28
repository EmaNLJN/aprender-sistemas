import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import TopBar from './TopBar';

function openTopBar(entry = createRef<HTMLDivElement>()) {
  render(
    <TopBar
      view="atlas"
      languageSwitch={<div role="group" aria-label="Lenguaje del recorrido" />}
      accountEntryRef={entry}
    />,
  );
  return screen.getByRole('button', { name: 'Menú' });
}

describe('the top bar', () => {
  it('holds the brand, the menu, the languages and the host of the account', () => {
    const entry = createRef<HTMLDivElement>();
    openTopBar(entry);

    expect(screen.getByRole('link', { name: 'Taller, inicio' })).toHaveAttribute(
      'href',
      '#recorrido',
    );
    expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Atlas');
    expect(screen.getByRole('group', { name: 'Lenguaje del recorrido' })).toBeInTheDocument();
    expect(entry.current?.id).toBe('account-entry');
  });

  it('opens and closes the menu of the small screens with its button', () => {
    const button = openTopBar();
    expect(button).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(button).toHaveTextContent('Cerrar');

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the menu when someone follows one of its links', () => {
    const button = openTopBar();
    fireEvent.click(button);

    fireEvent.click(screen.getByRole('link', { name: 'Sistemas' }));

    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the menu with Escape and gives the focus back to its button', () => {
    const button = openTopBar();
    fireEvent.click(button);
    screen.getByRole('link', { name: 'Sistemas' }).focus();

    fireEvent.keyDown(screen.getByRole('link', { name: 'Sistemas' }), { key: 'Escape' });

    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });
});
