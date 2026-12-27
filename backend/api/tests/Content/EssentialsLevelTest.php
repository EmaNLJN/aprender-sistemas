<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\RunWorld;

function essentialsLevelMigration(): Migration
{
    return require database_path('migrations/2026_12_27_100001_add_essentials_to_exercises_level.php');
}

/** @return list<array<string, mixed>> */
function storedExercises(): array
{
    return DB::table('exercises')->orderBy('id')->get()->map(fn (object $row) => (array) $row)->all();
}

/** @param  array<string, ?string>  $levels */
function seedExercisesWithLevels(array $levels): void
{
    foreach ($levels as $id => $level) {
        RunWorld::exercise($id, 'rust');
        DB::table('exercises')->where('id', $id)->update(['level' => $level]);
    }
}

it('stores the Essentials level on the exercises of its catalog', function () {
    Artisan::call('content:import');

    expect(DB::table('exercises')->where('catalog', 'essentials')->pluck('level')->unique()->values()->all())->toBe(['essentials'])
        ->and(DB::table('exercises')->where('catalog', '!=', 'essentials')->where('level', 'essentials')->count())->toBe(0);
});

it('keeps the Essentials level out of the other content with a level', function (string $table) {
    Artisan::call('content:import');

    expect(fn () => DB::table($table)->limit(1)->update(['level' => 'essentials']))
        ->toThrow(fn (QueryException $error) => expect($error->errorInfo[1])->toBe(1265));
})->with(['workshops', 'worlds', 'atlas_concepts']);

it('widens the level column of exercises that already exist without changing any of them', function () {
    $migration = essentialsLevelMigration();
    $migration->down();
    try {
        seedExercisesWithLevels(['rust-01' => 'beginner', 'rust-02' => 'medium', 'rust-03' => 'advanced', 'rust-04' => 'expert', 'rust-05' => null]);
        $before = storedExercises();
    } finally {
        $migration->up();
    }

    expect(storedExercises())->toBe($before)->toHaveCount(5);
});

it('refuses to narrow the column while an exercise has the Essentials level, and keeps it', function () {
    seedExercisesWithLevels(['rust-138' => 'essentials']);

    expect(fn () => essentialsLevelMigration()->down())->toThrow(QueryException::class);
    expect(DB::table('exercises')->where('id', 'rust-138')->value('level'))->toBe('essentials');
});
