<?php

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\ProgressWorld;
use Tests\Support\RunWorld;

it('synthesizes a tiny population and measures every reader over it', function () {
    RunWorld::exercise('rust-01', 'rust');
    RunWorld::exercise('go-01', 'go');
    ProgressWorld::seed([
        'contentVersion' => '0123456789abcdef0123456789abcdef', 'exercises' => [],
        'worlds' => [['id' => 'fx-world-1', 'checkpointOptions' => 3]],
        'workshops' => [['id' => 'fx-workshop-1', 'predictionOptions' => 3, 'objectives' => ['fx-obj-1'], 'steps' => ['e1', 'e2']]],
        'guide' => ['steps' => [['id' => 'fx-step-1', 'quizOptions' => 3]], 'resources' => []],
    ]);
    // Only the names that BenchDatabase reads change: the open connection keeps pointing at the test database.
    DB::connection()->getPdo();
    config(['database.connections.mysql.host' => 'mysql-bench', 'database.connections.mysql.database' => 'taller_stats_bench']);

    $synthesized = Artisan::call('stats:synthesize', ['--students' => 40, '--days' => 35, '--per-day' => 60]);

    expect($synthesized)->toBe(0)
        ->and(DB::table('attempts')->count())->toBe(2100)
        ->and(DB::table('runs')->count())->toBe(14 * 60);

    $measured = Artisan::call('stats:measure');
    $report = Artisan::output();

    expect($measured)->toBe(0)
        ->and(substr_count($report, ' ms (ok)'))->toBe(7)
        ->and($report)->not->toContain('stats_timeout');
});
