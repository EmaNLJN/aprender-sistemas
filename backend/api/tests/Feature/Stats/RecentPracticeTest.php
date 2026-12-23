<?php

use App\Models\User;
use Carbon\CarbonImmutable;
use Tests\Support\Browser;
use Tests\Support\StatsWorld;

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse(StatsWorld::NOW, 'UTC'));
    $this->ids = StatsWorld::create();
    StatsWorld::addRecentPractice($this->ids);
    $this->browser = Browser::for($this)->useDatabaseDrivers()->signIn(User::findOrFail($this->ids['admin']));
});

const RECENT_ATTEMPTS = ['passed' => 1, 'failed' => 1, 'compileError' => 1, 'runtimeError' => 1, 'timeout' => 2];

it('counts the last week, the runtime errors and the timeouts of a student in each view of them', function () {
    $list = $this->browser->get('/api/admin/stats/students?q=ana@')->assertOk()->json('data.0');
    $detail = $this->browser->get("/api/admin/stats/students/{$this->ids['ana']}")->assertOk()->json('data');
    $ficha = $this->browser->get("/api/admin/users/{$this->ids['ana']}")->assertOk()->json('data.usage');

    expect($list['attempts'])->toBe(['lastWeek' => 3, 'lastMonth' => 6])
        ->and($detail['attempts']['total']['attempts'])->toBe(RECENT_ATTEMPTS)
        ->and($detail['exercises'][1])->toMatchArray(['exerciseId' => 'rust-01', 'solutionSeen' => true])
        ->and($ficha['attemptsLastMonth'])->toBe(6);
});

it('counts the runtime errors, the timeouts, the seen solution and the practice in the aggregates', function () {
    $totals = $this->browser->get('/api/admin/stats/overview?from=2026-10-01&to=2026-10-20')->assertOk()->json('data.totals');
    $exercise = $this->browser->get('/api/admin/stats/exercises?catalog=lab&language=rust&from=2026-10-01&to=2026-10-20')->assertOk()->json('data.exercises.0');

    expect($totals['attempts'])->toBe(['passed' => 4, 'failed' => 1, 'compileError' => 1, 'runtimeError' => 1, 'timeout' => 2])
        ->and($exercise['attempts'])->toBe(['passed' => 3, 'failed' => 1, 'compileError' => 0, 'runtimeError' => 1, 'timeout' => 2])
        ->and($exercise['help']['solutionSeen'])->toBe(1)
        ->and($exercise['confidence'])->toBe(['again' => 1, 'practice' => 1, 'confident' => 1]);
});
