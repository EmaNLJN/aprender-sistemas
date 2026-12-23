<?php

use App\Console\Bench\BenchDatabase;
use App\Models\User;

it('refuses the test database, which is not the one of the measurement', function () {
    BenchDatabase::ensure();
})->throws(RuntimeException::class, 'mysql-bench/taller_stats_bench');

it('accepts only mysql-bench with taller_stats_bench, also when a url points elsewhere', function () {
    config(['database.connections.mysql.host' => 'mysql-bench', 'database.connections.mysql.database' => 'taller_stats_bench']);
    BenchDatabase::ensure();

    config(['database.connections.mysql.url' => 'mysql://root@mysql/taller']);
    expect(fn () => BenchDatabase::ensure())->toThrow(RuntimeException::class);
});

it('stops both commands before writing anything', function (string $command) {
    $users = User::count();

    $this->artisan($command)->expectsOutputToContain('mysql-bench/taller_stats_bench')->assertExitCode(1);

    expect(User::count())->toBe($users);
})->with(['stats:synthesize', 'stats:measure']);
