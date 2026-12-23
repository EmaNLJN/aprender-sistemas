<?php

namespace App\Stats\Content;

use App\Content\Record\RowFields;
use App\Stats\AttemptCounts;
use App\Stats\Median;
use App\Stats\Period;
use App\Stats\StatsRows;
use App\Stats\StatsSql;

final class ExerciseStats
{
    private const PROGRESS_SUMS = [
        'started', 'solved_server', 'solved_imported', 'assisted', 'solution_seen', 'prediction_answered', 'prediction_correct', 'again', 'practice', 'confident',
    ];

    private const EXERCISES_SQL = <<<'SQL'
        select `e`.`id`, `e`.`catalog`, `e`.`language`, `e`.`level`, `e`.`status`
        from `exercises` as `e`
        where {filters}
        order by `e`.`catalog`, `e`.`language`, `e`.`stage`, `e`.`id`
        SQL;

    // One row per exercise, solved or not and attempt count: the sums and the medians come from the same pass.
    private const PROGRESS_SQL = <<<'SQL'
        select `p`.`exercise_id`, `p`.`solved_at` is not null as `solved`, `p`.`attempt_count` as `value`,
          count(*) as `started`,
          coalesce(sum(`p`.`server_solved_at` is not null), 0) as `solved_server`,
          coalesce(sum(`p`.`solved_at` is not null and `p`.`server_solved_at` is null), 0) as `solved_imported`,
          coalesce(sum(`p`.`assisted` = 1), 0) as `assisted`,
          coalesce(sum(`p`.`solution_seen` = 1), 0) as `solution_seen`,
          coalesce(sum(`p`.`prediction_answer` is not null or `p`.`prediction_correct` = 1), 0) as `prediction_answered`,
          coalesce(sum(`p`.`prediction_correct` = 1), 0) as `prediction_correct`,
          coalesce(sum(`p`.`confidence` = 'again'), 0) as `again`,
          coalesce(sum(`p`.`confidence` = 'practice'), 0) as `practice`,
          coalesce(sum(`p`.`confidence` = 'confident'), 0) as `confident`
        from `exercise_progress` as `p`
        join `users` as `u` on `u`.`id` = `p`.`user_id` and {population}
        join `exercises` as `e` on `e`.`id` = `p`.`exercise_id`
        where {filters}
        group by `p`.`exercise_id`, `solved`, `p`.`attempt_count`
        SQL;

    private const CHOICES_SQL = <<<'SQL'
        select `p`.`exercise_id`, `p`.`hints_revealed`, `p`.`prediction_answer`, count(*) as `students`
        from `exercise_progress` as `p`
        join `users` as `u` on `u`.`id` = `p`.`user_id` and {population}
        join `exercises` as `e` on `e`.`id` = `p`.`exercise_id`
        where {filters} and (`p`.`hints_revealed` is not null or `p`.`prediction_answer` is not null)
        group by `p`.`exercise_id`, `p`.`hints_revealed`, `p`.`prediction_answer`
        SQL;

    private const ATTEMPTS_SQL = <<<'SQL'
        select `a`.`exercise_id`, {attempt_counts}
        from `attempts` as `a`
        join `users` as `u` on `u`.`id` = `a`.`user_id` and {population}
        join `exercises` as `e` on `e`.`id` = `a`.`exercise_id`
        where `a`.`attempted_at` >= ? and `a`.`attempted_at` < ? and {filters}
        group by `a`.`exercise_id`
        SQL;

    // STRAIGHT_JOIN keeps the verdicts after the attempts of the period: driven by the exercise, the plan reads all of them.
    private const TESTS_SQL = <<<'SQL'
        select `t`.`exercise_id`, `t`.`test_key`, min(`t`.`position`) as `position`,
          count(*) as `verdicts`,
          coalesce(sum(`t`.`outcome` = 'fail'), 0) as `fail`,
          coalesce(sum(`t`.`outcome` = 'missing'), 0) as `missing`
        from `attempts` as `a`
        join `users` as `u` on `u`.`id` = `a`.`user_id` and {population}
        straight_join `attempt_tests` as `t` on `t`.`attempt_id` = `a`.`id`
        join `exercises` as `e` on `e`.`id` = `t`.`exercise_id`
        where `a`.`counted` = 1 and `a`.`attempted_at` >= ? and `a`.`attempted_at` < ? and {filters}
        group by `t`.`exercise_id`, `t`.`test_key`
        order by `t`.`exercise_id`, `position`, `t`.`test_key`
        SQL;

    public function __construct(private StatsRows $rows) {}

