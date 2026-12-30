import assert from 'node:assert/strict';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  expectDistinctIds,
  expectEssentials,
  interleaveCores,
  loadLanguage,
} from '../tools/content/exercises.ts';
import { loadCurriculum } from '../tools/content/load-curriculum.ts';
import { fixture, scenarios, throwsContent } from './lib/content-fixtures.ts';

const EXERCISE = `title: Sumar
intro: Una función suma.
why: Practicás expresiones.
objective: Sumá dos enteros.
instructions:
  - Completá la función.
tests:
  - id: t1
    label: Uno más uno
    expression: suma(1, 1) == 2
    why: Caso base.
    failure: Revisá el operador.
hints:
  - Pista uno.
  - Pista dos.
  - Pista tres.
review:
  success: Bien.
  pitfall: Ojo con el overflow.
transfer: Probá con restas.
prediction:
  question: ¿Cuánto da suma(1, 1)?
  options:
    - '1'
    - '2'
  answer: 1
  explanation: Uno más uno es dos.
`;

const DEFAULTS = `defaults:
  kind: completar
  imports: []
  visual: flow
`;

function labStage(topicId: string, ids: string[]): string {
  return `  - topicId: ${topicId}
    topic: Tema ${topicId}
    minutes: 8
    sources:
      - title: Libro · ${topicId}
        url: https://example.org/${topicId}
    exercises:
${ids.map((id) => `      - ${id}`).join('\n')}
`;
}

function exerciseFiles(language: 'rust' | 'go', id: string, yaml = EXERCISE) {
  const folder = `content/${language}/exercises/${id}`;
  const extension = language === 'rust' ? 'rs' : 'go';
  const header = language === 'go' ? 'package main\n\n' : '';
  return {
    [`${folder}/exercise.yaml`]: yaml,
    [`${folder}/starter.${extension}`]: `${header}// ${id}: inicial`,
    [`${folder}/solution.${extension}`]: `${header}// ${id}: resuelto`,
  };
}

function rustLab(extra: Record<string, string> = {}): string {
  return fixture({
    'content/rust/manifest.yaml': `${DEFAULTS}lab:\n${labStage('rust-a', ['rust-01', 'rust-02'])}`,
    ...exerciseFiles('rust', 'rust-01'),
    ...exerciseFiles('rust', 'rust-02', `level: medium\nkind: reparar\n${EXERCISE}`),
    ...extra,
  });
}

function essentialsStage(topicId: string, ids: string[], extra = ''): string {
  return `  - topicId: ${topicId}
    topic: Tema ${topicId}
    minutes: 6
    sources:
      - title: Libro · ${topicId}
        url: https://example.org/${topicId}
${extra}    exercises:
${ids.map((id) => `      - ${id}`).join('\n')}
`;
}

function rustWithEssentials(
  essentialsYaml = EXERCISE,
  stageExtra = '',
  extra: Record<string, string> = {},
): string {
  return fixture({
    'content/rust/manifest.yaml': `${DEFAULTS}lab:\n${labStage('rust-a', ['rust-01'])}essentials:\n${essentialsStage('rust-e', ['rust-138', 'rust-139'], stageExtra)}`,
    ...exerciseFiles('rust', 'rust-01'),
    ...exerciseFiles('rust', 'rust-138', essentialsYaml),
    ...exerciseFiles('rust', 'rust-139'),
    ...extra,
  });
}

const { test, done } = scenarios('content-exercises');

const SHARED_TEXT = {
  title: 'Sumar',
  intro: 'Una función suma.',
  why: 'Practicás expresiones.',
  objective: 'Sumá dos enteros.',
  instructions: ['Completá la función.'],
};
const SHARED_TAIL = {
  tests: [
    {
      id: 't1',
      label: 'Uno más uno',
      expression: 'suma(1, 1) == 2',
      why: 'Caso base.',
      failure: 'Revisá el operador.',
    },
  ],
  hints: ['Pista uno.', 'Pista dos.', 'Pista tres.'],
  review: { success: 'Bien.', pitfall: 'Ojo con el overflow.' },
  transfer: 'Probá con restas.',
  prediction: {
    question: '¿Cuánto da suma(1, 1)?',
    options: ['1', '2'],
    answer: 1,
    explanation: 'Uno más uno es dos.',
  },
};

