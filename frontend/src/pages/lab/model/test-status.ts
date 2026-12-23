import type { LabResultV1 } from '../../../entities/exercise';

export type TestStatus = 'pending' | 'passed' | 'failed';

export function testStatusOf(testId: string, result: LabResultV1 | null): TestStatus {
  if (!result || !result.success) return 'pending';
  return result.tests.find((outcome) => outcome.id === testId)?.passed ? 'passed' : 'failed';
}
