import { Factory } from 'fishery';
import type { GuideResource } from '../../../entities/guide';

export const guideResourceFactory = Factory.define<GuideResource>(({ sequence }) => ({
  id: `resource-${sequence}`,
  title: `Recurso ${sequence}`,
  url: `https://example.test/${sequence}`,
  languages: ['rust'],
  category: 'lectura',
  cost: 'gratis',
  format: 'Formato de prueba',
  description: 'Texto de prueba.',
  why: 'Motivo de prueba.',
  caveat: 'Advertencia de prueba.',
  featured: false,
}));