test('walkthrough: defaults, stage and exercise.yaml combine in the order of RUST_LAB', () => {
  const { lab } = loadLanguage(rustLab(), 'rust');
  const stageFields = {
    topicId: 'rust-a',
    topic: 'Tema rust-a',
    stage: 1,
  };
  const sources = [{ title: 'Libro · rust-a', url: 'https://example.org/rust-a' }];
  assert.deepEqual(lab, [
    {
      id: 'rust-01',
      language: 'rust',
      ...stageFields,
      kind: 'completar',
      minutes: 8,
      imports: [],
      visual: 'flow',
      sources,
      ...SHARED_TEXT,
      starter: '// rust-01: inicial',
      solution: '// rust-01: resuelto',
      ...SHARED_TAIL,
    },
    {
      id: 'rust-02',
      language: 'rust',
      ...stageFields,
      kind: 'reparar',
      minutes: 8,
      imports: [],
      visual: 'flow',
      sources,
      level: 'medium',
      ...SHARED_TEXT,
      starter: '// rust-02: inicial',
      solution: '// rust-02: resuelto',
      ...SHARED_TAIL,
    },
  ]);
  assert.deepEqual(Object.keys(lab[1]), [
    'id',
    'language',
    'topicId',
    'topic',
    'stage',
    'kind',
    'minutes',
    'imports',
    'visual',
    'sources',
    'level',
    'title',
    'intro',
    'why',
    'objective',
    'instructions',
    'starter',
    'solution',
    'tests',
    'hints',
    'review',
    'transfer',
    'prediction',
  ]);
});

test('challenges: the stage follows the walkthrough and the position fixes type, kind and minutes', () => {
  const root = fixture({
    'content/rust/manifest.yaml': `${DEFAULTS}lab:
${labStage('rust-a', ['rust-01'])}${labStage('rust-b', ['rust-02'])}quests:
  - topicId: rust-quest-a
    topic: Mundo A
    level: beginner
    minutes: 12
    bossMinutes: 20
    exercises:
      - rust-101
      - rust-102
      - rust-103
`,
    ...exerciseFiles('rust', 'rust-01'),
    ...exerciseFiles('rust', 'rust-02'),
    ...exerciseFiles('rust', 'rust-101', `${EXERCISE}sources:\n  - title: A\n    url: https://a\n`),
    ...exerciseFiles('rust', 'rust-102', `${EXERCISE}sources:\n  - title: B\n    url: https://b\n`),
    ...exerciseFiles(
      'rust',
      'rust-103',
      `minutes: 25\n${EXERCISE}sources:\n  - title: C\n    url: https://c\n`,
    ),
  });
  const { lab, quests } = loadLanguage(root, 'rust');
  assert.deepEqual(
    lab.map((exercise) => exercise.stage),
    [1, 2],
  );
  const summary = quests.map(({ id, stage, level, challengeType, kind, minutes }) => ({
    id,
    stage,
    level,
    challengeType,
    kind,
    minutes,
  }));
  assert.deepEqual(summary, [
    {
      id: 'rust-101',
      stage: 3,
      level: 'beginner',
      challengeType: 'repair',
      kind: 'reparar',
      minutes: 12,
    },
    {
      id: 'rust-102',
      stage: 3,
      level: 'beginner',
      challengeType: 'kata',
      kind: 'completar',
      minutes: 12,
    },
    {
      id: 'rust-103',
      stage: 3,
      level: 'beginner',
      challengeType: 'boss',
      kind: 'completar',
      minutes: 25,
    },
  ]);
  assert.deepEqual(Object.keys(quests[0]), [
    'id',
    'language',
    'topicId',
    'topic',
    'stage',
    'level',
    'challengeType',
    'kind',
    'minutes',
    'imports',
    'visual',
    'title',
    'intro',
    'why',
    'objective',
    'instructions',
    'starter',
    'solution',
    'tests',
    'hints',
    'review',
    'transfer',
    'prediction',
    'sources',
  ]);
});

