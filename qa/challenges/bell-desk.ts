import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy, type Input } from './inputs.ts';

const BELLS = 100_000;
const MINUTES = 100_000_000;
const PRIORITIES = 100_000;

const everyBell = (
  rust: string,
  go: string,
  valueAt: (index: number) => number,
  say: string,
): Input<readonly number[]> => numbersBy({ count: BELLS, valueAt, rust, go, say });

const allAtZero = everyBell('i * 0', '0', () => 0, '100 000, todas en el minuto 0');
const oneEachMinute = everyBell('i', 'i', (i) => i, '100 000, una en cada minuto desde el 0');
const allLong = everyBell(
  '100000000',
  '100000000',
  () => MINUTES,
  '100 000 000 de minutos cada una',
);

// The waiting bells of each priority, and a tree that tells which is the highest one with somebody.
function priorityQueues() {
  const leaves = 2 ** 17;
  const count = new Array<number>(2 * leaves).fill(0);
  const queues = new Map<number, { items: number[]; first: number }>();
  const change = (priority: number, by: number) => {
    for (let node = leaves + priority; node > 0; node >>= 1) count[node] += by;
  };
  const highest = () => {
    let node = 1;
    while (node < leaves) node = count[2 * node + 1] > 0 ? 2 * node + 1 : 2 * node;
    return node - leaves;
  };
  return {
    isEmpty: () => count[1] === 0,
    add: (priority: number, bell: number) => {
      const queue = queues.get(priority) ?? { items: [], first: 0 };
      queues.set(priority, queue);
      queue.items.push(bell);
      change(priority, 1);
    },
    next: () => {
      const queue = queues.get(highest());
      return queue === undefined ? 0 : queue.items[queue.first];
    },
    removeNext: () => {
      const priority = highest();
      const queue = queues.get(priority);
      if (queue !== undefined) queue.first += 1;
      change(priority, -1);
    },
  };
}

