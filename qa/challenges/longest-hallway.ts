import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy } from './inputs.ts';

const ROOMS = 300_000;

const doorsOf = (from: readonly number[]) => {
  const doors: number[][] = from.map(() => []);
  for (let room = 1; room < from.length; room += 1) {
    doors[room].push(from[room]);
    doors[from[room]].push(room);
  }
  return doors;
};

// Walks the house from one room, and tells which room is the last one reached and how far it is.
const farthest = (doors: readonly number[][], start: number) => {
  const away = doors.map(() => -1);
  const queue = [start];
  away[start] = 0;
  for (let next = 0; next < queue.length; next += 1) {
    const room = queue[next];
    for (const other of doors[room]) {
      if (away[other] !== -1) continue;
      away[other] = away[room] + 1;
      queue.push(other);
    }
  }
  const room = queue[queue.length - 1];
  return { room, distance: away[room] };
};

const house = (say: string, rust: string, go: string, valueAt: (room: number) => number) =>
  numbersBy({ count: ROOMS, valueAt, rust, go, say });

// Binary trees: the longest way between two rooms of a house.
export default challenge<[readonly number[]], number>({
  number: 408,
  rust: 'camino_mas_largo',
  go: 'caminoMasLargo',
  wants: aNumber,
  oracle: (from) => {
    const doors = doorsOf(from);
    return from.reduce((longest, _, room) => Math.max(longest, farthest(doors, room).distance), 0);
  },
  quick: (from) => {
    // The farthest room from any room is one end of a longest way.
    const doors = doorsOf(from);
    return farthest(doors, farthest(doors, 0).room).distance;
  },
  random: (random) => {
    const from = [0];
    const used = [0];
    const count = random(1, 11);
    while (from.length < count) {
      const free = from.map((_, room) => room).filter((room) => used[room] < 2);
      // Leaning to the last rooms makes long hallways too.
      const chosen = free[Math.max(random(0, free.length - 1), random(0, free.length - 1))];
      used[chosen] += 1;
      used.push(0);
      from.push(chosen);
    }
    return [from];
  },
  say: (from) => (from.startsWith('300 000') ? `La casa tiene ${from}` : `Se entra desde: ${from}`),
  cases: [
    ['ejemplo', numbers(0, 0, 0)],
    ['ejemplo', numbers(0, 0, 1, 2)],
    ['ejemplo', numbers(0, 0, 0, 1)],
    ['borde', numbers(0)],
    ['mejor', numbers(0, 0)],
    ['borde', numbers(0, 0, 1)],
    ['borde', numbers(0, 0, 1, 1)],
    ['tipico', numbers(0, 0, 0, 1, 2)],
    ['tipico', numbers(0, 0, 0, 1, 1, 2, 2)],
    ['borde', numbers(0, 0, 1, 1, 2, 3)],
    ['borde', numbers(0, 0, 1, 1, 2, 3, 4, 5)],
    ['tipico', numbers(0, 0, 0, 1, 2, 3, 4)],
    ['tipico', numbers(0, 0, 0, 2, 3, 4)],
    ['tipico', numbers(0, 0, 0, 1, 3, 4)],
    ['borde', numbers(0, 0, 0, 1, 1, 3, 4, 5, 6)],
    ['borde', numbers(0, 0, 0, 2, 2, 3, 4, 5, 6)],
    ['tipico', numbers(0, 0, 1, 2, 3, 3, 4, 5)],
    ['tipico', numbers(0, 0, 1, 2, 2, 4, 5, 6)],
    ['tipico', numbers(0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6)],
    ['tipico', numbers(0, 0, 0, 2, 1, 4, 3, 6, 5)],
    ['tipico', numbers(0, 0, 1, 0, 2, 4, 3, 6, 7)],
    ['tipico', numbers(0, 0, 1, 1, 2, 2, 3, 4, 6, 8)],
    ['tipico', numbers(0, 0, 0, 1, 3, 3, 4, 5, 6, 7, 8)],
    ['tipico', numbers(0, 0, 1, 2, 3, 2, 5, 6, 0)],
    ['borde', numbers(0, 0, 0, 2, 2, 4, 3, 5, 6)],
    ['tipico', numbers(0, 0, 1, 1, 3, 3, 5, 5, 7, 7)],
    ['tipico', numbers(0, 0, 0, 1, 2, 2, 4, 5, 7, 6, 9)],
    [
      'peor',
      house(
        '300 000 cuartos en fila: a cada uno se entra desde el anterior',
        'if i == 0 { 0 } else { i - 1 }',
        'max(i-1, 0)',
        (room) => Math.max(room - 1, 0),
      ),
    ],
    [
      'peor',
      house(
        '300 000 cuartos en dos filas que salen de la entrada: a los cuartos 1 y 2 se entra desde el 0, y a cada uno de los demás, desde el que tiene dos menos',
        'if i < 2 { 0 } else { i - 2 }',
        'max(i-2, 0)',
        (room) => Math.max(room - 2, 0),
      ),
    ],
    [
      'peor',
      house(
        '300 000 cuartos: una fila hasta el 1 000, y de ese salen dos filas, con los pares por un lado y los impares por el otro',
        'if i == 0 { 0 } else if i <= 1000 { i - 1 } else if i <= 1002 { 1000 } else { i - 2 }',
        'func() int { if i <= 1000 { return max(i-1, 0) }; if i <= 1002 { return 1000 }; return i - 2 }()',
        (room) => {
          if (room <= 1000) return Math.max(room - 1, 0);
          return room <= 1002 ? 1000 : room - 2;
        },
      ),
    ],
    [
      'peor',
      house(
        '300 000 cuartos: un pasillo de cuartos impares, cada uno con un cuarto par al costado',
        'if i < 2 { 0 } else if i % 2 == 0 { i - 1 } else { i - 2 }',
        'max(i-2+(1-i%2), 0)',
        (room) => {
          if (room < 2) return 0;
          return room % 2 === 0 ? room - 1 : room - 2;
        },
      ),
    ],
    [
      'peor',
      house(
        '300 000 cuartos repartidos parejo: a cada uno se entra desde el que está en (su número - 1) / 2, sin decimales',
        'if i == 0 { 0 } else { (i - 1) / 2 }',
        '(i - 1) / 2',
        (room) => Math.max(Math.floor((room - 1) / 2), 0),
      ),
    ],
  ],
});
