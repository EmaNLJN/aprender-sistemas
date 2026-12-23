<?php

use App\Console\Bench\ColdRun;
use App\Models\User;
use App\Stats\StatsRows;

it('keeps the statement that the time limit cuts, which the query log never gets', function () {
    config(['stats.max_execution_ms' => 100]);
    User::factory()->create();

    $reading = (new ColdRun)->of(fn () => app(StatsRows::class)->select('select 1 as `one` from `users` where sleep(1) = 0', [], 'users'));

    expect($reading['outcome'])->toBe('stats_timeout')
        ->and($reading['statements'])->toHaveCount(1)
        ->and($reading['statements'][0]['sql'])->toContain('sleep(1)')
        ->and($reading['statements'][0]['ms'])->toBeNull();
});

it('records each finished statement with its bindings and time, and nothing outside the run', function () {
    $run = new ColdRun;

    $reading = $run->of(fn () => app(StatsRows::class)->select('select ? as `one`', [7], 'probe'));
    app(StatsRows::class)->select('select 2 as `two`', [], 'probe');

    expect($reading['outcome'])->toBe('ok')
        ->and($reading['statements'])->toHaveCount(1)
        ->and($reading['statements'][0]['bindings'])->toBe([7])
        ->and($reading['statements'][0]['ms'])->toBeFloat();
});