export default challenge<[readonly number[], readonly number[], readonly number[]], bigint>({
  number: 427,
  rust: 'suma_de_esperas',
  go: 'sumaDeEsperas',
  wants: aNumber,
  oracle: (arrives, lasts, priorities) => {
    // Minute by minute, looking at every bell to choose who gets that minute.
    const left = [...lasts];
    let waits = 0;
    let minute = 0;
    while (left.some((one) => one > 0)) {
      let chosen = -1;
      left.forEach((one, bell) => {
        if (one === 0 || arrives[bell] > minute) return;
        if (chosen === -1 || priorities[bell] > priorities[chosen]) chosen = bell;
      });
      if (chosen === -1) {
        minute = Math.min(...arrives.filter((_, bell) => left[bell] > 0));
        continue;
      }
      left[chosen] -= 1;
      minute += 1;
      if (left[chosen] === 0) waits += minute - arrives[chosen] - lasts[chosen];
    }
    return BigInt(waits);
  },
  quick: (arrives, lasts, priorities) => {
    const waiting = priorityQueues();
    const left = [...lasts];
    let waits = 0n;
    let minute = 0;
    let coming = 0;
    while (coming < arrives.length || !waiting.isEmpty()) {
      if (waiting.isEmpty()) minute = Math.max(minute, arrives[coming]);
      for (; coming < arrives.length && arrives[coming] <= minute; coming += 1) {
        waiting.add(priorities[coming], coming);
      }
      const bell = waiting.next();
      const untilNext = coming < arrives.length ? arrives[coming] - minute : Infinity;
      const span = Math.min(left[bell], untilNext);
      minute += span;
      left[bell] -= span;
      if (left[bell] > 0) continue;
      waiting.removeNext();
      waits += BigInt(minute - arrives[bell] - lasts[bell]);
    }
    return waits;
  },
  random: (random) => {
    const bells = random(0, 7);
    const arrives = Array.from({ length: bells }, () => random(0, 15)).sort((a, b) => a - b);
    return [
      arrives,
      arrives.map(() => random(1, 6)),
      arrives.map(() => (random(0, 4) === 0 ? PRIORITIES : random(1, 3))),
    ];
  },
  say: (arrives, lasts, priorities) =>
    arrives === 'ninguno'
      ? 'No suena ningún timbre'
      : `Llegadas: ${arrives}. Duraciones: ${lasts}. Prioridades: ${priorities}`,
  cases: [
    ['ejemplo', numbers(0, 1), numbers(5, 2), numbers(1, 1)],
    ['ejemplo', numbers(0, 2), numbers(5, 1), numbers(1, 2)],
    ['ejemplo', numbers(0, 10, 11), numbers(3, 4, 1), numbers(2, 2, 1)],
    ['borde', numbers(), numbers(), numbers()],
    ['mejor', numbers(7), numbers(3), numbers(4)],
    ['borde', numbers(0, 1), numbers(10, 1), numbers(5, 5)],
    ['borde', numbers(0, 0), numbers(5, 1), numbers(1, 2)],
    ['borde', numbers(0, 0), numbers(5, 1), numbers(3, 3)],
    ['borde', numbers(0, 0), numbers(1, 5), numbers(3, 3)],
    ['borde', numbers(0, 3), numbers(3, 2), numbers(1, 9)],
    ['borde', numbers(0, 1, 3), numbers(3, 2, 1), numbers(5, 1, 9)],
    ['borde', numbers(0, 100), numbers(5, 5), numbers(1, 1)],
    ['borde', numbers(0, 1, 2), numbers(5, 3, 3), numbers(1, 5, 1)],
    ['tipico', numbers(0, 1, 2, 3), numbers(10, 10, 10, 10), numbers(1, 2, 3, 4)],
    ['tipico', numbers(0, 1, 2, 3), numbers(10, 10, 10, 10), numbers(4, 3, 2, 1)],
    ['tipico', numbers(0, 2, 4, 6), numbers(3, 3, 3, 3), numbers(2, 2, 2, 2)],
    ['borde', numbers(1_000_000_000, 1_000_000_000), numbers(1, 1), numbers(1, 100_000)],
    ['borde', numbers(0, 1_000_000_000), numbers(2, 2), numbers(1, 1)],
    ['tipico', numbers(5, 6, 20, 21), numbers(4, 1, 4, 1), numbers(1, 2, 1, 2)],
    ['tipico', numbers(0, 1, 2, 2), numbers(8, 4, 2, 1), numbers(1, 2, 3, 3)],
    ['tipico', numbers(0, 0, 0, 0), numbers(4, 3, 2, 1), numbers(1, 1, 1, 1)],
    ['tipico', numbers(0, 0, 0, 0), numbers(4, 3, 2, 1), numbers(1, 2, 3, 4)],
    ['tipico', numbers(0, 2, 3, 5, 9), numbers(6, 2, 5, 1, 3), numbers(2, 5, 2, 9, 1)],
    ['tipico', numbers(1, 1, 4, 4, 4, 12), numbers(2, 6, 1, 3, 2, 2), numbers(3, 1, 3, 4, 1, 2)],
    ['tipico', numbers(0, 4, 5, 6, 7), numbers(5, 3, 3, 3, 3), numbers(2, 2, 3, 2, 3)],
    ['borde', numbers(0, 1, 2), numbers(3, 1, 1), numbers(1, 1, 100_000)],
    ['borde', numbers(0, 1, 2), numbers(5, 1, 1), numbers(1, 1, 9)],
    ['tipico', numbers(3, 4, 30, 31, 32), numbers(9, 2, 5, 5, 5), numbers(5, 6, 1, 2, 3)],
    [
      'tipico',
      numbers(0, 0, 1, 7, 7, 8, 9),
      numbers(3, 3, 4, 2, 5, 1, 1),
      numbers(2, 4, 4, 1, 6, 6, 2),
    ],
    [
      'tipico',
      numbers(0, 0, 0, 0, 0, 0, 0),
      numbers(1, 2, 3, 1, 2, 3, 1),
      numbers(1, 2, 5, 6, 7, 3, 4),
    ],
    ['peor', allAtZero, allLong, everyBell('1', '1', () => 1, 'todas 1')],
    [
      'peor',
      oneEachMinute,
      allLong,
      everyBell('i + 1', 'i + 1', (i) => i + 1, 'cada una más alta que la anterior, desde 1'),
    ],
    [
      'peor',
      oneEachMinute,
      allLong,
      everyBell(
        '100000 - i',
        '100000 - i',
        (i) => PRIORITIES - i,
        'cada una más baja que la anterior, desde 100 000',
      ),
    ],
    [
      'peor',
      everyBell(
        '1000000000 + i * 0',
        '1000000000',
        () => 1_000_000_000,
        '100 000, todas en el minuto 1 000 000 000',
      ),
      everyBell(
        '(i * 7919 % 100000 + 1) * 1000',
        '(i*7919%100000 + 1) * 1000',
        (i) => (((i * 7919) % 100_000) + 1) * 1000,
        'salteadas, de 1 000 a 100 000 000 de minutos',
      ),
      everyBell(
        'i % 1000 + 1',
        'i%1000 + 1',
        (i) => (i % 1000) + 1,
        'de 1 a 1 000, en orden y repitiéndose',
      ),
    ],
    [
      'peor',
      allAtZero,
      allLong,
      everyBell(
        'i * 7919 % 100000 + 1',
        'i*7919%100000 + 1',
        (i) => ((i * 7919) % PRIORITIES) + 1,
        'de 1 a 100 000, todas distintas y salteadas',
      ),
    ],
  ],
});
