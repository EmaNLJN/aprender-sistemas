import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { unzipSync } from 'fflate';
import { KERNEL_KIT_DIRECTORY, kernelKitArchive } from '../tools/content/kernel-kit.ts';
import { curriculumDocument } from './lib/content-document.ts';

// The kit is a real kernel that the student finishes on their own computer. This check covers what
// needs no tool; `--qemu` also compiles it and boots it, with cargo and qemu-system-x86_64.
const STAGES = 6;
const BLANKS = 'src/tu_kernel.rs';
const SOLUTION = 'solucion/tu_kernel.rs.txt';

const files = new Map(
  Object.entries(unzipSync(kernelKitArchive())).map(([name, bytes]) => {
    assert(name.startsWith('tu-kernel/'), `${name} must unzip inside one folder`);
    return [name.slice('tu-kernel/'.length), Buffer.from(bytes).toString('utf8')];
  }),
);

function read(name: string): string {
  const text = files.get(name);
  assert(text !== undefined, `the kit must carry ${name}`);
  return text;
}

function stagesOf(name: string): { head: string; stages: string[] } {
  const [head, ...stages] = read(name).split(/(?=^\/\/ ETAPA )/m);
  assert.equal(stages.length, STAGES, `${name} must have ${STAGES} stages`);
  return { head, stages };
}

function assertFiles(): void {
  assert.deepEqual([...files.keys()].sort(), [
    '.cargo/config.toml',
    '.gitignore',
    'Cargo.toml',
    'README.md',
    'kernel.ld',
    'rust-toolchain.toml',
    'solucion/tu_kernel.rs.txt',
    'src/main.rs',
    'src/maquina/arranque.s',
    'src/maquina/mod.rs',
    'src/maquina/paginas.rs',
    'src/maquina/pantalla.rs',
    'src/maquina/programas.rs',
    'src/maquina/programas.s',
    'src/maquina/revisar.rs',
    'src/maquina/tabla.rs',
    'src/maquina/teclado.rs',
    'src/maquina/timbres.rs',
    'src/maquina/timbres.s',
    'src/tu_kernel.rs',
  ]);
  // Offset 12 of a zip is the date of its first file, packed in 16 bits: 2026-01-01 in every build.
  assert.equal(
    Buffer.from(kernelKitArchive()).readUInt16LE(12),
    (46 << 9) | (1 << 5) | 1,
    'the archive must not depend on the day',
  );
}

