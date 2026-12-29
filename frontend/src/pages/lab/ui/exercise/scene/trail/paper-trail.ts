export interface Trail {
  // What is inside each place, by the number of its door.
  readonly inside: readonly number[];
  readonly doors: readonly number[];
  readonly first: number;
  readonly startLegend: string;
  readonly picture: string;
  readonly question: string;
  readonly arrive: (inside: number) => string;
  readonly goTo: (door: number) => string;
  // Why there is nowhere to go from here, or nothing if the paper sends you to another place.
  readonly deadEnd: (door: number, inside: number) => string | null;
}

export interface Walk {
  readonly at: number;
  readonly followed: number;
  readonly story: string;
}

const STREET = [6, 4, 0, 7, 2, 9, 3, 5] as const;

export const RUST_TRAIL: Trail = {
  inside: STREET,
  doors: STREET.map((_, door) => door),
  first: 1,
  startLegend: 'Empezar en la casa',
  picture: 'Una calle con ocho casas numeradas, y alguien que va de una a otra',
  question: 'Desde la casa 1, ¿cuántos papeles hay que seguir para leer un 7?',
  arrive: (inside) => `Adentro hay un ${inside}.`,
  goTo: (door) => `la casa ${door}`,
  deadEnd: (_, inside) =>
    inside < STREET.length
      ? null
      : `No hay casa ${inside}: la calle termina en la ${STREET.length - 1}. Con un papel más, el programa se corta.`,
};

// The box 0 is not used: a 0 means «nowhere».
const BOXES = [0, 5, 0, 7, 2, 3, 0, 6, 4] as const;

export const GO_TRAIL: Trail = {
  inside: BOXES,
  doors: BOXES.map((_, door) => door).slice(1),
  first: 1,
  startLegend: 'Empezar en el casillero',
  picture: 'Una búsqueda del tesoro en ocho casilleros numerados',
  question: '¿En cuál está el tesoro, según dónde empieces?',
  arrive: (inside) =>
    inside === 0 ? 'Su papel dice 0: el tesoro está acá.' : `Su papel dice ${inside}.`,
  goTo: (door) => `el casillero ${door}`,
  deadEnd: (door, inside) =>
    inside === 0 ? `Un 0 no manda a ningún lado: el tesoro está en el casillero ${door}.` : null,
};

export function startAt({ inside, arrive, goTo }: Trail, door: number): Walk {
  return {
    at: door,
    followed: 0,
    story: `Estás en ${goTo(door)}. ${arrive(inside[door])}`,
  };
}

export function follow(trail: Trail, walk: Walk): Walk {
  const paper = trail.inside[walk.at];
  const end = trail.deadEnd(walk.at, paper);
  if (end !== null) return { ...walk, story: end };
  const place = trail.goTo(paper).replace(/^el /, 'al ').replace(/^la /, 'a la ');
  return {
    at: paper,
    followed: walk.followed + 1,
    story: `El papel decía ${paper}: fuiste ${place}. ${trail.arrive(trail.inside[paper])}`,
  };
}
