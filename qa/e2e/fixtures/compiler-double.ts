import {
  canceledRun,
  finishedRun,
  runIdOf,
  waitingRun,
  type CompilerKind,
  type CustomOutcome,
  type ExerciseUnderTest,
  type RunIds,
  type ServerRunBody,
  type WaitingState,
} from '../lib/compiler-results';
import { errorBody } from '../lib/api-contract';
import type { ApiCall, ApiDouble, ApiReply } from './api-double';

interface RunPlan {
  readonly drops: boolean;
  waiting(poll: number): WaitingState | null;
  finish(ids: RunIds): ServerRunBody;
}

interface Submission {
  readonly ids: RunIds;
  polls: number;
  canceled: boolean;
}

const RUNNING: WaitingState = { status: 'running' };
const FIRST_IN_QUEUE: WaitingState = { status: 'queued', position: 1 };

export class CompilerDouble {
  readonly requests: string[] = [];
  readonly bodies: string[] = [];
  private readonly seen = new Set<string>();
  private readonly submissions = new Map<string, Submission>();
  private readonly rejections: ApiReply[] = [];

  constructor(private readonly api: ApiDouble) {}

  async answer(exercise: ExerciseUnderTest, kind: CompilerKind): Promise<void> {
    this.serve(exercise, this.planFor(exercise, kind));
  }

  async hold(exercise: ExerciseUnderTest): Promise<void> {
    this.serve(exercise, { ...this.planFor(exercise, 'passed'), waiting: () => RUNNING });
  }

  async answerWithCustom(
    exercise: ExerciseUnderTest,
    kind: CompilerKind,
    custom: CustomOutcome,
  ): Promise<void> {
    this.serve(exercise, this.planFor(exercise, kind, custom));
  }

  async answerLater(exercise: ExerciseUnderTest, kind: CompilerKind): Promise<() => void> {
    return this.answerThrough(exercise, [RUNNING], kind);
  }

  async answerThrough(
    exercise: ExerciseUnderTest,
    states: readonly WaitingState[],
    kind: CompilerKind,
  ): Promise<() => void> {
    let released = false;
    this.serve(exercise, {
      ...this.planFor(exercise, kind),
      waiting: (poll) => (released ? null : states[Math.min(poll, states.length - 1)]),
    });
    return () => {
      released = true;
    };
  }

  async finishWith(exercise: ExerciseUnderTest, run: Partial<ServerRunBody>): Promise<void> {
    this.serve(exercise, {
      drops: false,
      waiting: () => null,
      finish: (ids) => ({ ...finishedRun(exercise, 'passed', ids), ...run }),
    });
  }

  rejectFirst(...replies: ApiReply[]): void {
    this.rejections.push(...replies);
  }

  cancelCalls(): ApiCall[] {
    return this.api.calls.filter((call) => call.method === 'POST' && call.path.endsWith('/cancel'));
  }

  // Like the API's EnsureExpectedAccount: a change must name the account of the session.
  private accountMismatch(call: ApiCall): ApiReply | null {
    if (this.api.account !== null && call.user === String(this.api.account.id)) return null;
    return { status: 409, json: errorBody('account_mismatch') };
  }

  private planFor(
    exercise: ExerciseUnderTest,
    kind: CompilerKind,
    custom?: CustomOutcome,
  ): RunPlan {
    if (kind === 'transportError')
      return {
        drops: true,
        waiting: () => null,
        finish: (ids) => finishedRun(exercise, 'passed', ids),
      };
    return {
      drops: false,
      waiting: () => null,
      finish: (ids) => finishedRun(exercise, kind, ids, custom),
    };
  }

  private serve(exercise: ExerciseUnderTest, plan: RunPlan): void {
    this.api.on('POST /api/runs', (call) => this.submit(call, exercise, plan));
  }

  private submit(call: ApiCall, exercise: ExerciseUnderTest, plan: RunPlan): ApiReply {
    const mismatch = this.accountMismatch(call);
    if (mismatch !== null) return mismatch;
    const { clientRunId } = call.body as { clientRunId: string };
    if (!this.seen.has(clientRunId)) {
      this.seen.add(clientRunId);
      this.requests.push(`${call.method} ${call.path}`);
      this.bodies.push(JSON.stringify(call.body));
    }
    const rejection = this.rejections.shift();
    if (rejection !== undefined) return rejection;
    if (plan.drops) return { status: 0, abort: true };
    const known = this.submissions.get(clientRunId);
    const submission = known ?? this.open(clientRunId, exercise, plan);
    const first = plan.waiting(0);
    const accepted = first?.status === 'queued' ? first : FIRST_IN_QUEUE;
    return {
      status: known === undefined ? 202 : 200,
      json: { data: waitingRun(exercise, accepted, submission.ids) },
    };
  }

  private open(clientRunId: string, exercise: ExerciseUnderTest, plan: RunPlan): Submission {
    const index = this.submissions.size + 1;
    const ids: RunIds = { runId: runIdOf(index), attemptId: 100 + index };
    const submission: Submission = { ids, polls: 0, canceled: false };
    this.submissions.set(clientRunId, submission);
    this.api.on(`GET /api/runs/${ids.runId}`, () => ({
      status: 200,
      json: { data: this.poll(submission, exercise, plan) },
    }));
    this.api.on(`POST /api/runs/${ids.runId}/cancel`, (call) => {
      const mismatch = this.accountMismatch(call);
      if (mismatch !== null) return mismatch;
      submission.canceled = true;
      return { status: 200, json: { data: canceledRun(exercise, ids) } };
    });
    return submission;
  }

  private poll(submission: Submission, exercise: ExerciseUnderTest, plan: RunPlan): ServerRunBody {
    if (submission.canceled) return canceledRun(exercise, submission.ids);
    const state = plan.waiting(submission.polls);
    submission.polls += 1;
    return state === null
      ? plan.finish(submission.ids)
      : waitingRun(exercise, state, submission.ids);
  }
}
