import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { datedFlag, lastWrite } from '../lib/merge-rules';

interface Write {
  value: unknown;
  at?: string | null;
}

interface MergeCase {
  id: string;
  kind: string;
  stored: Write | null;
  incoming: Write[];
  expect: { state: Write };
}

const fixture = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../../fixtures/shared/merge-cases.json'), 'utf8'),
) as { kinds: Record<string, { rule: string }>; cases: MergeCase[] };

const CLOCKED_RULES = ['lww', 'lww-group', 'tombstone'];

function casesOf(rules: readonly string[]): MergeCase[] {
  return fixture.cases.filter((item) => rules.includes(fixture.kinds[item.kind]!.rule));
}

function flagOf(write: Write | null) {
  return { value: write?.value === true, at: write?.at ?? null };
}

// The API double of the specs merges like the server, held against the shared cases.
test('the clocked rules of the API double agree with merge-cases.json', () => {
  const cases = casesOf(CLOCKED_RULES);
  expect(cases.length).toBeGreaterThan(200);
  for (const { id, stored, incoming, expect: expected } of cases) {
    const state = incoming.reduce(
      (kept, write) => lastWrite(kept, write as Write & { at: string | null }),
      stored as (Write & { at: string | null }) | null,
    );
    expect(state, id).toEqual(expected.state);
  }
});

test('the dated flags of the API double agree with merge-cases.json', () => {
  const cases = casesOf(['dated-flag']);
  expect(cases.length).toBeGreaterThan(0);
  for (const { id, stored, incoming, expect: expected } of cases) {
    const state = incoming.reduce<ReturnType<typeof flagOf>>(
      (kept, write) => datedFlag(kept, flagOf(write)),
      flagOf(stored),
    );
    expect(state, id).toEqual(expected.state);
  }
});
