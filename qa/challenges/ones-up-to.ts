import { challenge } from './challenge.ts';
import { aNumber, whole } from './inputs.ts';

const MAXIMUM = 100_000_000_000_000_000n;
const POWER = 1n << 56n;

const onesIn = (value: bigint) => BigInt(value.toString(2).replaceAll('0', '').length);

// Bits: how many ones there are in all the numbers from 0 to n, written in binary.
export default challenge<[bigint], bigint>({
  number: 431,
  rust: 'luces',
  go: 'luces',
  wants: aNumber,
  oracle: (last) => {
    let total = 0n;
    for (let value = 0n; value <= last; value += 1n) total += onesIn(value);
    return total;
  },
  quick: (last) => {
    // Takes off the highest wire: below the power it is a full board, and the rest repeats itself.
    const upTo = (value: bigint): bigint => {
      if (value === 0n) return 0n;
      const wires = BigInt(value.toString(2).length - 1);
      const power = 1n << wires;
      const rest = value - power;
      return wires * (power / 2n) + rest + 1n + upTo(rest);
    };
    return upTo(last);
  },
  random: (random) => [BigInt(random(0, 600))],
  say: (last) => `El tablero muestra del 0 al ${last}`,
  cases: [
    ['ejemplo', whole(2n)],
    ['ejemplo', whole(5n)],
    ['ejemplo', whole(10n)],
    ['mejor', whole(0n)],
    ['borde', whole(1n)],
    ['borde', whole(3n)],
    ['borde', whole(4n)],
    ['tipico', whole(6n)],
    ['borde', whole(7n)],
    ['borde', whole(8n)],
    ['tipico', whole(12n)],
    ['borde', whole(15n)],
    ['borde', whole(16n)],
    ['borde', whole(17n)],
    ['tipico', whole(22n)],
    ['borde', whole(31n)],
    ['borde', whole(32n)],
    ['tipico', whole(37n)],
    ['borde', whole(63n)],
    ['borde', whole(64n)],
    ['tipico', whole(100n)],
    ['tipico', whole(1000n)],
    ['borde', whole(1023n)],
    ['borde', whole(1025n)],
    ['tipico', whole(12_345n)],
    ['borde', whole(65_536n)],
    ['tipico', whole(99_999n)],
    ['peor', whole(MAXIMUM)],
    ['peor', whole(MAXIMUM - 1n)],
    ['peor', whole(POWER - 1n)],
    ['peor', whole(POWER)],
    ['peor', whole(POWER + 1n)],
    ['peor', whole(77_777_777_777_777_777n)],
  ],
});
