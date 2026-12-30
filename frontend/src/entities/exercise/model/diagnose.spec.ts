import { describe, expect, it } from 'vitest';
import { diagnose } from './diagnose';

const FALLBACK = {
  explanation:
    'La ejecución no terminó correctamente. La salida original, abajo, muestra el diagnóstico que necesitamos interpretar.',
  action:
    'Empezá por el primer error y comparalo con la firma y el comportamiento pedidos. Pedí una pista si todavía no encontrás la causa.',
};

const RUST: [stderr: string, explanationStart: string][] = [
  ['error[E0382]: borrow of moved value: `s`', 'Ese valor ya se movió.'],
  ['error[E0502]: cannot borrow `v` as mutable', 'Los préstamos que se superponen'],
  [
    'error[E0384]: cannot assign twice to immutable variable `nivel`',
    'Estás intentando modificar un binding',
  ],
  ['error[E0308]: mismatched types', 'La expresión devuelve un tipo distinto'],
  ['error[E0597]: `x` does not live long enough', 'Una referencia necesita apuntar'],
  [
    'error[E0277]: the trait bound `T: Ord` is not satisfied',
    'La operación necesita un comportamiento',
  ],
  [
    'error[E0428]: the name `main` is defined multiple times',
    'Hay dos definiciones con el mismo nombre.',
  ],
  ['error: unexpected closing delimiter: `}`', 'La estructura del código no coincide'],
];
const GO: [stderr: string, explanationStart: string][] = [
  ['./prog.go:12:2: declared and not used: x', 'Go detectó una variable local'],
  [
    './prog.go:8:9: cannot use s (variable of type string) as int value',
    'Los tipos de esta operación',
  ],
  ['./prog.go:5:2: undefined: total', 'El compilador no encuentra ese nombre'],
  ['./prog.go:6:4: no new variables on left side of :=', 'El operador := declara variables nuevas'],
  ['fatal error: all goroutines are asleep - deadlock!', 'Las goroutines quedaron esperando'],
  [
    'panic: runtime error: index out of range [3] with length 3',
    'Se intentó acceder fuera de los límites',
  ],
  [
    './prog.go:20:6: main redeclared in this block',
    'Hay más de una declaración con el mismo nombre.',
  ],
  ['./prog.go:3:1: syntax error: unexpected }', 'El compilador no pudo interpretar'],
];

const MIXED_NUMBERS: string[] = [
  'error[E0277]: cannot add `i32` to `f64`',
  'error[E0277]: cannot subtract `f64` from `u32`',
  'error[E0277]: cannot multiply `{float}` by `i32`',
  'error[E0277]: cannot divide `f64` by `{integer}`',
  'error[E0277]: cannot divide `usize` by `u32`',
];

