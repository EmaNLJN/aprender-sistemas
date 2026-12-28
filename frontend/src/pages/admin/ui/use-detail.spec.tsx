import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { expect, it } from 'vitest';
import useDetail from '../lib/use-detail';

const List = () => {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [listed, setListed] = useState(true);
  const detail = useDetail<string>(titleRef);
  return (
    <>
      <div hidden={detail.opened !== null}>
        <h3 ref={titleRef} tabIndex={-1}>
          Alumnos
        </h3>
        {listed ? (
          <button type="button" onClick={(event) => detail.open('Ana', event.currentTarget)}>
            Ver Ana
          </button>
        ) : null}
      </div>
      {detail.opened === null ? null : (
        <>
          <p>{detail.opened}</p>
          <button type="button" onClick={() => setListed(false)}>
            Quitar de la lista
          </button>
          <button type="button" onClick={detail.close}>
            Volver
          </button>
        </>
      )}
    </>
  );
};

it('returns the focus to the button that opened the detail', async () => {
  const user = userEvent.setup();
  render(<List />);
  await user.click(screen.getByRole('button', { name: 'Ver Ana' }));
  expect(screen.getByText('Ana')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Volver' }));
  expect(screen.getByRole('button', { name: 'Ver Ana' })).toHaveFocus();
});

it('takes the focus to the title when that button is no longer in the list', async () => {
  const user = userEvent.setup();
  render(<List />);
  await user.click(screen.getByRole('button', { name: 'Ver Ana' }));
  await user.click(screen.getByRole('button', { name: 'Quitar de la lista' }));
  await user.click(screen.getByRole('button', { name: 'Volver' }));
  expect(screen.getByRole('heading', { name: 'Alumnos' })).toHaveFocus();
});
