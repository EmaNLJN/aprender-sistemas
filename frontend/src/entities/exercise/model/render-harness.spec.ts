import { describe, expect, it } from 'vitest';
import goTemplate from '../../../../../content/harness/go.tpl?raw';
import rustTemplate from '../../../../../content/harness/rust.tpl?raw';
import fixture from '../../../../../qa/fixtures/shared/harness-cases.json';
import { renderHarness } from './render-harness';
import type { ExerciseLanguage } from './types';

interface HarnessCase {
  name: string;
  language: ExerciseLanguage;
  code: string;
  tests: { id: string; expression: string }[];
  customTest?: string;
  imports?: string[];
  program: string[];
}

const FIXTURE = fixture as { nonce: string; cases: HarnessCase[] };
const TEMPLATES: Record<ExerciseLanguage, string> = { rust: rustTemplate, go: goTemplate };

describe('renderHarness, the program of the server in the browser (B2 FR-036, A4 FR-027)', () => {
  it('has the eleven cases of the shared fixture', () => {
    expect(FIXTURE.cases).toHaveLength(11);
  });

  it.for(FIXTURE.cases)('$name', (testCase) => {
    const program = renderHarness(TEMPLATES[testCase.language], {
      language: testCase.language,
      code: testCase.code,
      nonce: FIXTURE.nonce,
      tests: testCase.tests,
      customTest: testCase.customTest,
      imports: testCase.imports,
    });

    expect(program.split('\n')).toEqual([...testCase.program, '']);
  });

  it('copies $& and $1 of the student code as they are', () => {
    const program = renderHarness('{{code}}\n', {
      language: 'rust',
      code: 'let s = "$&$1$$";',
      nonce: FIXTURE.nonce,
      tests: [],
    });

    expect(program).toBe('let s = "$&$1$$";\n');
  });

  it('leaves a placeholder without a value as it is, like the server', () => {
    const program = renderHarness('{{id}} {{nonce}}', {
      language: 'rust',
      code: '',
      nonce: FIXTURE.nonce,
      tests: [],
    });

    expect(program).toBe(`{{id}} ${FIXTURE.nonce}`);
  });
});
