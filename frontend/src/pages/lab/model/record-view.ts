import type { LabRecord } from '../../../entities/exercise';

export interface RecordView {
  hints: number;
  attempts: number;
  customTest: string;
  reflection: string;
  reviewAt: number;
  prediction: number | undefined;
  confidence: string | undefined;
  assisted: boolean;
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' ? value : fallback;
}

function textOr(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function viewOf(record: LabRecord): RecordView {
  return {
    hints: numberOr(record.hints, 0),
    attempts: numberOr(record.attempts, 0),
    customTest: textOr(record.customTest),
    reflection: textOr(record.reflection),
    reviewAt: numberOr(record.reviewAt, 0),
    prediction: typeof record.prediction === 'number' ? record.prediction : undefined,
    confidence: typeof record.confidence === 'string' ? record.confidence : undefined,
    assisted: record.assisted === true,
  };
}
