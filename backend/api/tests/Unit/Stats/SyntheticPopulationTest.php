<?php

use App\Console\Bench\SyntheticPopulation;

it('splits the hundred rolls among the outcomes of a run', function (int $roll, string $outcome) {
    expect(SyntheticPopulation::outcome($roll))->toBe($outcome);
})->with([
    [1, 'passed'], [25, 'passed'], [26, 'failed'], [70, 'failed'], [71, 'compile_error'], [90, 'compile_error'],
    [91, 'runtime_error'], [95, 'runtime_error'], [96, 'timeout'], [97, 'timeout'], [98, 'infra_error'], [99, 'infra_error'], [100, 'canceled'],
]);

it('draws the same day from the same seed, inside the given accounts and exercises', function () {
    $first = (new SyntheticPopulation(7))->day([10, 11, 12], ['rust-01', 'go-01'], 50);
    $again = (new SyntheticPopulation(7))->day([10, 11, 12], ['rust-01', 'go-01'], 50);

    expect($first)->toBe($again)->toHaveCount(50)
        ->and(array_unique(array_column($first, 'user_id')))->each->toBeIn([10, 11, 12])
        ->and(array_unique(array_column($first, 'exercise_id')))->each->toBeIn(['rust-01', 'go-01'])
        ->and(max(array_column($first, 'second')))->toBeLessThan(86_400);
});