describe('diagnose', () => {
  it.each(MIXED_NUMBERS)('Rust: %s talks about the two numbers, not about traits', (stderr) => {
    expect(diagnose(stderr, 'rust')).toEqual({
      explanation:
        'Los dos números de esta cuenta son de tipos distintos, y Rust no los mezcla por su cuenta.',
      action:
        'Mirá en la primera línea del error qué tipo tiene cada uno. Convertí uno con as o, si lo escribiste a mano, ponele los decimales: 2.0 en lugar de 2.',
    });
  });

  it.each([
    [
      'rust',
      'error[E0317]: `if` may be missing an `else` clause\n  |     ^ expected `i32`, found `()`',
      'A este if le falta el otro camino: si la condición da false, no entrega ningún valor.',
      'Agregá un else que entregue un valor del mismo tipo.',
    ],
    [
      'rust',
      'error[E0004]: non-exhaustive patterns: `4_i32..=i32::MAX` not covered',
      'Este match no cubre todos los valores posibles.',
      'Agregá un caso para los que faltan, o uno con guion bajo, que vale por cualquier otro.',
    ],
    [
      'go',
      './prog.go:8:8: non-boolean condition in if statement',
      'La condición de un if tiene que ser un bool, una respuesta de sí o no.',
      'Cambiala por una comparación que dé true o false.',
    ],
    [
      'go',
      './prog.go:16:1: missing return',
      'Hay un camino por el que la función llega al final sin entregar nada.',
      'Revisá cada camino, también el que se toma cuando no se cumple ninguna condición.',
    ],
  ] as const)('%s: a decision without an answer, %s', (language, stderr, explanation, action) => {
    expect(diagnose(stderr, language)).toEqual({ explanation, action });
  });

  it('Rust: a sum with something that is not a number keeps the explanation of traits', () => {
    expect(diagnose('error[E0277]: cannot add `&str` to `i32`', 'rust').explanation).toMatch(
      /^La operación necesita un comportamiento/,
    );
  });

  it.each(RUST)('Rust: %s', (stderr, explanationStart) => {
    expect(diagnose(stderr, 'rust').explanation.startsWith(explanationStart)).toBe(true);
  });

  it.each(GO)('Go: %s', (stderr, explanationStart) => {
    expect(diagnose(stderr, 'go').explanation.startsWith(explanationStart)).toBe(true);
  });

  it.each([
    [
      'rust',
      "\nthread 'main' (7) has overflowed its stack\nfatal runtime error: stack overflow, aborting\n",
    ],
    ['go', 'runtime: goroutine stack exceeds 1000000000-byte limit\nfatal error: stack overflow\n'],
  ] as const)('%s: a function that calls itself too many times in a row', (language, stderr) => {
    expect(diagnose(stderr, language)).toEqual({
      explanation:
        'Una función se llamó a sí misma tantas veces seguidas que se quedó sin lugar para recordar por dónde iba.',
      action:
        'Fijate que las llamadas terminen siempre. Si terminan, la entrada es demasiado larga para resolverla así: recorrela con un bucle, y guardá en una lista lo que queda pendiente.',
    });
  });

  it('gives the explanation and the action of the mutability rule word for word', () => {
    expect(diagnose('error[E0384]: cannot assign twice', 'rust')).toEqual({
      explanation:
        'Estás intentando modificar un binding o acceder con mutabilidad donde no está permitida. La mutabilidad es una decisión explícita.',
      action:
        'Revisá si necesitás let mut, una referencia &mut o simplemente calcular un valor nuevo.',
    });
  });

  it('the first matching rule wins: a moved value that is also unexpected is about ownership', () => {
    expect(diagnose('error[E0382]: use of moved value; expected `;`', 'rust').explanation).toMatch(
      /^Ese valor ya se movió\./,
    );
  });

  it('the rules belong to their language: a Rust code means nothing to Go', () => {
    expect(diagnose('error[E0382]', 'go')).toEqual(FALLBACK);
  });

  it('an unknown message and an empty one get the fallback', () => {
    expect(diagnose('Killed', 'rust')).toEqual(FALLBACK);
    expect(diagnose('', 'go')).toEqual(FALLBACK);
  });

  it('a real type mismatch says «expected» and still gets the types rule, not the syntax one', () => {
    const stderr =
      'error[E0308]: mismatched types\n --> src/main.rs:3:5\n  |\n3 |     "hola"\n  |     ^^^^^^ expected `i32`, found `&str`\n';
    expect(diagnose(stderr, 'rust').explanation).toMatch(/^La expresión devuelve un tipo distinto/);
  });

  it.each([
    ['use of moved value: `v`', 'Ese valor ya se movió.'],
    [
      'error[E0499]: cannot borrow `v` as mutable more than once at a time',
      'Los préstamos que se superponen',
    ],
    [
      'cannot borrow `v` as mutable because it is also borrowed as immutable',
      'Los préstamos que se superponen',
    ],
    [
      'error[E0596]: cannot borrow `v` as mutable, as it is not declared as mutable',
      'Estás intentando modificar un binding',
    ],
    [
      'cannot assign to `x`, as it is not declared as mutable',
      'Estás intentando modificar un binding',
    ],
    ['missing lifetime specifier', 'Una referencia necesita apuntar'],
    ['error: this file contains an unclosed delimiter', 'La estructura del código no coincide'],
  ])('Rust, another spelling of a rule: %s', (stderr, explanationStart) => {
    expect(diagnose(stderr, 'rust').explanation.startsWith(explanationStart)).toBe(true);
  });

  it.each([
    ['./prog.go:3:8: "fmt" imported and not used', 'Go detectó una variable local'],
    [
      './prog.go:5:10: invalid operation: a + b (mismatched types int and string)',
      'Los tipos de esta operación',
    ],
    [
      'panic: runtime error: slice bounds out of range [:5] with capacity 3',
      'Se intentó acceder fuera de los límites',
    ],
  ])('Go, another spelling of a rule: %s', (stderr, explanationStart) => {
    expect(diagnose(stderr, 'go').explanation.startsWith(explanationStart)).toBe(true);
  });
});

describe('diagnose with an explanation of the server first (A4 FR-018)', () => {
  const COMPILER = '\n\nerror[E0308]: mismatched types\nerror: expected one of `;`';

  it.for([
    {
      reason: 'timeout',
      explanation: 'La ejecución superó el tiempo límite del taller y se cortó.',
      action:
        'Revisá bucles que no terminan y esperas entre hilos o goroutines que nunca se destraban.',
    },
    {
      reason: 'memory while running',
      explanation: 'El programa usó más memoria de la que el taller permite.',
      action: 'Buscá estructuras que crecen sin límite o copias grandes que no hacen falta.',
    },
    {
      reason: 'memory while compiling',
      explanation: 'La compilación usó más memoria de la que el taller permite.',
      action: 'Simplificá tipos o macros muy anidados y volvé a ejecutar.',
    },
    {
      reason: 'threads',
      explanation: 'El programa lanzó más hilos de los que el taller permite.',
      action: 'Reducí la cantidad de hilos o goroutines que corren a la vez.',
    },
    {
      reason: 'cut output',
      explanation:
        'El programa imprimió más de lo que el taller puede leer, y la salida se cortó antes de las pruebas.',
      action: 'Quitá impresiones de más (por ejemplo, dentro de un bucle) y volvé a ejecutar.',
    },
    {
      reason: 'invalid evidence',
      explanation:
        'El programa terminó sin dejar correr todas las pruebas, o imprimió marcas que imitan las del taller.',
      action:
        'Revisá que tu código no termine el programa antes de tiempo (por ejemplo, con `exit`) ni imprima líneas que empiecen como las marcas de las pruebas.',
    },
  ])('the $reason explanation wins over the rules of the compiler', ({ explanation, action }) => {
    expect(diagnose(explanation + COMPILER, 'rust')).toEqual({ explanation, action });
    expect(diagnose(explanation, 'go')).toEqual({ explanation, action });
  });

  it('only counts an explanation at the start of the output', () => {
    const late = 'warning: unused\nLa ejecución superó el tiempo límite del taller y se cortó.';

    expect(diagnose(late, 'rust').explanation).toBe(
      'La ejecución no terminó correctamente. La salida original, abajo, muestra el diagnóstico que necesitamos interpretar.',
    );
  });
});
