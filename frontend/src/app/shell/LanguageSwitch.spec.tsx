import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import LanguageSwitch from './LanguageSwitch';

describe('the language switch', () => {
  it('has the markup of the page, with the active language pressed', () => {
    const { container } = render(<LanguageSwitch active="rust" onChoose={() => undefined} />);

    expect(container.innerHTML).toBe(
      '<div class="language-switch" role="group" aria-label="Lenguaje del recorrido"><button data-language="rust" aria-pressed="true">Rust <span class="recommended-dot" aria-hidden="true"></span></button><button data-language="go" aria-pressed="false">Go</button></div>',
    );
  });

  it('presses Go when it is the active language', () => {
    render(<LanguageSwitch active="go" onChoose={() => undefined} />);

    expect(screen.getByRole('button', { name: 'Go', pressed: true })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rust', pressed: false })).toBeInTheDocument();
  });

  it('carries no aria-pressed before the content', () => {
    render(<LanguageSwitch active={null} onChoose={() => undefined} />);

    for (const button of screen.getAllByRole('button'))
      expect(button).not.toHaveAttribute('aria-pressed');
  });

  it('hands the chosen language to onChoose', () => {
    const onChoose = vi.fn();
    render(<LanguageSwitch active="rust" onChoose={onChoose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rust' }));

    expect(onChoose.mock.calls).toEqual([['go'], ['rust']]);
  });
});
