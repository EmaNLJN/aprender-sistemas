import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SkipLink from './SkipLink';

describe('the skip link', () => {
  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  });

  it('has the markup of the page', () => {
    const { container } = render(<SkipLink />);

    expect(container.innerHTML).toBe('<a class="skip-link" href="#main">Ir al contenido</a>');
  });

  it('focuses #main, scrolls it to the start and keeps the address', () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    });
    render(
      <>
        <SkipLink />
        <main id="main" tabIndex={-1} />
      </>,
    );

    const followed = fireEvent.click(screen.getByRole('link', { name: 'Ir al contenido' }));

    expect(document.getElementById('main')).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
    // The click is cancelled: following #main would change the address the router reads.
    expect(followed).toBe(false);
  });
});
