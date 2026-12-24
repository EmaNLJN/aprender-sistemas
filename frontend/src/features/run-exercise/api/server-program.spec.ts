import { describe, expect, it } from 'vitest';
import goTemplate from '../../../../../content/harness/go.tpl?raw';
import rustTemplate from '../../../../../content/harness/rust.tpl?raw';
import { buildServerProgram } from './server-program';

const TEMPLATES = { rust: rustTemplate, go: goTemplate };
const ZEROS = '00000000000000000000000000000000';

describe('the preview with the template of the server (FR-026 and FR-029)', () => {
  it('builds the program of the server with a nonce of 32 zeros', () => {
    const exercise = {
      id: 'rust-01',
      language: 'rust' as const,
      tests: [{ id: 't1', expression: 'doble(2) == 4' }],
    };

    expect(
      buildServerProgram(TEMPLATES, exercise, 'fn doble(n: i32) -> i32 {\n    n * 2\n}', ''),
    ).toBe(
      [
        'fn doble(n: i32) -> i32 {',
        '    n * 2',
        '}',
        '',
        'fn main() {',
        '    std::panic::set_hook(Box::new(|_| {}));',
        '    let passed = std::panic::catch_unwind(|| { doble(2) == 4 }).unwrap_or(false);',
        `    println!("__TALLER_TEST__${ZEROS}:t1:{}", if passed { "PASS" } else { "FAIL" });`,
        `    println!("__TALLER_END__${ZEROS}:1");`,
        '}',
        '',
      ].join('\n'),
    );
  });

  it('adds the custom test and the imports of a Go exercise', () => {
    const exercise = {
      id: 'go-01',
      language: 'go' as const,
      tests: [{ id: 't1', expression: 'Doble(2) == 4' }],
      imports: ['strings', 'fmt'],
    };

    const program =
      buildServerProgram(
        TEMPLATES,
        exercise,
        'func Doble(n int) int { return n * 2 }',
        'Doble(0) == 0',
      ) ?? '';

    expect(program).toContain('import (\n    "fmt"\n    "strings"\n)');
    expect(program).toContain('    __tallerCheck("custom", func() bool { return Doble(0) == 0 })');
    expect(program).toContain(`    fmt.Println("__TALLER_END__${ZEROS}:2")`);
  });

  it('says the program is not available while the template is missing', () => {
    const exercise = { id: 'rust-01', language: 'rust' as const, tests: [] };

    expect(buildServerProgram(null, exercise, 'fn x() {}', '')).toBeNull();
  });
});
