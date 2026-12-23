<?php

use App\Models\User;
use App\Stats\Operations\QueueReader;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Tests\Support\Browser;
use Tests\Support\RowReads;
use Tests\Support\RunWorld;
use Tests\Support\StatsWorld;

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse(StatsWorld::NOW, 'UTC'));
    $this->ids = StatsWorld::create();
    $this->browser = Browser::for($this)->useDatabaseDrivers()->signIn(User::findOrFail($this->ids['admin']));
});

it('shows the queue now and the last day of runs, counted by hand', function () {
    $response = $this->browser->get('/api/admin/queue')->assertOk();

    expect($response->json('data'))->toBe([
        'now' => ['queued' => 2, 'running' => 0, 'oldestQueuedSeconds' => 120, 'maxWaiting' => 32, 'slots' => 4],
        'lastDay' => [
            'finished' => 2,
            'waitMs' => ['p50' => 1500, 'p95' => 1500],
            'durationMs' => ['p50' => 500, 'p95' => 500],
            'infraErrors' => [['reason' => 'executor_busy', 'runs' => 1]],
        ],
    ])->and($response->json('meta.generatedAt'))->toBe('2026-10-20T15:00:00.000Z');
});

/** A run that finished before the last day, with a wait and a duration that would move every figure. */
function oldRun(User $user): void
{
    RunWorld::run($user, ['status' => 'infra_error', 'reason' => 'executor_busy', 'program' => null, 'expires_at' => null,
        'created_at' => '2026-10-19 14:59:59.000', 'started_at' => '2026-10-19 15:10:00.000', 'finished_at' => '2026-10-19 15:20:00.000']);
}

it('leaves out of the last day a run created before it', function () {
    $before = $this->browser->get('/api/admin/queue')->assertOk()->json('data.lastDay');

    oldRun(User::findOrFail($this->ids['ana']));

    expect($this->browser->get('/api/admin/queue')->assertOk()->json('data.lastDay'))->toBe($before);
});

it('does not read the finished runs that are older than the last day', function () {
    $read = fn () => RowReads::during(fn () => app(QueueReader::class)->read(CarbonImmutable::parse(StatsWorld::NOW, 'UTC')));
    $without = $read();
    for ($n = 0; $n < 100; $n++) {
        oldRun(User::findOrFail($this->ids['ana']));
    }

    expect($read() - $without)->toBeLessThan(100);
});

it('reports the slots that the deployment configures', function () {
    config(['runs.executor.slots' => 6]);

    $this->browser->get('/api/admin/queue')->assertOk()->assertJsonPath('data.now.slots', 6);
});

it('reports an empty queue without inventing an age or a percentile', function () {
    DB::table('runs')->delete();

    expect($this->browser->get('/api/admin/queue')->assertOk()->json('data'))->toBe([
        'now' => ['queued' => 0, 'running' => 0, 'oldestQueuedSeconds' => null, 'maxWaiting' => 32, 'slots' => 4],
        'lastDay' => ['finished' => 0, 'waitMs' => ['p50' => null, 'p95' => null], 'durationMs' => ['p50' => null, 'p95' => null], 'infraErrors' => []],
    ]);
});