function coresFixture(): string {
  const files: Record<string, string> = {};
  for (const language of ['rust', 'go'] as const) {
    const domains = ['lowlevel', 'infra', 'play', 'pc']
      .map((domain, index) => {
        const id = `${language}-${113 + index}`;
        Object.assign(
          files,
          exerciseFiles(
            language,
            id,
            `level: expert\nminutes: 20\n${domain === 'infra' ? 'workshopId: wal\nchallengeType: kata\n' : ''}${EXERCISE}sources:\n  - title: S\n    url: https://s\n`,
          ),
        );
        return `  ${domain}:\n    - topicId: ${language}-systems-${domain}\n      topic: Núcleo ${domain}\n      exercises:\n        - ${id}\n`;
      })
      .join('');
    const lab = `${language}-01`;
    Object.assign(files, exerciseFiles(language, lab));
    files[`content/${language}/manifest.yaml`] =
      `${DEFAULTS}lab:\n${labStage(`${language}-a`, [lab])}systems:\n${domains}`;
  }
  return fixture(files);
}

test('cores: each domain with its key order and Rust and Go interleaved', () => {
  const root = coresFixture();
  const rust = loadLanguage(root, 'rust');
  const go = loadLanguage(root, 'go');
  assert.deepEqual(
    rust.cores.pc.map((core) => [core.id, core.stage]),
    [['rust-116', 5]],
  );
  assert.deepEqual(Object.keys(rust.cores.pc[0]), [
    'stage',
    'level',
    'kind',
    'minutes',
    'visual',
    'imports',
    'topic',
    'title',
    'intro',
    'why',
    'objective',
    'instructions',
    'hints',
    'review',
    'transfer',
    'prediction',
    'sources',
    'id',
    'language',
    'topicId',
    'starter',
    'solution',
    'tests',
  ]);
  assert.deepEqual(Object.keys(rust.cores.infra[0]).slice(0, 9), [
    'id',
    'language',
    'topicId',
    'topic',
    'workshopId',
    'stage',
    'level',
    'kind',
    'challengeType',
  ]);
  const cores = interleaveCores(rust, go);
  assert.deepEqual(
    cores.lowlevel.map((core) => core.id),
    ['rust-113', 'go-113'],
  );
  assert.deepEqual(
    cores.pc.map((core) => core.id),
    ['rust-116', 'go-116'],
  );
});

test('Go: the file starts with package main and a blank line, which is not published', () => {
  const root = coresFixture();
  const { lab } = loadLanguage(root, 'go');
  assert.equal(lab[0].starter, '// go-01: inicial');
  writeFileSync(
    join(root, 'content/go/exercises/go-01/solution.go'),
    'package main\n// sin blanco',
  );
  throwsContent(
    () => loadLanguage(root, 'go'),
    'content/go/exercises/go-01/solution.go: debe empezar con «package main» y una línea en blanco',
  );
});

test('Rust: the code is published byte for byte, without adding a trailing newline', () => {
  const root = rustLab();
  writeFileSync(join(root, 'content/rust/exercises/rust-01/starter.rs'), 'fn a() {\n\tb()\n}');
  assert.equal(loadLanguage(root, 'rust').lab[0].starter, 'fn a() {\n\tb()\n}');
});

const RUST_01 = 'content/rust/exercises/rust-01';

// A second test after the first one, with the key under test.
function withSecondTest(key: string): string {
  return EXERCISE.replace(
    'hints:\n',
    `  - id: ${key}
    label: Cero más cero
    expression: suma(0, 0) == 0
    why: Caso nulo.
    failure: Revisá el neutro.
hints:\n`,
  );
}

test('test keys: non-consecutive keys are accepted and kept in order', () => {
  const root = rustLab({ [`${RUST_01}/exercise.yaml`]: withSecondTest('t7') });
  const exercise = loadLanguage(root, 'rust').lab[0];
  const keys = (exercise.tests as { id: string }[]).map((test) => test.id);
  assert.deepEqual(keys, ['t1', 't7']);
  const retired = rustLab({
    [`${RUST_01}/exercise.yaml`]: EXERCISE.replace('  - id: t1\n', '  - id: prueba_unica_2\n'),
  });
  const renamed = loadLanguage(retired, 'rust').lab[0].tests as { id: string }[];
  assert.deepEqual(
    renamed.map((test) => test.id),
    ['prueba_unica_2'],
  );
});

