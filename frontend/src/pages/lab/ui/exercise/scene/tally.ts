import { counted } from '../../../../../shared/lib/counted';

// «Va 1 viaje», «Van 2 viajes».
export const tally = (count: number, singular: string, plural: string) =>
  `${count === 1 ? 'Va' : 'Van'} ${counted(count, singular, plural)}`;
