import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { focusMain } from './focus-main';

const Workshop = () => (
  <>
    <a href="#atlas">Atlas</a>
    <main id="main" tabIndex={-1}>
      <h2 tabIndex={-1}>Administración</h2>
    </main>
  </>
);

describe('focusMain', () => {
  it('takes the focus to #main from outside the page', () => {
    render(<Workshop />);
    screen.getByRole('link').focus();

    focusMain();

    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('leaves the focus where the page took it as it opened', () => {
    render(<Workshop />);
    screen.getByRole('heading').focus();

    focusMain();

    expect(screen.getByRole('heading')).toHaveFocus();
  });
});