function assertBlanks(): void {
  const signature = (stage: string) => /^pub fn .*\{$/m.exec(stage)?.[0];
  const blanks = stagesOf(BLANKS).stages;
  const answers = stagesOf(SOLUTION).stages;
  blanks.forEach((stage, index) => {
    const number = index + 1;
    assert.match(stage, new RegExp(`todo!\\("etapa ${number}, `), `stage ${number} must be empty`);
    assert.doesNotMatch(answers[index], /todo!/, `the solution must finish stage ${number}`);
    assert.equal(signature(stage), signature(answers[index]), `stage ${number}: one signature`);
  });
}

function assertGuide(): void {
  const guide = read('README.md');
  const curriculum = curriculumDocument() as unknown as {
    essentials: { rust: { title: string; topic: string }[] };
  };
  const names = new Set(
    curriculum.essentials.rust.flatMap(({ title, topic }) => [title, topic.replace('DIY · ', '')]),
  );
  // Names of the kernel itself, quoted in the guide without being exercises.
  const ownWords = new Set(['tic', 'Suena el reloj', 'no puedo seguir', 'variables de entorno']);
  for (const [, quoted] of guide.matchAll(/«([^»]+)»/g))
    assert(
      names.has(quoted) || ownWords.has(quoted),
      `the guide names «${quoted}»: it is not an exercise`,
    );
  for (let number = 1; number <= STAGES; number += 1)
    assert.match(
      guide,
      new RegExp(`^### ${number}\\. `, 'm'),
      `the guide must explain stage ${number}`,
    );
}

interface Boot {
  name: string;
  blanks: string;
  shows: string[];
  neverShows?: string;
}

function bootCases(): Boot[] {
  const { head, stages: blanks } = stagesOf(BLANKS);
  const answers = stagesOf(SOLUTION).stages;
  const finished = (count: number) =>
    head + [...answers.slice(0, count), ...blanks.slice(count)].join('');
  const changed = (stage: number, from: string, to: string) => {
    assert(answers[stage - 1].includes(from), `stage ${stage}: ${from} is not in the solution`);
    const edited = [...answers];
    edited[stage - 1] = edited[stage - 1].replace(from, to);
    return head + edited.join('');
  };
  const unfinished = Array.from({ length: STAGES }, (_, count) => ({
    name: `${count} stages finished`,
    blanks: finished(count),
    shows: [`El kernel se frenó en ${BLANKS}`, `etapa ${count + 1}, `],
  }));
  return [
    {
      name: 'the solution',
      blanks: finished(STAGES),
      shows: [
        'El kernel corre en ring 0.',
        'tic tic tic tic tic',
        'Hola, soy un programa.',
        'me dijo que no.',
        'Sonó el timbre 14: alguien tocó la casa 1048576',
        'Era un programa. Lo cierro, y sigo.',
        'Tu kernel sigue andando.',
      ],
      neverShows: '¡Escribí en la memoria del kernel!',
    },
    ...unfinished,
    {
      name: 'a wrong number',
      blanks: changed(2, 'numero + 8', 'numero + 4'),
      shows: ['Etapa 2: permisos(0, true)', 'entregó         150', 'se esperaba   154'],
    },
    {
      name: 'a kernel that believes the program',
      blanks: changed(5, 'desde < DESDE || desde > HASTA ||', 'desde > HASTA ||'),
      shows: ['Etapa 5: atender_pedido(1, 1048576, 8)', 'entregó         Some(8)'],
    },
    {
      name: 'a request that ends outside',
      blanks: changed(5, ' || cuantas > HASTA - desde', ''),
      shows: ['Etapa 5: atender_pedido(1, 4194300, 5)', 'entregó         Some(5)'],
    },
    {
      name: 'a request rejected at the very end',
      blanks: changed(5, 'cuantas > HASTA - desde', 'cuantas >= HASTA - desde'),
      shows: ['Etapa 5: atender_pedido(1, 4194296, 8)', 'entregó         None'],
    },
    {
      name: 'a letter in the next box',
      blanks: changed(1, 'pantalla[lugar * 2] = letra', 'pantalla[lugar + 1] = letra'),
      shows: ["Etapa 1: poner_letra(pantalla, 3, b'K', 14)"],
    },
    {
      name: 'a greeting that nobody shows',
      blanks: changed(5, '    mostrar_memoria(desde, cuantas);\n', ''),
      shows: ['Etapa 5: ¿atender_pedido(1, 2097152, 3) llama a mostrar_memoria?'],
    },
  ];
}

const BOOT_LIMIT = 20000;

function boot(binary: string, { name, shows, neverShows }: Boot): Promise<void> {
  const options = ['-no-reboot', '-display', 'none', '-serial', 'stdio', '-kernel', binary];
  const machine = spawn('qemu-system-x86_64', options, { stdio: ['ignore', 'pipe', 'pipe'] });
  return new Promise((resolve, reject) => {
    let output = '';
    const finish = (problem?: string) => {
      clearTimeout(limit);
      machine.kill('SIGKILL');
      if (problem) reject(new Error(`${name}: ${problem}\n${output}`));
      else resolve();
    };
    const limit = setTimeout(() => {
      const missing = shows.filter((text) => !output.includes(text));
      finish(`it never showed ${missing.join(' | ')}`);
    }, BOOT_LIMIT);
    machine.stdout.setEncoding('utf8').on('data', (text: string) => {
      output += text;
      if (neverShows && output.includes(neverShows)) finish(`it showed ${neverShows}`);
      else if (shows.every((expected) => output.includes(expected))) finish();
    });
    machine.on('error', (error) => finish(error.message));
    machine.on('exit', () => finish('the machine turned itself off'));
  });
}

const BINARY = 'target/x86_64-unknown-none';

function cargo(directory: string, ...options: string[]) {
  return spawnSync('cargo', options, { cwd: directory, encoding: 'utf8' });
}

function compile(directory: string, { name, blanks }: Boot, ...options: string[]): void {
  fs.writeFileSync(path.join(directory, BLANKS), blanks);
  const build = cargo(directory, 'build', '--quiet', ...options);
  assert.equal(build.status, 0, `${name} must compile\n${build.stderr}`);
  assert.equal(build.stderr, '', `${name} must compile without warnings`);
}

async function assertBoots(): Promise<number> {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'kernel-kit-'));
  try {
    fs.cpSync(KERNEL_KIT_DIRECTORY, directory, {
      recursive: true,
      filter: (source) => path.basename(source) !== 'target',
    });
    // The first call lets rustup announce what it downloads, away from the builds.
    cargo(directory, '--version');
    const cases = bootCases();
    for (const current of cases) {
      compile(directory, current);
      await boot(path.join(directory, BINARY, 'debug/tu-kernel'), current);
    }
    // The optimizer may drop what it believes unused: the finished kit and the empty one.
    const optimized = cases.slice(0, 2);
    for (const current of optimized) {
      compile(directory, current, '--release');
      await boot(path.join(directory, BINARY, 'release/tu-kernel'), current);
    }
    return cases.length + optimized.length;
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

assertFiles();
assertBlanks();
assertGuide();
console.log('kernel-kit: files, blanks and guide PASS.');
if (process.argv.includes('--qemu')) console.log(`kernel-kit: ${await assertBoots()} boots PASS.`);
