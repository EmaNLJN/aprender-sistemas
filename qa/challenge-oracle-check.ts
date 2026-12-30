// The cases of each challenge come from its oracle, in qa/challenges/. This compares them with what
// content/ publishes, and with --write it updates the exercise.yaml of both languages.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ClosedCase, PreparedChallenge, Random } from './challenges/challenge.ts';
import { readYamlFile } from '../tools/content/yaml-file.ts';

const ROOT = join(import.meta.dirname, '..');
const SHARED = ['challenge.ts', 'inputs.ts'];
const ROUNDS = 2000;
const LANGUAGES = ['rust', 'go'] as const;

function seeded(seed: number): Random {
  let state = seed;
  return (from, to) => {
    state = (state * 48271) % 2147483647;
    return from + (state % (to - from + 1));
  };
}

const quoted = (value: string) => `'${value.replaceAll("'", "''")}'`;

const caseText = ({ id, label, expression, why, failure, covers }: ClosedCase) =>
  [
    `  - id: ${id}`,
    `    label: ${quoted(label)}`,
    `    expression: ${quoted(expression)}`,
    `    why: ${quoted(why)}`,
    `    failure: ${quoted(failure)}`,
    `    covers: ${covers}`,
  ].join('\n');

function write(file: string, cases: readonly ClosedCase[]): void {
  const source = readFileSync(join(ROOT, file), 'utf8');
  const block = /^tests:.*?(?=^hints:)/ms;
  assert.match(source, block, `${file}: needs its tests before its hints`);
  const text = `tests:\n${cases.map(caseText).join('\n')}\n`;
  writeFileSync(
    join(ROOT, file),
    source.replace(block, () => text),
  );
}

function check(challenge: PreparedChallenge): number {
  const difference = challenge.disagreement(seeded(challenge.number), ROUNDS);
  assert.equal(difference, null, `${challenge.number}: the oracles differ`);
  for (const language of LANGUAGES) {
    const id = `${language}-${challenge.number}`;
    const file = `content/${language}/exercises/${id}/exercise.yaml`;
    const cases = challenge.casesIn(language);
    if (process.argv.includes('--write')) write(file, cases);
    const published = readYamlFile(ROOT, file) as { tests: unknown };
    assert.deepEqual(
      published.tests,
      cases,
      `${id}: run node qa/challenge-oracle-check.ts --write`,
    );
  }
  return challenge.casesIn('rust').length;
}

const modules = readdirSync(join(ROOT, 'qa/challenges')).filter((name) => !SHARED.includes(name));
let total = 0;
for (const name of modules) {
  const { default: challenge } = (await import(`./challenges/${name}`)) as {
    default: PreparedChallenge;
  };
  total += check(challenge);
}
console.log(
  `${modules.length} challenges with ${total} closed cases in each language, as their oracles answer. PASS`,
);
