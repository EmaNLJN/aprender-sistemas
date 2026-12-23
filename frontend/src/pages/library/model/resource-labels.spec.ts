import { describe, expect, it } from 'vitest';
import type { GuideResource } from '../../../entities/guide';
import { costLabel, favoriteLabel, languageLabel, resultsLabel } from './resource-labels';

describe('languageLabel', () => {
  it.each<[GuideResource['languages'], string]>([
    [['rust'], 'Rust'],
    [['go'], 'Go'],
    [['both'], 'Go + Rust'],
    [['rust', 'go'], 'Rust + Go'],
    [['go', 'rust'], 'Go + Rust'],
  ])('labels %j as %s', (languages, label) => {
    expect(languageLabel(languages)).toBe(label);
  });
});

describe('the other labels', () => {
  it('names the access', () => {
    expect(costLabel('gratis')).toBe('Gratis');
    expect(costLabel('mixto')).toBe('Gratis + pago');
  });

  it('names the star after what it will do', () => {
    expect(favoriteLabel('A Tour of Go', false)).toBe('Guardar en favoritos: A Tour of Go');
    expect(favoriteLabel('A Tour of Go', true)).toBe('Quitar de favoritos: A Tour of Go');
  });

  it('counts the shown resources over the received list', () => {
    expect(resultsLabel(1, 15)).toBe('1 de 15 recursos · abrí cada uno a tu ritmo');
    expect(resultsLabel(0, 0)).toBe('0 de 0 recursos · abrí cada uno a tu ritmo');
  });
});
