export type Visitor = 'Ana' | 'Beto' | 'Caro';
export type Place = 'afuera' | 'mirando' | 'cambiando';

export interface Visits {
  readonly places: Readonly<Record<Visitor, Place>>;
  // Somebody broke the rule: the program is over.
  readonly cut: boolean;
  readonly story: string;
}

export const VISITORS: readonly Visitor[] = ['Ana', 'Beto', 'Caro'];

export const EMPTY_ROOM: Visits = {
  places: { Ana: 'afuera', Beto: 'afuera', Caro: 'afuera' },
  cut: false,
  story: 'La alcancía está sola. RefCell cuida la puerta.',
};

const OVER = 'El programa ya se cortó. Hay que empezar de nuevo.';
const WISH = { mirando: 'mirar', cambiando: 'cambiar' } as const;

// The last answer was for somebody else.
export const turnTo = (visits: Visits, who: Visitor): Visits => ({
  ...visits,
  story: visits.cut ? OVER : `${who} está ${visits.places[who]}.`,
});

export function enter(visits: Visits, who: Visitor, place: 'mirando' | 'cambiando'): Visits {
  const { places, cut } = visits;
  if (cut) return { ...visits, story: OVER };
  if (places[who] === 'mirando' && place === 'mirando')
    return { ...visits, story: `${who} ya estaba mirando.` };
  const inTheWay = VISITORS.find(
    (other) =>
      places[other] !== 'afuera' && (place === 'cambiando' || places[other] === 'cambiando'),
  );
  if (inTheWay !== undefined) {
    const reason =
      inTheWay === who ? `todavía estaba ${places[who]}` : `${inTheWay} está ${places[inTheWay]}`;
    return {
      ...visits,
      cut: true,
      story: `${who} quiso entrar a ${WISH[place]}, y ${reason}: el programa se corta.`,
    };
  }
  const next = { ...places, [who]: place };
  const looking = VISITORS.filter((other) => next[other] === 'mirando').length;
  const company =
    place === 'cambiando'
      ? ' No hay nadie más adentro.'
      : looking > 1
        ? ` Hay ${looking} mirando.`
        : '';
  return { places: next, cut, story: `${who} entró a ${WISH[place]}.${company}` };
}

export function leave(visits: Visits, who: Visitor): Visits {
  const { places, cut } = visits;
  if (cut) return { ...visits, story: OVER };
  if (places[who] === 'afuera') return { ...visits, story: `${who} ya estaba afuera.` };
  const next: Visits['places'] = { ...places, [who]: 'afuera' };
  const inside = VISITORS.filter((other) => next[other] !== 'afuera').length;
  const left =
    inside === 0
      ? 'No queda nadie adentro.'
      : `${inside === 1 ? 'Queda' : 'Quedan'} ${inside} adentro.`;
  return { places: next, cut, story: `${who} salió. ${left}` };
}
