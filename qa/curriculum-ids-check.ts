/* IDs index saved progress: qa/fixtures/curriculum-ids.json is the contract and is never regenerated to make this check pass. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { curriculumDocument } from './lib/content-document.ts';
import { repoRoot } from './lib/sources.ts';

type Language = 'rust' | 'go';
type Table = Record<string, unknown>;

interface Fixture {
  exercises: Table;
  worlds: Table;
  workshops: Table;
  atlas: Table;
}

interface ExerciseSource {
  id: string;
  language: Language;
  title: string;
}
interface WorldSource {
  id: string;
  trainingIds: string[];
  challengeIds: string[];
  bossId: string;
}
interface WorkshopSource {
  id: string;
  model: string;
  code: Record<Language, string>;
  objectives: { id: string }[];
}
interface AtlasConcept {
  id: string;
  labId: string;
}
interface Curriculum {
  lab: Record<Language, ExerciseSource[]>;
  quests: Record<Language, ExerciseSource[]>;
  essentials: Record<Language, ExerciseSource[]>;
  cores: Record<string, ExerciseSource[]>;
  campaign: Record<Language, WorldSource[]>;
  workshops: Record<string, WorkshopSource[]>;
}

const DOMAINS = ['lowlevel', 'infra', 'play', 'pc'];
const LANGUAGES: Language[] = ['rust', 'go'];

function list<T>(value: T[] | undefined, name: string): T[] {
  assert.ok(Array.isArray(value), `${name} must be a list`);
  return value;
}

function collectExercises({ lab, quests, essentials, cores }: Curriculum): Table {
  const catalogs = [
    ...LANGUAGES.map((language) => list(lab[language], `lab.${language}`)),
    ...LANGUAGES.map((language) => list(quests[language], `quests.${language}`)),
    ...DOMAINS.map((domain) => list(cores[domain], `cores.${domain}`)),
    ...LANGUAGES.map((language) => list(essentials[language], `essentials.${language}`)),
  ];
  const result: Table = {};
  for (const exercise of catalogs.flat()) {
    assert.ok(!(exercise.id in result), `duplicate exercise ID: ${exercise.id}`);
    result[exercise.id] = { language: exercise.language, title: exercise.title };
  }
  return result;
}

function collectWorlds({ campaign }: Curriculum): Table {
  const result: Table = {};
  for (const language of LANGUAGES) {
    for (const world of list(campaign[language], `campaign.${language}`)) {
      result[world.id] = {
        language,
        trainingIds: world.trainingIds,
        challengeIds: world.challengeIds,
        bossId: world.bossId,
      };
    }
  }
  return result;
}

function collectWorkshops({ workshops }: Curriculum): Table {
  const result: Table = {};
  for (const domain of DOMAINS) {
    for (const workshop of list(workshops[domain], `workshops.${domain}`)) {
      result[workshop.id] = {
        model: workshop.model,
        cores: { rust: workshop.code.rust, go: workshop.code.go },
        objectives: workshop.objectives.map((objective) => objective.id),
      };
    }
  }
  return result;
}

function collectAtlas(): Table {
  const { atlas } = curriculumDocument<{ atlas: Record<Language, AtlasConcept[]> }>();
  const result: Table = {};
  for (const language of ['rust', 'go'] as const) {
    for (const concept of atlas[language]) {
      result[concept.id] = { language, labId: concept.labId };
    }
  }
  return result;
}

function fieldChangeMessage(
  section: string,
  id: string,
  field: string,
  wanted: unknown,
  found: unknown,
): string {
  const detail = `expected ${JSON.stringify(wanted)}, actual ${JSON.stringify(found)}`;
  if (field === 'title') return `${section}: ${id} title edited: ${detail}`;
  return `${section}: ${id}.${field} changed: ${detail}`;
}

function diffEntry(section: string, id: string, expected: unknown, actual: unknown): string[] {
  if (expected === undefined) return [`${section}: new ID not declared in the fixture: ${id}`];
  if (actual === undefined) return [`${section}: ID ${id} declared by the fixture is missing`];
  const wanted = expected as Record<string, unknown>;
  const found = actual as Record<string, unknown>;
  const fields = new Set([...Object.keys(wanted), ...Object.keys(found)]);
  const changes: string[] = [];
  for (const field of fields) {
    if (JSON.stringify(wanted[field]) === JSON.stringify(found[field])) continue;
    changes.push(fieldChangeMessage(section, id, field, wanted[field], found[field]));
  }
  return changes;
}

function fieldOf(entry: unknown, field: string): unknown {
  return (entry as Record<string, unknown> | undefined)?.[field];
}

// A title moved to another ID means an ID change, not a text edit: saved progress would point at the old ID.
// Rust and Go repeat titles, so the language disambiguates.
function findPreviousId(id: string, expected: Table, actual: Table): string | undefined {
  const title = fieldOf(actual[id], 'title');
  if (typeof title !== 'string' || fieldOf(expected[id], 'title') === title) return undefined;
  const language = fieldOf(actual[id], 'language');
  const owners = Object.keys(expected).filter(
    (other) =>
      other !== id &&
      fieldOf(expected[other], 'title') === title &&
      fieldOf(expected[other], 'language') === language,
  );
  return owners.length === 1 ? owners[0] : undefined;
}

function compareSection(section: string, expected: Table, actual: Table): string[] {
  const ids = [...new Set([...Object.keys(expected), ...Object.keys(actual)])];
  const previousIds = new Map<string, string>();
  for (const id of ids) {
    const previous = findPreviousId(id, expected, actual);
    if (previous !== undefined) previousIds.set(id, previous);
  }
  const movedAway = new Set(previousIds.values());
  return ids.flatMap((id) => {
    const previous = previousIds.get(id);
    const renameNotice =
      previous === undefined
        ? []
        : [
            `${section}: ${id} changed ID (was ${previous}): restore the order or migrate the progress; do not update the fixture`,
          ];
    if (actual[id] === undefined && movedAway.has(id)) return renameNotice;
    if (previous === undefined) return diffEntry(section, id, expected[id], actual[id]);
    if (expected[id] === undefined) return renameNotice;
    const withoutTitle = { ...(actual[id] as Table), title: fieldOf(expected[id], 'title') };
    return [...renameNotice, ...diffEntry(section, id, expected[id], withoutTitle)];
  });
}

function compareCurriculum(fixture: Fixture, actual: Fixture): string[] {
  return [
    ...compareSection('exercises', fixture.exercises, actual.exercises),
    ...compareSection('worlds', fixture.worlds, actual.worlds),
    ...compareSection('workshops', fixture.workshops, actual.workshops),
    ...compareSection('atlas', fixture.atlas, actual.atlas),
  ];
}

const fixturePath = path.join(repoRoot, 'qa', 'fixtures', 'curriculum-ids.json');
const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8')) as Fixture;
const curriculum = curriculumDocument<Curriculum>();
const actual: Fixture = {
  exercises: collectExercises(curriculum),
  worlds: collectWorlds(curriculum),
  workshops: collectWorkshops(curriculum),
  atlas: collectAtlas(),
};

const differences = compareCurriculum(fixture, actual);
assert.deepEqual(
  differences,
  [],
  `The curriculum differs from the contract:\n${differences.join('\n')}`,
);
console.log(
  `curriculum-ids-check OK: ${Object.keys(actual.exercises).length} exercises, ` +
    `${Object.keys(actual.worlds).length} worlds, ${Object.keys(actual.workshops).length} workshops, ` +
    `${Object.keys(actual.atlas).length} Atlas concepts.`,
);
