// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { resetSession, stubDialogs, withReplies } from './render-access';

const PICTURE = 'Una torre con la puerta abierta e iluminada, y una persona por entrar';

beforeAll(stubDialogs);
beforeEach(() => resetSession());

describe('the picture of the access', () => {
  it('stands beside the form on the access page', () => {
    withReplies([]);
    expect(screen.getByRole('img', { name: PICTURE })).toBeInTheDocument();
  });

  it('stays out of the dialog that asks to sign in again over the workshop', () => {
    withReplies([], { presentation: 'dialog', reason: 'expired' });
    expect(screen.getByRole('button', { name: 'Ingresar' })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: PICTURE })).toBeNull();
  });
});