    /** @return list<array<string, mixed>> */
    public function read(ContentFilters $filters, Period $period): array
    {
        [$where, $bindings] = $filters->exercises();
        $inPeriod = [$period->startsUtc(), $period->endsUtc(), ...$bindings];
        [$progress, $medians] = $this->progress($where, $bindings);
        $attempts = $this->keyed($this->rows->select(StatsSql::fill(self::ATTEMPTS_SQL, ['{filters}' => $where]), $inPeriod, 'attempts'));
        [$hints, $options] = $this->choices($where, $bindings);
        $tests = $this->tests($where, $inPeriod);

        $exercises = [];
        foreach ($this->rows->select(StatsSql::fill(self::EXERCISES_SQL, ['{filters}' => $where]), $bindings, 'exercises') as $exercise) {
            $id = $exercise->string('id');
            $row = $progress[$id] ?? null;
            $exercises[] = [
                'exerciseId' => $id,
                'catalog' => $exercise->string('catalog'),
                'language' => $exercise->string('language'),
                'level' => $exercise->nullableString('level'),
                'retired' => $exercise->string('status') !== 'active',
                'studentsStarted' => $row['started'] ?? 0,
                'solved' => ['server' => $row['solved_server'] ?? 0, 'imported' => $row['solved_imported'] ?? 0],
                ...(isset($attempts[$id]) ? AttemptCounts::from($attempts[$id]) : AttemptCounts::zero()),
                'attemptsMedian' => ['solved' => Median::of($medians[$id][1] ?? []), 'unsolved' => Median::of($medians[$id][0] ?? [])],
                'help' => [
                    'assisted' => $row['assisted'] ?? 0,
                    'solutionSeen' => $row['solution_seen'] ?? 0,
                    'hintsRevealed' => self::listOf($hints[$id] ?? [], 'hints'),
                ],
                'prediction' => [
                    'answered' => $row['prediction_answered'] ?? 0,
                    'correct' => $row['prediction_correct'] ?? 0,
                    'options' => self::listOf($options[$id] ?? [], 'option'),
                ],
                'confidence' => ['again' => $row['again'] ?? 0, 'practice' => $row['practice'] ?? 0, 'confident' => $row['confident'] ?? 0],
                'tests' => $tests[$id] ?? [],
            ];
        }

        return $exercises;
    }

    /**
     * @param  list<RowFields>  $rows
     * @return array<string, RowFields>
     */
    private function keyed(array $rows): array
    {
        $keyed = [];
        foreach ($rows as $row) {
            $keyed[$row->string('exercise_id')] = $row;
        }

        return $keyed;
    }

    /**
     * @param  list<string>  $bindings
     * @return array{array<string, array<string, int>>, array<string, array<int, array<int, int>>>} the sums by exercise, and
     *                                                                                              the students by exercise, solved (1) or not (0) and attempt count
     */
    private function progress(string $where, array $bindings): array
    {
        $sums = [];
        $medians = [];
        foreach ($this->rows->select(StatsSql::fill(self::PROGRESS_SQL, ['{filters}' => $where]), $bindings, 'exercise_progress') as $row) {
            $id = $row->string('exercise_id');
            foreach (self::PROGRESS_SUMS as $column) {
                $sums[$id][$column] = ($sums[$id][$column] ?? 0) + $row->int($column);
            }
            $medians[$id][$row->int('solved')][$row->int('value')] = $row->int('started');
        }

        return [$sums, $medians];
    }

    /**
     * @param  list<string>  $bindings
     * @return array{array<string, array<int, int>>, array<string, array<int, int>>} students by exercise and hints revealed, and by
     *                                                                               exercise and predicted option, each in ascending order
     */
    private function choices(string $where, array $bindings): array
    {
        $hints = [];
        $options = [];
        foreach ($this->rows->select(StatsSql::fill(self::CHOICES_SQL, ['{filters}' => $where]), $bindings, 'exercise_progress') as $row) {
            $id = $row->string('exercise_id');
            $students = $row->int('students');
            $revealed = $row->nullableInt('hints_revealed');
            if ($revealed !== null) {
                $hints[$id][$revealed] = ($hints[$id][$revealed] ?? 0) + $students;
            }
            $answer = $row->nullableInt('prediction_answer');
            if ($answer !== null) {
                $options[$id][$answer] = ($options[$id][$answer] ?? 0) + $students;
            }
        }

        return [self::ascending($hints), self::ascending($options)];
    }

    /**
     * @param  array<string, array<int, int>>  $byExercise
     * @return array<string, array<int, int>>
     */
    private static function ascending(array $byExercise): array
    {
        return collect($byExercise)->map(static fn (array $counts): array => collect($counts)->sortKeys()->all())->all();
    }

    /**
     * @param  list<string>  $bindings
     * @return array<string, list<array{testKey: string, verdicts: int, fail: int, missing: int}>>
     */
    private function tests(string $where, array $bindings): array
    {
        $byExercise = [];
        foreach ($this->rows->select(StatsSql::fill(self::TESTS_SQL, ['{filters}' => $where]), $bindings, 'attempt_tests') as $row) {
            $byExercise[$row->string('exercise_id')][] = [
                'testKey' => $row->string('test_key'),
                'verdicts' => $row->int('verdicts'),
                'fail' => $row->int('fail'),
                'missing' => $row->int('missing'),
            ];
        }

        return $byExercise;
    }

    /**
     * @param  array<int, int>  $counts
     * @return list<array<string, int>>
     */
    private static function listOf(array $counts, string $label): array
    {
        $list = [];
        foreach ($counts as $value => $students) {
            $list[] = [$label => $value, 'students' => $students];
        }

        return $list;
    }
}
