<?php

use App\Runs\Evidence\TestVerdict;
use App\Runs\Evidence\Verdict;
use App\Runs\Execution\RunCloser;
use App\Runs\ExecutorPhase;
use App\Runs\Record\Instant;
use App\Runs\RunLimiters;
use App\Runs\RunReason;
use App\Runs\RunStatus;
use App\Runs\TestOutcome;
use Illuminate\Support\Facades\DB;
use Tests\Support\Browser;
use Tests\Support\RunWorld;

const ATTEMPT_ID_CLIENT_RUN_ID = '0199f4a2-8e03-7c5a-b3d1-9a77c0de4f99';

beforeEach(function () {
    $this->travelTo(Instant::parse('2026-10-05 12:00:00.000'));
    RunLimiters::register();
    RunWorld::exercise();
    $this->user = RunWorld::user();
    $this->browser = Browser::for($this)->useDatabaseDrivers()->signIn($this->user);
});

function attemptIdOfRow(string $runId): ?int
{
    $value = DB::table('runs')->where('id', $runId)->value('attempt_id');

    return $value === null ? null : (int) $value;
}

/** @return list<TestVerdict> */
function attemptIdVerdicts(TestOutcome $second): array
{
    return [new TestVerdict('t1', TestOutcome::Pass), new TestVerdict('t2', $second), new TestVerdict('t3', TestOutcome::Pass)];
}

it('publishes null while the run waits in the queue and while it runs', function () {
    $queued = RunWorld::run($this->user);
    $running = RunWorld::run($this->user, ['status' => 'running', 'started_at' => Instant::now()]);

    $waiting = $this->browser->get("/api/runs/{$queued->id}")->assertOk()->json('data');
    $working = $this->browser->get("/api/runs/{$running->id}")->assertOk()->json('data');

    expect($waiting)->toHaveKey('attemptId')
        ->and($waiting['attemptId'])->toBeNull()
        ->and($working)->toHaveKey('attemptId')
        ->and($working['attemptId'])->toBeNull();
});

it('publishes the attempt that closed the run, of the same account and exercise', function (Verdict $verdict) {
    $run = RunWorld::run($this->user, ['status' => 'running', 'started_at' => Instant::now()]);
    expect(app(RunCloser::class)->close($run->id, $verdict))->toBeTrue();
    $attemptId = attemptIdOfRow($run->id);

    $response = $this->browser->get("/api/runs/{$run->id}");

    $response->assertOk()->assertJsonPath('data.attemptId', $attemptId);
    $attempt = DB::table('attempts')->where('id', $attemptId)->first(['user_id', 'exercise_id']);
    expect($attemptId)->toBeInt()
        ->and($attempt?->user_id)->toBe($this->user->id)
        ->and($attempt?->exercise_id)->toBe('rust-01');
})->with([
    'passed' => [new Verdict(RunStatus::Passed, null, ExecutorPhase::Run, 0, false, 412, 31, '', '', attemptIdVerdicts(TestOutcome::Pass), null)],
    'failed' => [new Verdict(RunStatus::Failed, null, ExecutorPhase::Run, 0, false, 412, 31, '', '', attemptIdVerdicts(TestOutcome::Fail), null)],
    'compile_error' => [new Verdict(RunStatus::CompileError, null, ExecutorPhase::Compile, 1, false, 412, null, '', 'error[E0308]: mismatched types', [], null)],
    'runtime_error' => [new Verdict(RunStatus::RuntimeError, RunReason::Signal, ExecutorPhase::Run, 134, false, 412, 31, '', 'thread main panicked', [], null)],
    'timeout' => [new Verdict(RunStatus::Timeout, null, ExecutorPhase::Run, null, false, 412, 15000, '', '', [], null)],
    'infra_error' => [Verdict::infraError(RunReason::ExecutorError)],
]);

it('publishes the attempt of a run canceled in the queue in the answer to the cancellation', function () {
    $run = RunWorld::run($this->user);

    $response = $this->browser->post("/api/runs/{$run->id}/cancel");

    $attemptId = attemptIdOfRow($run->id);
    $response->assertOk()->assertJsonPath('data.status', 'canceled')->assertJsonPath('data.attemptId', $attemptId);
    expect($attemptId)->toBeInt();
});

it('publishes null on acceptance and the attempt to a retry that arrives after the close', function () {
    $body = ['clientRunId' => ATTEMPT_ID_CLIENT_RUN_ID, 'exerciseId' => 'rust-01', 'code' => 'fn main() {}'];
    $accepted = $this->browser->post('/api/runs', $body);
    $accepted->assertStatus(202);
    expect($accepted->json('data'))->toHaveKey('attemptId')
        ->and($accepted->json('data.attemptId'))->toBeNull();
    $runId = $accepted->json('data.id');
    expect(app(RunCloser::class)->close($runId, Verdict::infraError(RunReason::ExecutorError)))->toBeTrue();

    $retry = $this->browser->post('/api/runs', $body);

    $retry->assertOk()->assertJsonPath('data.attemptId', attemptIdOfRow($runId));
    expect(attemptIdOfRow($runId))->toBeInt();
});

it('keeps answering 404 to a finished run of another account', function () {
    $other = RunWorld::run(RunWorld::user(), ['status' => 'running', 'started_at' => Instant::now()]);
    app(RunCloser::class)->close($other->id, Verdict::infraError(RunReason::ExecutorError));

    $this->browser->get("/api/runs/{$other->id}")->assertNotFound()->assertJsonPath('code', 'not_found');
});
