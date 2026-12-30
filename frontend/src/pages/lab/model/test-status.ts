import type { Exercise, LabResultV1 } from '../../../entities/exercise';

export type TestStatus = 'pending' | 'passed' | 'failed';

export function testStatusOf(testId: string, result: LabResultV1 | null): TestStatus {
  if (!result || !result.success) return 'pending';
  return result.tests.find((outcome) => outcome.id === testId)?.passed ? 'passed' : 'failed';
}

// When a program is cut, the first case that it did not pass is where it stopped.
export function caseStatusesOf(
  tests: Exercise['tests'],
  result: LabResultV1 | null,
): readonly TestStatus[] {
  if (!result || result.success) return tests.map(({ id }) => testStatusOf(id, result));
  const passed = tests.map(({ id }) => result.tests.some((one) => one.id === id && one.passed));
  if (!passed.includes(true)) return tests.map(() => 'pending');
  const stoppedAt = passed.indexOf(false);
  return passed.map((didPass, index) => {
    if (didPass) return 'passed';
    return index === stoppedAt ? 'failed' : 'pending';
  });
}
