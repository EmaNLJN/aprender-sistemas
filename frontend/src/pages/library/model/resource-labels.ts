import type { GuideResource } from '../../../entities/guide';

export function languageLabel(languages: GuideResource['languages']): string {
  if (languages.includes('both')) return 'Go + Rust';
  return languages.map((language) => (language === 'rust' ? 'Rust' : 'Go')).join(' + ');
}

export function costLabel(cost: GuideResource['cost']): string {
  return cost === 'gratis' ? 'Gratis' : 'Gratis + pago';
}

export function favoriteLabel(title: string, isFavorite: boolean): string {
  return `${isFavorite ? 'Quitar de' : 'Guardar en'} favoritos: ${title}`;
}

export function resultsLabel(shown: number, total: number): string {
  return `${shown} de ${total} recursos · abrí cada uno a tu ritmo`;
}
