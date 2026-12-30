export interface Room {
  readonly places: readonly number[];
  // The place of who has just arrived, while it is not settled.
  readonly climbing: number | null;
  readonly story: string;
}

export const URGENCIES = [1, 4, 7, 10] as const;
const ROOM = 7;

export const FIRST_ROOM: Room = {
  places: [9, 6, 4, 5, 2],
  climbing: null,
  story: 'Hay cinco personas. El caso más urgente, el 9, está en el lugar 0.',
};

const above = (place: number) => Math.floor((place - 1) / 2);

export function arrive(room: Room, urgency: number): Room {
  const { places, climbing } = room;
  if (climbing !== null)
    return { ...room, story: `Primero tiene que acomodarse el ${places[climbing]}.` };
  if (places.length === ROOM)
    return { ...room, story: 'En este dibujo entran siete. Empezá de nuevo para ver a otras.' };
  const place = places.length;
  const boss = above(place);
  return {
    places: [...places, urgency],
    climbing: place,
    story: `Llegó un ${urgency}: se anota en el lugar ${place}. Arriba tiene al ${places[boss]}, en el lugar ${boss}.`,
  };
}

export function compare(room: Room): Room {
  const { places, climbing } = room;
  if (climbing === null) {
    const next =
      places.length === ROOM ? 'Ya llegaron las siete que entran.' : 'Hacé llegar a alguien.';
    return { ...room, story: `No hay nadie acomodándose. ${next}` };
  }
  const boss = above(climbing);
  const [mine, other] = [places[climbing], places[boss]];
  if (mine <= other)
    return {
      places,
      climbing: null,
      story: `El ${mine} no es más urgente que el ${other}: se queda en el lugar ${climbing}.`,
    };
  const arrived = boss === 0;
  return {
    places: places.map((urgency, place) =>
      place === boss ? mine : place === climbing ? other : urgency,
    ),
    climbing: arrived ? null : boss,
    story: `El ${mine} es más urgente que el ${other}: cambian de lugar. ${
      arrived ? 'Llegó arriba de todo.' : `Ahora está en el lugar ${boss}.`
    }`,
  };
}