test('validation: hints, tests and prediction', () => {
  const cases: [string, string][] = [
    [
      EXERCISE.replace('  - Pista tres.\n', ''),
      `${RUST_01}/exercise.yaml: hints: se esperaban 3 pistas y hay 2`,
    ],
    [
      EXERCISE.replace('  - id: t1\n', '  - id: custom\n'),
      `${RUST_01}/exercise.yaml: tests[0].id: «custom» está reservada para la prueba propia del alumno`,
    ],
    [
      EXERCISE.replace('  - id: t1\n', '  - id: t-1\n'),
      `${RUST_01}/exercise.yaml: tests[0].id: la clave de una prueba tiene de 1 a 64 letras ASCII, dígitos o guiones bajos`,
    ],
    [
      EXERCISE.replace('  - id: t1\n', `  - id: ${'k'.repeat(65)}\n`),
      `${RUST_01}/exercise.yaml: tests[0].id: la clave de una prueba tiene de 1 a 64 letras ASCII, dígitos o guiones bajos`,
    ],
    [
      EXERCISE.replace('  - id: t1\n', '  - id: ñ1\n'),
      `${RUST_01}/exercise.yaml: tests[0].id: la clave de una prueba tiene de 1 a 64 letras ASCII, dígitos o guiones bajos`,
    ],
    [
      withSecondTest('t1'),
      `${RUST_01}/exercise.yaml: tests[1].id: la clave «t1» se repite en el ejercicio`,
    ],
    [
      EXERCISE.replace('  answer: 1\n', '  answer: 2\n'),
      `${RUST_01}/exercise.yaml: prediction.answer: 2 no es el índice de una opción: hay 2`,
    ],
    [EXERCISE.replace('title: Sumar\n', ''), `${RUST_01}/exercise.yaml: falta la clave «title»`],
    [`color: rojo\n${EXERCISE}`, `${RUST_01}/exercise.yaml: color: clave desconocida en lab`],
    [
      `stage: 3\n${EXERCISE}`,
      `${RUST_01}/exercise.yaml: stage: no va en exercise.yaml: es la posición de la etapa en el manifiesto`,
    ],
    [
      `kind: arreglar\n${EXERCISE}`,
      `${RUST_01}/exercise.yaml: kind: se esperaba uno de: completar, reparar`,
    ],
  ];
  for (const [yaml, message] of cases) {
    const root = rustLab({ [`${RUST_01}/exercise.yaml`]: yaml });
    throwsContent(() => loadLanguage(root, 'rust'), message);
  }
});

test('validation: manifest and folders without missing, orphans or duplicates', () => {
  const manifest = 'content/rust/manifest.yaml';
  const orphan = rustLab(exerciseFiles('rust', 'rust-03'));
  throwsContent(
    () => loadLanguage(orphan, 'rust'),
    `content/rust/exercises/rust-03: no figura en ${manifest}`,
  );
  const missing = rustLab();
  rmSync(join(missing, 'content/rust/exercises/rust-02'), { recursive: true });
  throwsContent(
    () => loadLanguage(missing, 'rust'),
    `${manifest}: rust-02 no tiene content/rust/exercises/rust-02`,
  );
  const repeated = rustLab({
    [manifest]: `${DEFAULTS}lab:\n${labStage('rust-a', ['rust-01', 'rust-02', 'rust-01'])}`,
  });
  throwsContent(() => loadLanguage(repeated, 'rust'), `${manifest}: ID repetido: rust-01`);
  const extra = rustLab({ [`${RUST_01}/notas.md`]: 'borrador' });
  throwsContent(
    () => loadLanguage(extra, 'rust'),
    `${RUST_01}: debe tener exactamente exercise.yaml, solution.rs, starter.rs; tiene exercise.yaml, notas.md, solution.rs, starter.rs`,
  );
});

test('validation: each challenge world has repair, kata and boss', () => {
  const root = rustLab({
    'content/rust/manifest.yaml': `${DEFAULTS}lab:\n${labStage('rust-a', ['rust-01', 'rust-02'])}quests:
  - topicId: rust-quest-a
    topic: Mundo A
    level: beginner
    minutes: 12
    bossMinutes: 20
    exercises:
      - rust-101
`,
    ...exerciseFiles('rust', 'rust-101'),
  });
  throwsContent(
    () => loadLanguage(root, 'rust'),
    'content/rust/manifest.yaml: quests[0].exercises: cada mundo tiene reparación, kata y jefe, en ese orden',
  );
});

