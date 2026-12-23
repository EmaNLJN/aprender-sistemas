<?php

namespace App\Console\Commands;

use App\Console\Bench\BenchDatabase;
use App\Console\Bench\ColdRun;
use App\Runs\Record\Instant;
use App\Stats\Accounts\StudentDetailReader;
use App\Stats\Accounts\StudentDirectory;
use App\Stats\Accounts\StudentFilters;
use App\Stats\Accounts\UsageSummary;
use App\Stats\Content\ContentFilters;
use App\Stats\Content\ContentStatsReader;
use App\Stats\Granularity;
use App\Stats\Operations\QueueReader;
use App\Stats\Operations\RunFilters;
use App\Stats\Operations\RunMetadataReader;
use App\Stats\OverviewReader;
use App\Stats\Period;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class MeasureStats extends Command
{
    protected $signature = 'stats:measure';

    protected $description = 'Mide en frío cada lector de las estadísticas, con el EXPLAIN de sus consultas (sólo en mysql-bench/taller_stats_bench)';

    private const SLOW_MS = 2000;

    /** High enough to read the whole cold time of a statement that the configured limit would cut. */
    private const MEASURING_LIMIT_MS = 600_000;

    public function handle(OverviewReader $overview, ContentStatsReader $content, StudentDirectory $students, StudentDetailReader $detail, UsageSummary $usage, RunMetadataReader $runs, QueueReader $queue): int
    {
        try {
            BenchDatabase::ensure();
        } catch (RuntimeException $refusal) {
            $this->error($refusal->getMessage());

            return self::FAILURE;
        }
        $latest = DB::scalar('select max(`attempted_at`) from `attempts`');
        if (! is_string($latest)) {
            $this->error('No hay intentos: corré stats:synthesize antes de medir.');

            return self::FAILURE;
        }
        $now = Instant::parse($latest)->addMinute();
        $timezone = config()->string('stats.timezone');
        $month = Period::of(null, null, Granularity::Day, $now, $timezone, 30);
        $year = Period::of(null, null, Granularity::Month, $now, $timezone, 366);
        $busiest = DB::scalar('select `user_id` from `attempts` group by `user_id` order by count(*) desc limit 1');
        $busiestId = is_numeric($busiest) ? (int) $busiest : 0;

        $limit = config()->integer('stats.max_execution_ms');
        config(['stats.max_execution_ms' => self::MEASURING_LIMIT_MS]);
        $run = new ColdRun;

        $this->line('# Medición de las estadísticas de C5');
        foreach ([
            'overview, 30 días por día' => fn () => $overview->read($month, $now),
            'overview, 366 días por mes' => fn () => $overview->read($year, $now),
            'exercises, 30 días, sin filtros' => fn () => $content->read(new ContentFilters(null, null, null), $month),
            'students, 100 por página, por última actividad' => fn () => $students->page(new StudentFilters(1, 100, null, null, '-lastActivity'), $now),
            'detalle del alumno con más intentos, 366 días' => fn () => $detail->read([], $busiestId, $year, $now),
            'ficha: el resumen de uso del alumno con más intentos' => fn () => $usage->of($busiestId, $now),
            'runs, la primera página de 50' => fn () => $runs->page(new RunFilters(null, null, null, null, null, 50)),
            'queue' => fn () => $queue->read($now),
        ] as $name => $case) {
            $this->report($name, $run->of($case), $limit);
        }
        config(['stats.max_execution_ms' => $limit]);

        return self::SUCCESS;
    }

    /** @param  array{elapsedMs: int, outcome: string, statements: list<array{sql: string, bindings: array<mixed>, ms: ?float}>}  $reading */
    private function report(string $name, array $reading, int $limit): void
    {
        $slow = $reading['elapsedMs'] > self::SLOW_MS ? ' — supera 2 000 ms' : '';
        $this->line('');
        $this->line("## {$name}: {$reading['elapsedMs']} ms ({$reading['outcome']}){$slow}");
        foreach ($reading['statements'] as $statement) {
            $this->explain($statement, $limit);
        }
    }

    /** @param  array{sql: string, bindings: array<mixed>, ms: ?float}  $statement */
    private function explain(array $statement, int $limit): void
    {
        $ms = $statement['ms'];
        $time = $ms === null ? 'cortada antes de terminar' : sprintf('%.1f ms', $ms);
        $over = $ms === null || $ms > $limit ? " — supera el tope de {$limit} ms" : '';
        $this->line(sprintf('- %s%s: `%s`', $time, $over, mb_substr((string) preg_replace('/\s+/', ' ', $statement['sql']), 0, 160)));
        // The default format of MySQL 9.7 is TREE, which has no columns to read.
        foreach (DB::select('explain format=traditional '.$statement['sql'], array_values($statement['bindings'])) as $row) {
            $plan = get_object_vars($row);
            $value = fn (string $column): string => is_scalar($plan[$column] ?? null) ? (string) $plan[$column] : '—';
            $this->line(sprintf('  - table %s, type %s, key %s, rows %s, extra %s', $value('table'), $value('type'), $value('key'), $value('rows'), $value('Extra')));
        }
    }
}
