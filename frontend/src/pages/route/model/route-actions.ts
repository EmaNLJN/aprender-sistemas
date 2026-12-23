import type { RouteStore } from '../../../entities/guide';

export function toggleStep(store: RouteStore, stepId: string): void {
  store.toggleMark('completed', stepId);
}

export function answerQuiz(store: RouteStore, stepId: string, answer: number): void {
  store.getProgress().quizAnswers[stepId] = answer;
  store.save();
}

export function chooseMinutes(store: RouteStore, minutes: number): void {
  store.getProgress().minutes = minutes;
  store.save();
}
