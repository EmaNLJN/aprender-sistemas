<?php

use App\Stats\Accounts\StudentDetailReader;
use App\Stats\Content\ContentFilters;
use App\Stats\Content\ExerciseStats;
use App\Stats\Granularity;
use App\Stats\OverviewReader;
use App\Stats\Period;
use Carbon\CarbonImmutable;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Support\Facades\DB;
use Tests\Support\RowReads;
use Tests\Support\StatsWorld;

const EXTRA_ROWS = 300;

/** Twenty buckets by day, or a single one by month, over the same rows. */
function octoberPeriod(Granularity $granularity): Period
{
    return Period::of('2026-10-01', '2026-10-20', $granularity, CarbonImmutable::parse(StatsWorld::NOW, 'UTC'), 'America/Argentina/Buenos_Aires', 30);
}

/** One new student per row, each with an attempt, a solve and an import inside the period. */
function crowdTheOverview(): void
{
    $at = '2026-10-10 12:00:00.000';
    for ($n = 0; $n < EXTRA_ROWS; $n++) {
        $userId = DB::table('users')->insertGetId([
            'name' => "Extra {$n}", 'email' => "extra{$n}@stats.test", 'password' => 'x', 'role' => 'student', 'status' => 'active',
            'created_at' => $at, 'updated_at' => $at,
        ]);
        insertPassedAttempt($userId, $at);
        DB::table('exercise_progress')->insert([
            'user_id' => $userId, 'exercise_id' => 'rust-01', 'solved_at' => $at, 'revision' => 1, 'created_at' => $at, 'updated_at' => $at,
        ]);
        DB::table('progress_imports')->insert([
            'user_id' => $userId, 'import_id' => sprintf('0b0d3c1e-5f6a-4b7c-8d9e-%012d', $n), 'source' => 'storage', 'raw_payload' => '{}',
            'raw_sha256' => hash('sha256', (string) $n), 'report' => '{}', 'epoch' => 1, 'revision' => 1, 'imported_at' => $at,
        ]);
    }
}

function insertPassedAttempt(int $userId, string $at): int
{
    return DB::table('attempts')->insertGetId([
        'user_id' => $userId, 'exercise_id' => 'rust-01', 'epoch' => 1, 'legacy' => 0, 'outcome' => 'passed', 'grading_hash' => str_repeat('a', 64),
        'code_sha256' => str_repeat('e', 64), 'attempted_at' => $at, 'started_at' => $at, 'finished_at' => $at, 'created_at' => $at,
    ]);
}

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse(StatsWorld::NOW, 'UTC'));
    $this->ids = StatsWorld::create();
});

it('reads the overview tables once however many buckets the period has', function () {
    crowdTheOverview();
    $read = fn (Granularity $granularity) => RowReads::during(
        fn () => app(OverviewReader::class)->read(octoberPeriod($granularity), CarbonImmutable::parse(StatsWorld::NOW, 'UTC')),
    );

    // A second pass over any table would add at least EXTRA_ROWS reads; the extra buckets alone add far fewer.
    expect($read(Granularity::Day) - $read(Granularity::Month))->toBeLessThan(EXTRA_ROWS);
});

it('reads the attempts of a student once however many buckets the period has', function () {
    for ($n = 0; $n < EXTRA_ROWS; $n++) {
        insertPassedAttempt($this->ids['ana'], '2026-10-10 12:00:00.000');
    }
    $read = fn (Granularity $granularity) => RowReads::during(
        fn () => app(StudentDetailReader::class)->read([], $this->ids['ana'], octoberPeriod($granularity), CarbonImmutable::parse(StatsWorld::NOW, 'UTC')),
    );

    expect($read(Granularity::Day) - $read(Granularity::Month))->toBeLessThan(EXTRA_ROWS);
});

it('reads the verdicts per test from the attempts of the period, not from every verdict of the exercise', function () {
    $read = fn () => RowReads::during(
        fn () => app(ExerciseStats::class)->read(new ContentFilters(null, null, null), octoberPeriod(Granularity::Day)),
    );
    DB::table('users')->insert(array_map(fn (int $n) => [
        'name' => "Idle {$n}", 'email' => "idle{$n}@stats.test", 'password' => 'x', 'role' => 'student', 'status' => 'active', 'created_at' => '2026-08-01 00:00:00', 'updated_at' => '2026-08-01 00:00:00',
    ], range(1, 2000)));
    $before = $read();
    for ($n = 0; $n < EXTRA_ROWS; $n++) {
        $id = insertPassedAttempt($this->ids['ana'], '2026-08-01 12:00:00.000');
        foreach (['t1', 't2', 't3'] as $position => $testKey) {
            DB::table('attempt_tests')->insert(['attempt_id' => $id, 'test_key' => $testKey, 'exercise_id' => 'rust-01', 'position' => $position + 1, 'outcome' => 'pass']);
        }
    }

    // Three verdicts per attempt before the period: reading them by exercise would cost at least this many reads.
    expect($read() - $before)->toBeLessThan(3 * EXTRA_ROWS);
});

it('reads the attempts of the period once for both the series and the totals of the overview', function () {
    $read = fn () => RowReads::during(
        fn () => app(OverviewReader::class)->read(octoberPeriod(Granularity::Day), CarbonImmutable::parse(StatsWorld::NOW, 'UTC')),
    );
    $before = $read();
    for ($n = 0; $n < EXTRA_ROWS; $n++) {
        insertPassedAttempt($this->ids['ana'], '2026-10-10 12:00:00.000');
    }

    // A second statement for the totals would read every extra attempt again.
    expect($read() - $before)->toBeLessThan((int) (1.5 * EXTRA_ROWS));
});

it('reads the progress of the exercises twice, not once for each figure drawn from it', function () {
    $passes = 0;
    DB::listen(function (QueryExecuted $query) use (&$passes) {
        $passes += substr_count($query->sql, '`exercise_progress`');
    });

    app(ExerciseStats::class)->read(new ContentFilters(null, null, null), octoberPeriod(Granularity::Day));

    // Not RowReads: the join order, and with it the rows read, changes with the statistics that InnoDB recalculates on its own.
    expect($passes)->toBe(2);
});
