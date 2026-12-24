import type { ExerciseLanguage } from './types';

export type HarnessTemplates = Readonly<Record<ExerciseLanguage, string>>;

export interface HarnessInput {
  readonly language: ExerciseLanguage;
  readonly code: string;
  readonly nonce: string;
  readonly tests: readonly { readonly id: string; readonly expression: string }[];
  readonly customTest?: string;
  readonly imports?: readonly string[];
}

type Section = 'tests' | 'imports';
type Values = Readonly<Record<string, string>>;

const PLACEHOLDER = /\{\{(code|nonce|count|id|expression|name)\}\}/g;
const SECTION_OPEN = /^\{\{#(tests|imports)\}\}$/;
const SECTION_CLOSE = /^\{\{\/(tests|imports)\}\}$/;

function trimAsciiWhitespace(text: string): string {
  return text.replace(/^[ \t\n\r]+|[ \t\n\r]+$/g, '');
}

function testRows(input: HarnessInput): Values[] {
  const rows: Values[] = input.tests.map((test) => ({ id: test.id, expression: test.expression }));
  const custom = trimAsciiWhitespace(input.customTest ?? '');
  if (custom !== '') rows.push({ id: 'custom', expression: custom });
  return rows;
}

function importRows(input: HarnessInput): Values[] {
  if (input.language !== 'go') return [];
  const seen = new Set(['fmt']);
  const rows: Values[] = [];
  for (const name of input.imports ?? []) {
    if (seen.has(name)) continue;
    seen.add(name);
    rows.push({ name });
  }
  return rows;
}

function fill(line: string, values: Values): string {
  return line.replace(PLACEHOLDER, (match: string, name: string) => values[name] ?? match);
}

// Same grammar and single pass as backend/api/app/Runs/Program/ProgramRenderer.php (B2 FR-036).
export function renderHarness(template: string, input: HarnessInput): string {
  const tests = testRows(input);
  const rows: Record<Section, Values[]> = { tests, imports: importRows(input) };
  const common: Values = { code: input.code, nonce: input.nonce, count: String(tests.length) };
  const out: string[] = [];
  let section: Section | null = null;
  let body: string[] = [];
  for (const line of template.split('\n')) {
    const opening = SECTION_OPEN.exec(line);
    if (opening !== null) {
      section = opening[1] as Section;
      body = [];
    } else if (section !== null && SECTION_CLOSE.test(line)) {
      for (const row of rows[section])
        for (const bodyLine of body) out.push(fill(bodyLine, { ...row, ...common }));
      section = null;
    } else if (section === null) {
      out.push(fill(line, common));
    } else {
      body.push(line);
    }
  }
  return out.join('\n');
}
