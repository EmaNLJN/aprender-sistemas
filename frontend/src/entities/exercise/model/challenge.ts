import type { Exercise } from './types';

const CHALLENGE_TOPIC_MARK = '-essentials-diy-challenges-';

// A challenge gives a signature, its rules and its constraints: never code, and never what each case looks for.
export function isChallenge(exercise: Pick<Exercise, 'topicId'>): boolean {
  return exercise.topicId.includes(CHALLENGE_TOPIC_MARK);
}
