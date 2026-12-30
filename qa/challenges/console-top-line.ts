import { challenge } from './challenge.ts';
import { aText, number, text, textOf } from './inputs.ts';

const KEYS = ['a', 'b', 'c', '1', '2', '/', '/', '<', '<'];

export default challenge<[string, number, number], string>({
  number: 425,
  rust: 'renglon_de_arriba',
  go: 'renglonDeArriba',
  wants: aText,
  oracle: (keys, width, height) => {
    // A screen with all its rows: moving up copies each one to the row above.
    const screen = Array.from({ length: height }, () => '');
    let row = 0;
    const nextRow = () => {
      if (row < height - 1) {
        row += 1;
        return;
      }
      for (let at = 0; at < height - 1; at += 1) screen[at] = screen[at + 1];
      screen[row] = '';
    };
    for (const key of keys) {
      if (key === '/') nextRow();
      else if (key === '<') screen[row] = screen[row].slice(0, -1);
      else {
        if (screen[row].length === width) nextRow();
        screen[row] += key;
      }
    }
    return screen[0];
  },
  quick: (keys, width, height) => {
    // Every line that was ever written stays; the screen shows the last ones.
    const lines: string[][] = [[]];
    for (const key of keys) {
      const line = lines[lines.length - 1];
      if (key === '/') lines.push([]);
      else if (key === '<') line.pop();
      else if (line.length === width) lines.push([key]);
      else line.push(key);
    }
    return lines[Math.max(0, lines.length - height)].join('');
  },
  random: (random) => [
    Array.from({ length: random(0, 20) }, () => KEYS[random(0, KEYS.length - 1)]).join(''),
    random(1, 4),
    random(1, 4),
  ],
  say: (keys, width, height) => `Teclas: ${keys}. Ancho: ${width}. Alto: ${height}`,
  cases: [
    ['ejemplo', text('hola/chau'), number(10), number(3)],
    ['ejemplo', text('abcdef'), number(4), number(2)],
    ['ejemplo', text('uno/dos/tres'), number(10), number(2)],
    ['borde', text(''), number(5), number(3)],
    ['mejor', text('a'), number(1), number(1)],
    ['borde', text('abcd'), number(4), number(1)],
    ['borde', text('abcde'), number(4), number(1)],
    ['borde', text('abcd/'), number(4), number(1)],
    ['borde', text('abcd/x'), number(4), number(2)],
    ['tipico', text('abcd//x'), number(4), number(2)],
    ['borde', text('<ab'), number(5), number(2)],
    ['borde', text('<<<'), number(3), number(3)],
    ['borde', text('ab/<<c'), number(5), number(2)],
    ['tipico', text('ab/<c'), number(5), number(1)],
    ['borde', text('abcd<e'), number(4), number(1)],
    ['borde', text('abcd<'), number(4), number(2)],
    ['borde', text('abcde<<'), number(4), number(2)],
    ['borde', text('abcde<<f'), number(4), number(1)],
    ['tipico', text('abcd<ef'), number(4), number(1)],
    ['tipico', text('ab//'), number(5), number(3)],
    ['tipico', text('ab///'), number(5), number(3)],
    ['borde', text('abc'), number(1), number(3)],
    ['borde', text('abc'), number(1), number(1)],
    ['tipico', text('12/34/56'), number(2), number(2)],
    ['tipico', text('abcdefghij'), number(3), number(3)],
    ['tipico', text('abc<<<<x'), number(10), number(2)],
    ['tipico', text('12345/<67'), number(5), number(2)],
    ['tipico', text('1234567<<<<8'), number(3), number(2)],
    ['tipico', text('gato</perro<<a/pez'), number(10), number(3)],
    ['tipico', text('uno/dos/tres/cua<<<<<<5'), number(4), number(3)],
    ['peor', textOf(['ab/', 333_333]), number(1000), number(1000)],
    ['peor', textOf(['/', 1_000_000]), number(1000), number(1000)],
    ['peor', textOf(['7/', 500_000]), number(1000), number(999)],
    ['peor', textOf(['abcdefghij', 100_000]), number(1), number(1000)],
    ['peor', textOf(['x', 1_000_000]), number(1000), number(1000)],
  ],
});
