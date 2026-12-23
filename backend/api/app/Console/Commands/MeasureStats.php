<?php

namespace App\Console\Commands;

use App\Console\Bench\BenchDatabase;
use App\Runs\Record\Instant;
use App\Stats\Accounts\StudentDetailReader;
use App\Stats\Accounts\StudentDirectory;
use App\Stats\Accounts\StudentFilters;
use App\Stats\Content\ContentFilters;
use App\Stats\Content\ContentStatsReader;
use App\Stats\Granularity;
use App\Stats\Operations\QueueReader;
use App\Stats\Operations\RunFilters;
use App\Stats\Operations\RunMetadataReader;
use App\Stats\OverviewReader;
use App\Stats\Period;
use Closure;
use Illuminate\Console\Command;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;
use RuntimeException;

final class MeasureStats extends Command
{
    protected $signature = 'stats:measure';

    protected $description = 'Mide en frío cada lector de las estadísticas, con el EXPLAIN de sus consultas (sólo en mysql-bench/taller_stats_bench)';

    private const SLOW_MS = 2000;

    public function handle(OverviewReader $overview, ContentStatsReader $content, StudentDirectory $students, StudentDetailReader $detail, RunMetadataReader $runs, QueueReader $queue): int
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

        $this->line('# Medición de las estadísticas de C5');
        foreach ([
            'overview, 30 días por día' => fn () => $overview->read($month, $now),
            'overview, 366 días por mes' => fn () => $overview->read($year, $now),
            'exercises, 30 días, sin filtros' => fn () => $content->read(new ContentFilters(null, null, null), $month),
            'students, 100 por página, por última actividad' => fn () => $students->page(new StudentFilters(1, 100, null, null, '-lastActivity'), $now),
            'detalle del alumno con más intentos, 366 días' => fn () => $detail->read([], $busiestId, $year, $now),
            'runs, la primera página de 50' => fn () => $runs->page(new RunFilters(null, null, null, null, null, 50)),
            'queue' => fn () => $queue->read($now),
        ] as $name => $case) {
            $this->measure($name, $case);
        }

        return self::SUCCESS;
    }

    private function measure(string $name, Closure $case): void
    {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $started = hrtime(true);
        $outcome = 'ok';
        try {
            $case();
        } catch (HttpResponseException) {
            $outcome = 'stats_timeout';
        }
        $elapsed = intdiv(hrtime(true) - $started, 1_000_000);
        $queries = DB::getQueryLog();
        DB::disableQueryLog();

        $this->line('');
        $this->line("## {$name}: {$elapsed} ms ({$outcome})".($elapsed > self::SLOW_MS ? ' — supera 2 000 ms' : ''));
        foreach ($queries as $query) {
            $this->explain($query);
        }
    }

    private function explain(mixed $query): void
    {
        if (! is_array($query) || ! is_string($query['query'] ?? null) || ! is_array($query['bindings'] ?? null)) {
            return;
        }
        $sql = $query['query'];
        $time = is_numeric($query['time'] ?? null) ? (float) $query['time'] : 0.0;
        $this->line(sprintf('- %.1f ms: `%s`', $time, mb_substr((string) preg_replace('/\s+/', ' ', $sql), 0, 160)));
        foreach (DB::select('explain '.$sql, array_values($query['bindings'])) as $row) {
            $plan = get_object_vars($row);
            $value = fn (string $column): string => is_scalar($plan[$column] ?? null) ? (string) $plan[$column] : '—';
            $this->line(sprintf('  - table %s, type %s, key %s, rows %s, extra %s', $value('table'), $value('type'), $value('key'), $value('rows'), $value('Extra')));
        }
    }
}
