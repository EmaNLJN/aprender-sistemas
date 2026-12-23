<?php

namespace App\Console\Commands;

use App\Console\Bench\BenchDatabase;
use App\Console\Bench\SyntheticPopulation;
use App\Content\Record\RowFields;
use App\Runs\Record\Instant;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class SynthesizeStats extends Command
{
    protected $signature = 'stats:synthesize {--students=5000} {--days=730} {--per-day=30000} {--seed=2026}';

    protected $description = 'Genera la población sintética de la medición de las estadísticas (sólo en mysql-bench/taller_stats_bench)';

    private const BATCH = 2000;

    private const PROGRESS_SQL = <<<'SQL'
        insert into `exercise_progress` (`user_id`, `exercise_id`, `solved_at`, `server_solved_at`, `attempt_count`, `last_attempt_at`, `revision`, `created_at`, `updated_at`)
        select `a`.`user_id`, `a`.`exercise_id`,
          min(case when `a`.`outcome` = 'passed' then `a`.`attempted_at` end),
          min(case when `a`.`outcome` = 'passed' then `a`.`attempted_at` end),
          sum(`a`.`counted`), max(`a`.`attempted_at`), 1, min(`a`.`attempted_at`), max(`a`.`attempted_at`)
        from `attempts` as `a`
        group by `a`.`user_id`, `a`.`exercise_id`
        SQL;

    private const CHECKPOINTS_SQL = <<<'SQL'
        insert into `campaign_checkpoints` (`user_id`, `world_id`, `passed`, `passed_at`, `last_answer`, `last_answer_set_at`, `revision`, `created_at`, `updated_at`)
        select `u`.`id`, `w`.`id`, (`u`.`id` + `w`.`position`) % 2, case when (`u`.`id` + `w`.`position`) % 2 = 1 then ? end, (`u`.`id` + `w`.`position`) % 3, ?, 1, ?, ?
        from `users` as `u` join `worlds` as `w` on `w`.`status` = 'active'
        where `u`.`email` like '%@bench.test' and (`u`.`id` + `w`.`position`) % 3 <> 0
        SQL;

    private const WORKSHOPS_SQL = <<<'SQL'
        insert into `workshop_progress` (`user_id`, `workshop_id`, `language`, `code_sealed`, `prediction_correct`, `answer`, `answer_set_at`, `revision`, `created_at`, `updated_at`)
        select `u`.`id`, `ws`.`id`, 'rust', (`u`.`id` + `ws`.`position`) % 2, (`u`.`id` + `ws`.`position`) % 2, (`u`.`id` + `ws`.`position`) % 3, ?, 1, ?, ?
        from `users` as `u` join `workshops` as `ws` on `ws`.`status` = 'active'
        where `u`.`email` like '%@bench.test' and (`u`.`id` + `ws`.`position`) % 4 = 0
        SQL;

    private const ROUTE_SQL = <<<'SQL'
        insert into `route_marks` (`user_id`, `kind`, `item_key`, `marked`, `set_at`, `revision`, `created_at`, `updated_at`)
        select `u`.`id`, 'step', `s`.`id`, 1, ?, 1, ?, ?
        from `users` as `u` join `guide_steps` as `s` on `s`.`status` = 'active'
        where `u`.`email` like '%@bench.test' and (`u`.`id` + `s`.`position`) % 2 = 0
        SQL;

    private const RUNS_SQL = <<<'SQL'
        insert into `runs` (`id`, `user_id`, `client_run_id`, `exercise_id`, `language`, `epoch`, `grading_hash`, `expected_tests`, `nonce`, `code`,
          `status`, `compile_ms`, `run_ms`, `created_at`, `started_at`, `finished_at`, `attempt_id`)
        select uuid(), `a`.`user_id`, uuid(), `a`.`exercise_id`, `e`.`language`, 1, `a`.`grading_hash`, '[]', left(sha2(`a`.`id`, 256), 32), repeat('fn main() {}\n', 160),
          `a`.`outcome`, 400, 100, `a`.`attempted_at`, `a`.`started_at`, `a`.`finished_at`, `a`.`id`
        from `attempts` as `a` join `exercises` as `e` on `e`.`id` = `a`.`exercise_id`
        where `a`.`attempted_at` >= ?
        SQL;

    public function handle(): int
    {
        try {
            BenchDatabase::ensure();
        } catch (RuntimeException $refusal) {
            $this->error($refusal->getMessage());

            return self::FAILURE;
        }
        $exercises = $this->activeExercises();
        if ($exercises === []) {
            $this->error('Falta el contenido: corré content:import antes de sintetizar.');

            return self::FAILURE;
        }
        $days = $this->number('days');
        $end = Instant::now()->startOfDay();
        $start = $end->subDays($days);
        $userIds = $this->students($this->number('students'), $start, $end);
        $tests = $this->testKeys();
        $population = new SyntheticPopulation($this->number('seed'));
        $max = DB::table('attempts')->max('id');
        $nextId = (is_numeric($max) ? (int) $max : 0) + 1;
        for ($day = 0; $day < $days; $day++) {
            foreach (array_chunk($population->day($userIds, array_keys($exercises), $this->number('per-day')), self::BATCH) as $chunk) {
                $nextId = $this->insertAttempts($chunk, $start->addDays($day), $exercises, $tests, $nextId);
            }
            if ($day % 30 === 29) {
                $this->info('Días generados: '.($day + 1)." de {$days}.");
            }
        }
        $at = Instant::format($end);
        DB::statement(self::PROGRESS_SQL);
        DB::statement(self::CHECKPOINTS_SQL, [$at, $at, $at, $at]);
        DB::statement(self::WORKSHOPS_SQL, [$at, $at, $at]);
        DB::statement(self::ROUTE_SQL, [$at, $at, $at]);
        DB::statement(self::RUNS_SQL, [Instant::format($end->subDays(14))]);
        $this->info('Población sintética lista: '.count($userIds).' alumnos, '.($nextId - 1).' intentos.');

        return self::SUCCESS;
    }

    private function number(string $option): int
    {
        $value = $this->option($option);

        return is_numeric($value) ? (int) $value : throw new RuntimeException("--{$option} tiene que ser un número.");
    }

    /** @return array<string, string> grading hash by exercise id */
    private function activeExercises(): array
    {
        $exercises = [];
        foreach (DB::select("select `id`, `grading_hash` from `exercises` where `status` = 'active' order by `id`") as $row) {
            $fields = new RowFields(get_object_vars($row), 'exercises');
            $exercises[$fields->string('id')] = $fields->string('grading_hash');
        }

        return $exercises;
    }

    /** @return array<string, list<string>> active test keys by exercise, in order */
    private function testKeys(): array
    {
        $tests = [];
        foreach (DB::select("select `exercise_id`, `test_key` from `exercise_tests` where `status` = 'active' order by `exercise_id`, `position`") as $row) {
            $fields = new RowFields(get_object_vars($row), 'exercise_tests');
            $tests[$fields->string('exercise_id')][] = $fields->string('test_key');
        }

        return $tests;
    }

    /** @return list<int> */
    private function students(int $count, CarbonImmutable $start, CarbonImmutable $end): array
    {
        $at = Instant::format($start);
        foreach (array_chunk(range(1, $count), 1000) as $chunk) {
            $rows = [];
            foreach ($chunk as $n) {
                $rows[] = [
                    'name' => sprintf('Alumno %05d', $n), 'email' => sprintf('alumno%05d@bench.test', $n), 'password' => 'bench',
                    'role' => 'student', 'status' => 'active', 'email_verified_at' => $at, 'created_at' => $at, 'updated_at' => $at,
                ];
            }
            DB::table('users')->insert($rows);
        }
        $ids = [];
        foreach (DB::select("select `id` from `users` where `email` like '%@bench.test' order by `id`") as $row) {
            $ids[] = (new RowFields(get_object_vars($row), 'users'))->int('id');
        }
        $heads = [];
        foreach ($ids as $index => $id) {
            $heads[] = [
                'user_id' => $id, 'epoch' => 1, 'revision' => 1, 'last_activity_at' => Instant::format($end->subMinutes(($index * 37) % 43_200)),
                'created_at' => $at, 'updated_at' => $at,
            ];
        }
        foreach (array_chunk($heads, 1000) as $chunk) {
            DB::table('progress_heads')->insert($chunk);
        }

        return $ids;
    }

    /**
     * @param  list<array{user_id: int, exercise_id: string, outcome: string, second: int}>  $chunk
     * @param  array<string, string>  $exercises
     * @param  array<string, list<string>>  $tests
     */
    private function insertAttempts(array $chunk, CarbonImmutable $dayStart, array $exercises, array $tests, int $nextId): int
    {
        $attempts = [];
        $verdicts = [];
        foreach ($chunk as $draw) {
            $at = Instant::format($dayStart->addSeconds($draw['second']));
            $attempts[] = [
                'id' => $nextId, 'user_id' => $draw['user_id'], 'exercise_id' => $draw['exercise_id'], 'epoch' => 1, 'legacy' => 0,
                'outcome' => $draw['outcome'], 'grading_hash' => $exercises[$draw['exercise_id']], 'code_sha256' => hash('sha256', (string) $nextId),
                'attempted_at' => $at, 'started_at' => $at, 'finished_at' => $at, 'created_at' => $at,
            ];
            if ($draw['outcome'] === 'passed' || $draw['outcome'] === 'failed') {
                foreach ($tests[$draw['exercise_id']] ?? [] as $position => $key) {
                    $verdicts[] = [
                        'attempt_id' => $nextId, 'test_key' => $key, 'exercise_id' => $draw['exercise_id'], 'position' => $position + 1,
                        'outcome' => $draw['outcome'] === 'failed' && $position === 0 ? 'fail' : 'pass',
                    ];
                }
            }
            $nextId++;
        }
        DB::table('attempts')->insert($attempts);
        if ($verdicts !== []) {
            DB::table('attempt_tests')->insert($verdicts);
        }

        return $nextId;
    }
}
