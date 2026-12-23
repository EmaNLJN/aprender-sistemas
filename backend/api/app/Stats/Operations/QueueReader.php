<?php

namespace App\Stats\Operations;

use App\Runs\Record\Instant;
use App\Runs\RunStatus;
use App\Stats\Percentile;
use App\Stats\StatsRows;
use App\Stats\StatsSql;
use Carbon\CarbonImmutable;

final class QueueReader
{
    private const NOW_SQL = <<<'SQL'
        select
          coalesce(sum(`r`.`status` = 'queued'), 0) as `queued`,
          coalesce(sum(`r`.`status` = 'running'), 0) as `running`,
          min(case when `r`.`status` = 'queued' then `r`.`created_at` end) as `oldest_queued`
        from `runs` as `r`
        where `r`.`status` in ('queued', 'running')
        SQL;

    private const FINISHED_SQL = <<<'SQL'
        select count(*) as `finished`
        from `runs` as `r`
        where `r`.`created_at` >= ? and `r`.`status` in ({finished})
        SQL;

    private const TIMES_SQL = <<<'SQL'
        select timestampdiff(microsecond, `r`.`created_at`, `r`.`started_at`) div 1000 as `wait_ms`,
          case when `r`.`finished_at` is null then null else timestampdiff(microsecond, `r`.`started_at`, `r`.`finished_at`) div 1000 end as `duration_ms`
        from `runs` as `r`
        where `r`.`created_at` >= ? and `r`.`started_at` is not null and `r`.`status` in ({finished})
        SQL;

    private const INFRA_SQL = <<<'SQL'
        select `r`.`reason`, count(*) as `runs`
        from `runs` as `r`
        where `r`.`created_at` >= ? and `r`.`status` = 'infra_error'
        group by `r`.`reason`
        order by `r`.`reason`
        SQL;

    public function __construct(private StatsRows $rows) {}

    /** @return array<string, mixed> */
    public function read(CarbonImmutable $now): array
    {
        $current = $this->rows->one(self::NOW_SQL, [], 'runs');
        $oldest = $current->nullableString('oldest_queued');
        $since = Instant::format($now->subDay());
        $waits = [];
        $durations = [];
        foreach ($this->rows->select(self::amongFinished(self::TIMES_SQL), [$since], 'runs') as $row) {
            $waits[] = $row->int('wait_ms');
            $duration = $row->nullableInt('duration_ms');
            if ($duration !== null) {
                $durations[] = $duration;
            }
        }
        $infraErrors = [];
        foreach ($this->rows->select(self::INFRA_SQL, [$since], 'runs') as $row) {
            $infraErrors[] = ['reason' => $row->nullableString('reason'), 'runs' => $row->int('runs')];
        }

        return [
            'now' => [
                'queued' => $current->int('queued'),
                'running' => $current->int('running'),
                'oldestQueuedSeconds' => $oldest === null ? null : intdiv((int) $now->format('Uv') - (int) Instant::parse($oldest)->format('Uv'), 1000),
                'maxWaiting' => config()->integer('runs.queue.max_waiting'),
                'slots' => config()->integer('runs.executor.slots'),
            ],
            'lastDay' => [
                'finished' => $this->rows->one(self::amongFinished(self::FINISHED_SQL), [$since], 'runs')->int('finished'),
                'waitMs' => ['p50' => Percentile::of($waits, 50), 'p95' => Percentile::of($waits, 95)],
                'durationMs' => ['p50' => Percentile::of($durations, 50), 'p95' => Percentile::of($durations, 95)],
                'infraErrors' => $infraErrors,
            ],
        ];
    }

    // Naming the final statuses, instead of excluding the active ones, gives (status, created_at) one range per status.
    private static function amongFinished(string $sql): string
    {
        $finished = array_filter(RunStatus::cases(), fn (RunStatus $status): bool => ! $status->isActive());

        return StatsSql::fill($sql, ['{finished}' => implode(', ', array_map(fn (RunStatus $status): string => "'{$status->value}'", $finished))]);
    }
}
