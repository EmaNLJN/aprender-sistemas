import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import CampaignLock from './CampaignLock';

describe('CampaignLock', () => {
  it('lists every reason and links to the world', () => {
    render(
      <CampaignLock
        access={{
          allowed: false,
          reasons: [
            'Verificá las pruebas de «Repará el contador inmutable» (rust-02).',
            'Verificá las pruebas de «Elegí una ruta con if» (rust-06).',
          ],
          worldId: 'rust-world-1',
        }}
      />,
    );

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Verificá las pruebas de «Repará el contador inmutable» (rust-02).',
      'Verificá las pruebas de «Elegí una ruta con if» (rust-06).',
    ]);
    expect(screen.getByRole('link', { name: 'Ver mi mapa →' })).toHaveAttribute(
      'href',
      '?mundo=rust-world-1#campana',
    );
  });

  it('links an unknown world to the campaign map', () => {
    render(
      <CampaignLock
        access={{
          allowed: false,
          reasons: ['El enlace no corresponde a una misión de este mundo.'],
          worldId: null,
        }}
      />,
    );

    expect(screen.getByRole('link', { name: 'Ver mi mapa →' })).toHaveAttribute('href', '#campana');
  });
});
