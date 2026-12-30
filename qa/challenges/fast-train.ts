import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy, numbersOf } from './inputs.ts';

const STATIONS = 200_000;
const TRIPS = 100_000;
const MOST_LINES = 18;

// The last station whose number does not go past the destination.
const lastBefore = (stations: readonly number[], destination: number) => {
  let [from, to] = [0, stations.length - 1];
  while (from < to) {
    const middle = Math.ceil((from + to) / 2);
    if (stations[middle] <= destination) from = middle;
    else to = middle - 1;
  }
  return from;
};

const linesAt = (station: number) => {
  let [rest, lines] = [station, 1];
  while (rest % 2 === 0 && lines < MOST_LINES) {
    rest /= 2;
    lines += 1;
  }
  return lines;
};

const rulerLines = numbersBy({
  count: STATIONS,
  valueAt: linesAt,
  rust: '{ let (mut t, mut z) = (i, 1); while t % 2 == 0 && z < 18 { t /= 2; z += 1; } z }',
  go: 'func() int { t, z := i, 1; for t%2 == 0 && z < 18 { t /= 2; z++ }; return z }()',
  say: 'la estación i, contando desde 0, tiene una línea más por cada vez que i se puede dividir por 2, sin pasar de 18, y la 0 tiene 18',
});

const tens = numbersBy({
  count: STATIONS,
  valueAt: (i) => i * 10,
  rust: 'i * 10',
  go: 'i * 10',
  say: '0, 10, 20… hasta 1 999 990, en total 200 000',
});

const trips = (say: string, rust: string, go: string, valueAt: (trip: number) => number) =>
  numbersBy({ count: TRIPS, valueAt, rust, go, say });

