import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { curriculumMeta, curriculumDocument } from './lib/content-document.ts';

interface Baseline {
  portions: Record<string, string>;
  exercises: Record<
    string,
    { stage: number; contentHash: string; gradingHash: string; starterHash: string }
  >;
}
interface PublishedExercise {
  id: string;
  stage: number;
}
interface ExerciseMeta {
  exercises: Record<string, { contentHash: string; gradingHash: string; starterHash: string }>;
}

const baseline = JSON.parse(
  readFileSync(join(import.meta.dirname, 'fixtures', 'content-baseline-e1.json'), 'utf8'),
) as Baseline;
const meta = curriculumMeta() as ReturnType<typeof curriculumMeta> & ExerciseMeta;
const document = curriculumDocument<Record<string, Record<string, PublishedExercise[]>>>();
const stages = new Map(
  ['lab', 'quests', 'cores']
    .flatMap((catalog) => Object.values(document[catalog]).flat())
    .map((exercise) => [exercise.id, exercise.stage]),
);

const full = process.argv.includes('--full');

for (const [id, frozen] of Object.entries(baseline.exercises)) {
  assert.equal(stages.get(id), frozen.stage, `${id}: missing or its stage changed (ADR 0006 D13)`);
  if (full) {
    const hashes = {
      contentHash: frozen.contentHash,
      gradingHash: frozen.gradingHash,
      starterHash: frozen.starterHash,
    };
    assert.deepEqual(meta.exercises[id], hashes, `${id}: fingerprints changed (SC-001)`);
  }
}
if (full) {
  for (const [name, hash] of Object.entries(baseline.portions)) {
    assert.equal(meta.portions[name], hash, `portion ${name} changed (SC-001)`);
  }
}
console.log(
  full
    ? `${Object.keys(baseline.portions).length} portions and ${Object.keys(baseline.exercises).length} exercises equal the frozen baseline PASS.`
    : `${Object.keys(baseline.exercises).length} exercises keep their stage PASS (run with --full for SC-001).`,
);
