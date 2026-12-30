import { challenge } from './challenge.ts';
import { aNumber, numbers, numbersBy } from './inputs.ts';

const TRILLION = 1_000_000_000_000;
const ALL = 100_000;

const hugeHoles = numbersBy({
  count: ALL,
  valueAt: () => TRILLION,
  rust: 'i * 0 + 1000000000000',
  go: 'i*0 + 1000000000000',
  say: '100 000 de 1 000 000 000 000',
});

// Allocation: how many requests fit when each one is cut from the biggest hole.
export default challenge<[readonly number[], readonly number[]], number>({
  number: 439,
  rust: 'pedidos_que_entran',
  go: 'pedidosQueEntran',
  wants: aNumber,
  oracle: (holes, requests) => {
    const free = [...holes];
    let served = 0;
    for (const request of requests) {
      const biggest = free.indexOf(Math.max(...free));
      if (biggest >= 0 && free[biggest] >= request) {
        free[biggest] -= request;
        served += 1;
      }
    }
    return served;
  },
  quick: (holes, requests) => {
    // A tournament: each node keeps the biggest hole below it, and one walk down finds which one.
    let leaves = 1;
    while (leaves < holes.length) leaves *= 2;
    const best = new Array<number>(2 * leaves).fill(0);
    holes.forEach((hole, index) => (best[leaves + index] = hole));
    for (let node = leaves - 1; node > 0; node -= 1)
      best[node] = Math.max(best[2 * node], best[2 * node + 1]);
    let served = 0;
    for (const request of requests) {
      if (best[1] < request) continue;
      let node = 1;
      while (node < leaves) node = best[2 * node] === best[node] ? 2 * node : 2 * node + 1;
      best[node] -= request;
      for (let up = node >> 1; up > 0; up >>= 1)
        best[up] = Math.max(best[2 * up], best[2 * up + 1]);
      served += 1;
    }
    return served;
  },
  random: (random) => [
    Array.from({ length: random(0, 5) }, () => random(1, 12)),
    Array.from({ length: random(0, 9) }, () => random(1, 9)),
  ],
  say: (holes, requests) => `Huecos: ${holes}. Pedidos: ${requests}`,
  cases: [
    ['ejemplo', numbers(10, 7), numbers(6, 7, 5)],
    ['ejemplo', numbers(20), numbers(8, 8, 8)],
    ['ejemplo', numbers(3, 9, 4), numbers(2, 2)],
    ['borde', numbers(), numbers(1, 2)],
    ['borde', numbers(5, 6), numbers()],
    ['borde', numbers(), numbers()],
    ['mejor', numbers(100), numbers(1)],
    ['borde', numbers(5), numbers(5)],
    ['borde', numbers(5), numbers(6)],
    ['borde', numbers(5), numbers(5, 1)],
    ['borde', numbers(4), numbers(9, 3, 1)],
    ['borde', numbers(8), numbers(5, 4, 3)],
    ['borde', numbers(4, 4), numbers(8)],
    ['tipico', numbers(5, 10), numbers(5, 10)],
    ['tipico', numbers(10, 6), numbers(5, 6, 5)],
    ['tipico', numbers(6, 10), numbers(6, 10)],
    ['tipico', numbers(7, 12, 9), numbers(10, 8, 9, 7, 2)],
    ['tipico', numbers(15, 4, 4), numbers(3, 3, 12, 4, 4, 4)],
    ['tipico', numbers(9, 9, 9), numbers(5, 5, 5, 5, 4, 4)],
    ['tipico', numbers(30, 8), numbers(8, 8, 8, 8, 8)],
    ['tipico', numbers(2, 3, 5, 7, 11), numbers(6, 6, 5, 4, 3, 2, 1)],
    ['tipico', numbers(1, 1, 1), numbers(1, 1, 1, 1)],
    ['tipico', numbers(50, 20), numbers(60, 30, 25, 20, 15, 5)],
    ['borde', numbers(TRILLION, TRILLION), numbers(TRILLION, 1, TRILLION - 1, 1)],
    ['borde', numbers(TRILLION), numbers(999_999_999_999, 1, 1)],
    ['borde', numbers(4_294_967_297), numbers(4_294_967_297, 1)],
    ['tipico', numbers(13, 8, 21), numbers(9, 14, 13, 8, 4, 4, 4)],
    [
      'peor',
      hugeHoles,
      numbersBy({
        count: ALL,
        valueAt: () => 1,
        rust: 'i * 0 + 1',
        go: 'i*0 + 1',
        say: '100 000 de 1',
      }),
    ],
    [
      'peor',
      numbersBy({
        count: ALL,
        valueAt: (i) => (i + 1) * 10_000_000,
        rust: '(i + 1) * 10000000',
        go: '(i + 1) * 10000000',
        say: '100 000: de 10 000 000, 20 000 000, 30 000 000 y así, hasta 1 000 000 000 000',
      }),
      numbersBy({
        count: ALL,
        valueAt: () => 500_000_000_000,
        rust: 'i * 0 + 500000000000',
        go: 'i*0 + 500000000000',
        say: '100 000 de 500 000 000 000',
      }),
    ],
    [
      'peor',
      numbersBy({
        count: ALL,
        valueAt: () => 1_000,
        rust: 'i * 0 + 1000',
        go: 'i*0 + 1000',
        say: '100 000 de 1 000',
      }),
      numbersBy({
        count: ALL,
        valueAt: (i) => (i % 2 === 0 ? 1_001 : 1),
        rust: 'if i % 2 == 0 { 1001 } else { 1 }',
        go: '1 + 1000*((i+1)%2)',
        say: '100 000: uno de 1 001 y uno de 1, así una y otra vez',
      }),
    ],
    [
      'peor',
      hugeHoles,
      numbersBy({
        count: ALL,
        valueAt: (i) => (i + 1) * 100_000,
        rust: '(i + 1) * 100000',
        go: '(i + 1) * 100000',
        say: '100 000: de 100 000, 200 000, 300 000 y así, hasta 10 000 000 000',
      }),
    ],
    [
      'peor',
      numbersBy({
        count: ALL,
        valueAt: (i) => i + 1,
        rust: 'i + 1',
        go: 'i + 1',
        say: '100 000: de 1, 2, 3 y así, hasta 100 000',
      }),
      numbersBy({
        count: ALL,
        valueAt: () => 3,
        rust: 'i * 0 + 3',
        go: 'i*0 + 3',
        say: '100 000 de 3',
      }),
    ],
  ],
});