// Skip lists: how many stops a train with fast lines makes, over many trips.
export default challenge<[readonly number[], readonly number[], readonly number[]], number>({
  number: 411,
  rust: 'paradas',
  go: 'paradas',
  wants: aNumber,
  oracle: (stations, lines, destinations) => {
    let stops = 0;
    for (const destination of destinations) {
      let at = 0;
      for (let line = lines[0]; line >= 1; line -= 1)
        for (;;) {
          const next = lines.findIndex((own, station) => station > at && own >= line);
          if (next === -1 || stations[next] > destination) break;
          at = next;
          stops += 1;
        }
    }
    return stops;
  },
  quick: (stations, lines, destinations) => {
    // A station is a stop on the way to a later one when no station between them has more lines.
    const visited = [0];
    const stopsTo = [0];
    for (let station = 1; station < stations.length; station += 1) {
      while (lines[visited[visited.length - 1]] < lines[station]) visited.pop();
      visited.push(station);
      stopsTo.push(visited.length - 1);
    }
    return destinations.reduce(
      (stops, destination) => stops + stopsTo[lastBefore(stations, destination)],
      0,
    );
  },
  random: (random) => {
    const stations = [random(0, 3)];
    const lines = [0];
    const count = random(1, 9);
    while (stations.length < count) {
      stations.push(stations[stations.length - 1] + random(1, 3));
      lines.push(Math.min(random(1, 4), random(1, 4)));
    }
    lines[0] = Math.max(random(1, 4), ...lines);
    const last = stations[stations.length - 1];
    return [
      stations,
      lines,
      Array.from({ length: random(0, 4) }, () => random(stations[0], last + 3)),
    ];
  },
  say: (stations, lines, destinations) =>
    `Las estaciones son ${stations}. Las líneas de cada una: ${lines}. ${destinations === 'ninguno' ? 'No hay ningún viaje' : `Los viajes van hasta ${destinations}`}`,
  cases: [
    ['ejemplo', numbers(1, 3, 5, 7, 9), numbers(2, 1, 2, 1, 2), numbers(9)],
    ['ejemplo', numbers(10, 20, 30, 40), numbers(2, 1, 2, 1), numbers(40)],
    ['ejemplo', numbers(10, 20, 30), numbers(1, 1, 1), numbers(30, 20)],
    ['borde', numbers(5), numbers(1), numbers(5)],
    ['borde', numbers(2, 4, 6), numbers(2, 1, 2), numbers()],
    ['mejor', numbers(1, 2, 3, 4, 5), numbers(2, 1, 1, 1, 2), numbers(5)],
    ['borde', numbers(10, 20, 30), numbers(3, 2, 1), numbers(10)],
    ['borde', numbers(10, 20, 30), numbers(1, 1, 1), numbers(19)],
    ['borde', numbers(10, 20, 30), numbers(1, 1, 1), numbers(25)],
    ['borde', numbers(10, 20, 30), numbers(2, 1, 2), numbers(999)],
    ['borde', numbers(7), numbers(20), numbers(7, 8, 4_000_000_000)],
    ['tipico', numbers(1, 2, 3, 4, 5), numbers(3, 1, 2, 1, 3), numbers(4)],
    ['tipico', numbers(1, 2, 3, 4, 5, 6, 7), numbers(3, 1, 2, 1, 3, 1, 2), numbers(7)],
    ['tipico', numbers(1, 2, 3, 4, 5, 6, 7), numbers(3, 1, 2, 1, 3, 1, 2), numbers(6, 6, 6)],
    ['tipico', numbers(1, 2, 3, 4, 5, 6, 7), numbers(3, 1, 2, 1, 3, 1, 2), numbers(7, 2, 5, 1)],
    ['borde', numbers(0, 1, 2, 3, 4), numbers(5, 1, 1, 1, 5), numbers(3)],
    ['tipico', numbers(0, 1, 2, 3, 4, 5), numbers(5, 3, 1, 1, 3, 2), numbers(5)],
    ['tipico', numbers(3, 8, 9, 15, 21, 22, 40), numbers(4, 2, 4, 1, 3, 1, 4), numbers(39, 22, 40)],
    ['borde', numbers(0, 5, 10, 15, 20), numbers(20, 19, 2, 19, 20), numbers(20, 19, 16)],
    ['tipico', numbers(1, 2, 3, 4, 5, 6), numbers(6, 5, 4, 3, 2, 1), numbers(6, 3)],
    ['tipico', numbers(1, 2, 3, 4, 5, 6), numbers(6, 1, 2, 3, 4, 5), numbers(6, 5)],
    ['tipico', numbers(1, 2, 3, 4, 5, 6, 7, 8), numbers(3, 3, 1, 3, 1, 1, 2, 1), numbers(8, 7)],
    ['borde', numbers(0, 1_000_000_000, 4_000_000_000), numbers(2, 1, 2), numbers(4_000_000_000)],
    ['borde', numbers(0, 1_000_000_000, 4_000_000_000), numbers(1, 1, 1), numbers(3_999_999_999)],
    ['tipico', numbers(4, 6, 9, 13, 18, 24), numbers(2, 2, 1, 1, 2, 1), numbers(5, 12, 23, 100)],
    [
      'tipico',
      numbers(2, 3, 5, 8, 13, 21, 34, 55),
      numbers(4, 1, 1, 3, 1, 2, 1, 4),
      numbers(54, 33, 4),
    ],
    ['tipico', numbers(1, 2, 3, 4, 5, 6, 7, 8, 9), numbers(2, 1, 1, 1, 1, 1, 1, 1, 1), numbers(9)],
    ['tipico', numbers(1, 3, 5, 7, 9, 11), numbers(3, 1, 3, 1, 3, 1), numbers(2, 6, 10, 12)],
    [
      'peor',
      tens,
      rulerLines,
      trips(
        '7, 26, 45… de 19 en 19, en total 100 000 destinos',
        'i * 19 + 7',
        'i*19 + 7',
        (i) => i * 19 + 7,
      ),
    ],
    ['peor', tens, rulerLines, numbersOf([[1_999_999], TRIPS])],
    [
      'peor',
      tens,
      rulerLines,
      trips(
        '1 999 999, 1 999 980… bajando de 19 en 19, en total 100 000 destinos',
        '1999999 - i * 19',
        '1999999 - i*19',
        (i) => 1_999_999 - i * 19,
      ),
    ],
    [
      'peor',
      numbersBy({
        count: STATIONS,
        valueAt: (i) => i,
        rust: 'i',
        go: 'i',
        say: '0, 1, 2… hasta 199 999, en total 200 000',
      }),
      rulerLines,
      trips(
        '1, 3, 5… hasta 199 999, en total 100 000 destinos',
        'i * 2 + 1',
        'i*2 + 1',
        (i) => i * 2 + 1,
      ),
    ],
    [
      'peor',
      numbersBy({
        count: STATIONS,
        valueAt: (i) => i * 20_000,
        rust: 'i * 20000',
        go: 'i * 20000',
        say: '0, 20 000, 40 000… hasta 3 999 980 000, en total 200 000',
      }),
      rulerLines,
      trips(
        '13 más 40 000 por el resto de dividir j * 7919 por 100 000, con j desde 0 hasta 99 999',
        '(i * 7919 % 100000) * 40000 + 13',
        '(i*7919%100000)*40000 + 13',
        (i) => ((i * 7919) % 100_000) * 40_000 + 13,
      ),
    ],
  ],
});