test('validation: an ID does not repeat across languages and each workshop has a core in both', () => {
  const root = coresFixture();
  const rust = loadLanguage(root, 'rust');
  const go = loadLanguage(root, 'go');
  expectDistinctIds(rust, go);
  throwsContent(
    () => expectDistinctIds(rust, rust),
    'content/go/manifest.yaml: el ID rust-01 también está en content/rust/',
  );
  const shortGo = { ...go, cores: { ...go.cores, pc: [] } };
  throwsContent(
    () => interleaveCores(rust, shortGo),
    'content/go/manifest.yaml: systems.pc tiene 0 núcleos y el de Rust 1',
  );
});

test('validation: bossMinutes exists only in challenge worlds', () => {
  const root = rustLab({
    'content/rust/manifest.yaml': `${DEFAULTS}lab:\n${labStage('rust-a', ['rust-01', 'rust-02'])}    bossMinutes: 20\n`,
  });
  throwsContent(
    () => loadLanguage(root, 'rust'),
    'content/rust/manifest.yaml: lab[0].bossMinutes: clave desconocida',
  );
});

function questWorld(extra = ''): string {
  return `${DEFAULTS}lab:\n${labStage('rust-a', ['rust-01'])}quests:
  - topicId: rust-quest-a
    topic: Mundo A
    level: beginner
    minutes: 12
    bossMinutes: 20
${extra}    exercises:
      - rust-101
      - rust-102
      - rust-103
`;
}

function questFixture(manifest: string, bossYaml = EXERCISE): string {
  const sources = `sources:\n  - title: A\n    url: https://a\n`;
  return fixture({
    'content/rust/manifest.yaml': manifest,
    ...exerciseFiles('rust', 'rust-01'),
    ...exerciseFiles('rust', 'rust-101', EXERCISE + sources),
    ...exerciseFiles('rust', 'rust-102', EXERCISE + sources),
    ...exerciseFiles('rust', 'rust-103', bossYaml + sources),
  });
}

test('challenges: the position fixes the role; challengeType and the world kind are not accepted', () => {
  throwsContent(
    () => loadLanguage(questFixture(questWorld(), `challengeType: boss\n${EXERCISE}`), 'rust'),
    'content/rust/exercises/rust-103/exercise.yaml: challengeType: no va en exercise.yaml: lo fija la posición en el mundo de desafíos',
  );
  throwsContent(
    () => loadLanguage(questFixture(questWorld('    kind: reparar\n')), 'rust'),
    'content/rust/manifest.yaml: quests[0].kind: clave desconocida',
  );
});

test('precedence: the stage overrides defaults and the boss without minutes takes bossMinutes', () => {
  const stage = loadLanguage(
    fixture({
      'content/rust/manifest.yaml': `${DEFAULTS}lab:\n${labStage('rust-a', ['rust-01'])}    visual: memory\n`,
      ...exerciseFiles('rust', 'rust-01'),
    }),
    'rust',
  );
  assert.equal(stage.lab[0].visual, 'memory');
  const { quests } = loadLanguage(questFixture(questWorld()), 'rust');
  assert.equal(quests[0].minutes, 12);
  assert.equal(quests[2].minutes, 20);
});

test('code: UTF-8, LF, non-empty and a single trailing newline is removed', () => {
  const starter = `${RUST_01}/starter.rs`;
  const cases: [Buffer | string, string][] = [
    [Buffer.from('// energía\nfn a() {}', 'latin1'), `${starter}: no es UTF-8 válido`],
    ['fn a() {\r\n}', `${starter}: tiene finales de línea CRLF; guardalo con LF`],
    ['', `${starter}: el código está vacío`],
    ['  \n', `${starter}: el código está vacío`],
  ];
  for (const [code, message] of cases) {
    const root = rustLab();
    writeFileSync(join(root, starter), code);
    throwsContent(() => loadLanguage(root, 'rust'), message);
  }
  const root = rustLab();
  writeFileSync(join(root, starter), 'fn a() {}\n\n');
  assert.equal(loadLanguage(root, 'rust').lab[0].starter, 'fn a() {}\n');
});

