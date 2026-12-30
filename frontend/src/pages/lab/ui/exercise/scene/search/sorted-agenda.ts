export interface Agenda {
  // An empty text is a place with nobody, as in the exercise.
  readonly places: readonly string[];
  readonly going: { readonly name: string; readonly place: number } | null;
  readonly story: string;
}

export const NAMES = ['beto', 'ada', 'iris', 'teo'] as const;

export const FIRST_AGENDA: Agenda = {
  places: ['nora', 'hugo', 'sara'],
  going: null,
  story: 'La agenda tiene tres nombres. Elegí a quién anotar.',
};

export const choose = ({ places }: Agenda, name: string): Agenda => ({
  places,
  going: { name, place: 0 },
  story: `${name} empieza en el lugar 0, donde está ${places[0]}.`,
});

export function goDown(agenda: Agenda): Agenda {
  const { places, going } = agenda;
  if (going === null) return { ...agenda, story: 'Elegí a quién anotar.' };
  const { name, place } = going;
  const there = places[place] ?? '';
  if (there === name)
    return { places, going: null, story: `${name} ya estaba, en el lugar ${place}.` };
  if (there === '') {
    const found =
      place < places.length
        ? `En el lugar ${place} no hay nadie`
        : `El lugar ${place} no existía, y la lista se alargó`;
    const longer = Array.from(
      { length: Math.max(places.length, place + 1) },
      (_, index) => places[index] ?? '',
    );
    return {
      places: longer.map((old, index) => (index === place ? name : old)),
      going: null,
      story: `${found}: ${name} se queda ahí. Los demás no se movieron.`,
    };
  }
  const before = name < there;
  const next = before ? 2 * place + 1 : 2 * place + 2;
  const [order, side] = before ? ['antes', 'izquierda'] : ['después', 'derecha'];
  return {
    places,
    going: { name, place: next },
    story: `${name} viene ${order} que ${there}: baja a la ${side}, al lugar ${next}.`,
  };
}
