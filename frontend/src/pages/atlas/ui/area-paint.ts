import type { PaintName } from '../../../shared/ui/miniature';

const PAINT_BY_AREA: Readonly<Record<string, PaintName>> = {
  Fundamentos: 'sky',
  'Datos y memoria': 'sun',
  'Control y errores': 'mint',
  Abstracción: 'rose',
  Herramientas: 'lilac',
  Concurrencia: 'brick',
};

export const paintOfArea = (area: string): PaintName => PAINT_BY_AREA[area] ?? 'mist';