test('Go: without code after the header the exercise is empty', () => {
  const root = coresFixture();
  writeFileSync(join(root, 'content/go/exercises/go-01/starter.go'), 'package main\n\n');
  throwsContent(
    () => loadLanguage(root, 'go'),
    'content/go/exercises/go-01/starter.go: el código está vacío',
  );
});

test('an exercise folder ignores hidden entries and rejects subfolders', () => {
  const hidden = rustLab({ [`${RUST_01}/.DS_Store`]: '' });
  assert.equal(loadLanguage(hidden, 'rust').lab.length, 2);
  const root = rustLab();
  rmSync(join(root, RUST_01, 'starter.rs'));
  mkdirSync(join(root, RUST_01, 'starter.rs'));
  throwsContent(
    () => loadLanguage(root, 'rust'),
    `${RUST_01}/starter.rs: sólo se admiten exercise.yaml, starter y solution`,
  );
});

test('content/<language>/ rejects loose files and ignores hidden entries', () => {
  const loose = rustLab();
  writeFileSync(join(loose, 'content/rust/stages-old.yaml'), 'a: 1\n');
  throwsContent(
    () => loadLanguage(loose, 'rust'),
    'content/rust/stages-old.yaml: sólo se admiten manifest.yaml y exercises/',
  );
  const hidden = rustLab();
  writeFileSync(join(hidden, 'content/rust/.DS_Store'), '');
  assert.doesNotThrow(() => loadLanguage(hidden, 'rust'));
});

test('essentials: after the last section, with the stage that follows and its level fixed', () => {
  const { lab, essentials } = loadLanguage(rustWithEssentials(), 'rust');
  assert.deepEqual(
    lab.map(({ id, stage }) => ({ id, stage })),
    [{ id: 'rust-01', stage: 1 }],
  );
  assert.deepEqual(
    essentials.map(({ id, stage, level }) => ({ id, stage, level })),
    [
      { id: 'rust-138', stage: 2, level: 'essentials' },
      { id: 'rust-139', stage: 2, level: 'essentials' },
    ],
  );
  assert.deepEqual(Object.keys(essentials[0]), [
    'id',
    'language',
    'topicId',
    'topic',
    'stage',
    'kind',
    'minutes',
    'imports',
    'visual',
    'sources',
    'level',
    'title',
    'intro',
    'why',
    'objective',
    'instructions',
    'starter',
    'solution',
    'tests',
    'hints',
    'review',
    'transfer',
    'prediction',
  ]);
});

test('essentials: the level does not go in exercise.yaml', () => {
  throwsContent(
    () => loadLanguage(rustWithEssentials(`level: beginner\n${EXERCISE}`), 'rust'),
    'content/rust/exercises/rust-138/exercise.yaml: level: no va en exercise.yaml: lo fija la sección essentials',
  );
});

const CHALLENGE_KINDS = [
  'ejemplo',
  'ejemplo',
  'ejemplo',
  'tipico',
  'mejor',
  'borde',
  'borde',
  'tipico',
  'peor',
  'peor',
];

function challengeYaml(kinds: readonly (string | null)[], labelOf = (at: number) => `Caso ${at}`) {
  const cases = kinds.map(
    (kind, index) => `  - id: t${index + 1}
    label: ${labelOf(index + 1)}
    expression: suma(${index}, 1) == ${index + 1}
    why: Entra ${index}. Se espera ${index + 1}.
    failure: Seguilo a mano.
${kind === null ? '' : `    covers: ${kind}\n`}`,
  );
  return EXERCISE.replace(/tests:\n[\s\S]*?hints:/, `tests:\n${cases.join('')}hints:`);
}

function rustWithChallenge(yaml: string): string {
  return fixture({
    'content/rust/manifest.yaml': `${DEFAULTS}lab:\n${labStage('rust-a', ['rust-01'])}essentials:\n${essentialsStage('rust-essentials-diy-challenges-e', ['rust-138'])}`,
    ...exerciseFiles('rust', 'rust-01'),
    ...exerciseFiles('rust', 'rust-138', yaml),
  });
}

