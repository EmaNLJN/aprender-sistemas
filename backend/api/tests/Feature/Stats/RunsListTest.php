<?php

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Log;
use Tests\Support\Browser;
use Tests\Support\RunWorld;
use Tests\Support\StatsWorld;

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse(StatsWorld::NOW, 'UTC'));
    $this->ids = StatsWorld::create();
    $this->browser = Browser::for($this)->useDatabaseDrivers()->signIn(User::findOrFail($this->ids['admin']));
});

function runId(int $n): string
{
    return sprintf('019a0000-0000-7000-8000-%012d', $n);
}

it('lists the runs from the newest with only the allowed fields, without the accounts being deleted', function () {
    $response = $this->browser->get('/api/admin/runs')->assertOk();

    expect($response->json('data'))->toBe([
        ['id' => runId(3), 'account' => ['id' => $this->ids['caro'], 'name' => 'Caro Díaz'], 'exerciseId' => 'rust-01', 'language' => 'rust', 'status' => 'queued',
            'reason' => null, 'executorPhase' => null, 'exitCode' => null, 'truncated' => null, 'compileMs' => null, 'runMs' => null,
            'createdAt' => '2026-10-20T14:59:00.000Z', 'startedAt' => null, 'finishedAt' => null, 'cancelRequested' => false],
        ['id' => runId(2), 'account' => ['id' => $this->ids['beto'], 'name' => 'Beto Ruiz'], 'exerciseId' => 'go-01', 'language' => 'go', 'status' => 'infra_error',
            'reason' => 'executor_busy', 'executorPhase' => null, 'exitCode' => null, 'truncated' => null, 'compileMs' => null, 'runMs' => null,
            'createdAt' => '2026-10-19T16:00:00.000Z', 'startedAt' => null, 'finishedAt' => '2026-10-19T16:10:00.000Z', 'cancelRequested' => false],
        ['id' => runId(1), 'account' => ['id' => $this->ids['ana'], 'name' => 'Ana Pérez'], 'exerciseId' => 'rust-01', 'language' => 'rust', 'status' => 'passed',
            'reason' => null, 'executorPhase' => 'run', 'exitCode' => 0, 'truncated' => false, 'compileMs' => 300, 'runMs' => 200,
            'createdAt' => '2026-10-20T14:00:00.000Z', 'startedAt' => '2026-10-20T14:00:01.500Z', 'finishedAt' => '2026-10-20T14:00:02.000Z', 'cancelRequested' => false],
    ])->and($response->json('meta'))->toBe(['nextCursor' => null, 'retentionDays' => 14]);
    foreach (StatsWorld::CANARIES as $canary) {
        expect((string) $response->getContent())->not->toContain($canary);
    }
});

it('pages with the id of the last run as the cursor', function () {
    $first = $this->browser->get('/api/admin/runs?perPage=2')->assertOk();
    $second = $this->browser->get('/api/admin/runs?perPage=2&cursor='.$first->json('meta.nextCursor'))->assertOk();

    expect(array_column($first->json('data'), 'id'))->toBe([runId(3), runId(2)])
        ->and($first->json('meta.nextCursor'))->toBe(runId(2))
        ->and(array_column($second->json('data'), 'id'))->toBe([runId(1)])
        ->and($second->json('meta.nextCursor'))->toBeNull();
});

it('walks runs that share their creation instant one page at a time without repeating or skipping one', function () {
    $fede = User::findOrFail($this->ids['fede']);
    foreach ([15, 11, 14, 12, 13] as $n) {
        RunWorld::run($fede, ['id' => runId($n), 'exercise_id' => 'rust-01', 'status' => 'canceled', 'program' => null, 'expires_at' => null,
            'created_at' => '2026-10-20 14:30:00.000', 'finished_at' => '2026-10-20 14:30:00.000']);
    }
    $seen = [];
    $cursor = null;
    do {
        $page = $this->browser->get('/api/admin/runs?perPage=1&user='.$this->ids['fede'].($cursor === null ? '' : "&cursor={$cursor}"))->assertOk();
        $seen = [...$seen, ...array_column($page->json('data'), 'id')];
        $cursor = $page->json('meta.nextCursor');
    } while ($cursor !== null);

    expect($seen)->toBe([runId(15), runId(14), runId(13), runId(12), runId(11)]);
});

it('filters by status, account, exercise and local date', function (string $query, array $ids) {
    $query = str_replace('{ana}', (string) $this->ids['ana'], $query);

    expect(array_column($this->browser->get("/api/admin/runs?{$query}")->assertOk()->json('data'), 'id'))->toBe(array_map('runId', $ids));
})->with([
    'status' => ['status=infra_error', [2]],
    'account' => ['user={ana}', [1]],
    'exercise' => ['exercise=go-01', [2]],
    'since a local date' => ['since=2026-10-20', [3, 1]],
]);

it('answers 404 when the account of the filter is being deleted or does not exist', function () {
    $this->browser->get("/api/admin/runs?user={$this->ids['eva']}")->assertStatus(404)->assertJsonPath('code', 'not_found');
    $this->browser->get('/api/admin/runs?user=999999')->assertStatus(404)->assertJsonPath('code', 'not_found');
});

it('logs a list filtered by an account and not a list without that filter', function () {
    Log::spy();

    $this->browser->get('/api/admin/runs')->assertOk();
    $this->browser->get("/api/admin/runs?user={$this->ids['ana']}")->assertOk();

    Log::shouldHaveReceived('info')->once()->withArgs(fn (string $message, array $context = []) => $message === 'admin.student_viewed'
        && $context === ['target_id' => $this->ids['ana'], 'view' => 'runs']);
});

it('rejects a bad cursor, status, account, exercise or date', function (string $query, string $field) {
    $this->browser->get("/api/admin/runs?{$query}")->assertStatus(422)->assertJsonValidationErrorFor($field, 'errors');
})->with([
    'cursor' => ['cursor=nope', 'cursor'],
    'status' => ['status=done', 'status'],
    'account' => ['user=abc', 'user'],
    'exercise' => ['exercise=RUST 01', 'exercise'],
    'date' => ['since=20-10-2026', 'since'],
    'perPage' => ['perPage=0', 'perPage'],
]);