test('challenges: what each case looks for stays in the source', () => {
  const { essentials } = loadLanguage(rustWithChallenge(challengeYaml(CHALLENGE_KINDS)), 'rust');
  const published = essentials[0].tests as Record<string, unknown>[];
  assert.equal(published.length, 10);
  assert.deepEqual(Object.keys(published[9]), ['id', 'label', 'expression', 'why', 'failure']);
});

for (const [name, yaml, message] of [
  [
    'between ten and a hundred cases',
    challengeYaml(CHALLENGE_KINDS.slice(1)),
    'tests: un desafío lleva entre 10 y 100 casos, y hay 9',
  ],
  [
    'the first three are the examples',
    challengeYaml(['ejemplo', 'ejemplo', 'tipico', ...CHALLENGE_KINDS.slice(3)]),
    'tests[2].covers: los tres primeros casos, y sólo ellos, son los ejemplos',
  ],
  [
    'a best, a worst and an edge case',
    challengeYaml(CHALLENGE_KINDS.map((kind) => (kind === 'peor' ? 'tipico' : kind))),
    'tests: falta un caso que cubra «peor»',
  ],
  [
    'every case says what it looks for',
    challengeYaml([...CHALLENGE_KINDS.slice(0, 5), null, ...CHALLENGE_KINDS.slice(6)]),
    'tests[5]: falta la clave «covers»',
  ],
  [
    'the student is not told what each one looks for',
    challengeYaml(CHALLENGE_KINDS, (at) => (at === 6 ? 'Lista vacía' : `Caso ${at}`)),
    'tests[5].label: en un desafío va «Caso 6»: el alumno no sabe qué busca cada caso',
  ],
] as const)
  test(`challenges: ${name}`, () => {
    throwsContent(
      () => loadLanguage(rustWithChallenge(yaml), 'rust'),
      `content/rust/exercises/rust-138/exercise.yaml: ${message}`,
    );
  });

test('challenges: only their cases say what they look for', () => {
  throwsContent(
    () => loadLanguage(rustWithEssentials(challengeYaml(CHALLENGE_KINDS)), 'rust'),
    'content/rust/exercises/rust-138/exercise.yaml: tests[0].covers: sólo va en los casos de un desafío',
  );
});

test('essentials: a stage of the section does not declare a level', () => {
  throwsContent(
    () => loadLanguage(rustWithEssentials(EXERCISE, '    level: medium\n'), 'rust'),
    'content/rust/manifest.yaml: essentials[0].level: clave desconocida',
  );
});

test('essentials: the level is not accepted outside its section', () => {
  const root = fixture({
    'content/rust/manifest.yaml': `${DEFAULTS}lab:\n${labStage('rust-a', ['rust-01'])}`,
    ...exerciseFiles('rust', 'rust-01', `level: essentials\n${EXERCISE}`),
  });
  throwsContent(
    () => loadLanguage(root, 'rust'),
    'content/rust/exercises/rust-01/exercise.yaml: level: se esperaba uno de: beginner, medium, advanced, expert',
  );
});

test('essentials: each language needs at least one exercise of the section', () => {
  expectEssentials(loadLanguage(rustWithEssentials(), 'rust'), 'rust');
  throwsContent(
    () => expectEssentials(loadLanguage(rustLab(), 'rust'), 'rust'),
    'content/rust/manifest.yaml: falta la sección essentials: Esenciales necesita al menos una etapa en cada lenguaje',
  );
});

test('essentials: an ID of the section cannot repeat one of the other language', () => {
  const rust = loadLanguage(rustWithEssentials(), 'rust');
  const go = loadLanguage(
    fixture({
      'content/go/manifest.yaml': `${DEFAULTS}lab:\n${labStage('go-a', ['go-01'])}essentials:\n${essentialsStage('go-e', ['rust-138'])}`,
      ...exerciseFiles('go', 'go-01'),
      ...exerciseFiles('go', 'rust-138'),
    }),
    'go',
  );
  throwsContent(
    () => expectDistinctIds(rust, go),
    'content/go/manifest.yaml: el ID rust-138 también está en content/rust/',
  );
});

test('essentials: the whole curriculum is rejected without the section', () => {
  throwsContent(
    () => loadCurriculum(coresFixture()),
    'content/rust/manifest.yaml: falta la sección essentials: Esenciales necesita al menos una etapa en cada lenguaje',
  );
});

done();
