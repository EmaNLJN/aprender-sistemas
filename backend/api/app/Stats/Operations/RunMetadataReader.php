<?php

namespace App\Stats\Operations;

use App\Content\Record\RowFields;
use App\Runs\Record\Instant;
use App\Stats\Moment;
use App\Stats\StatsRows;
use App\Stats\StatsSql;

final class RunMetadataReader
{
    private const SQL = <<<'SQL'
        select `r`.`id`, `r`.`user_id`, `u`.`name`, `r`.`exercise_id`, `r`.`language`, `r`.`status`, `r`.`reason`,
          `r`.`executor_phase`, `r`.`exit_code`, `r`.`truncated`, `r`.`compile_ms`, `r`.`run_ms`,
          `r`.`created_at`, `r`.`started_at`, `r`.`finished_at`, (`r`.`cancel_requested_at` is not null) as `cancel_requested`
        from `runs` as `r`
        join `users` as `u` on `u`.`id` = `r`.`user_id`
        where `u`.`status` <> 'deleting' and {filters}
        order by `r`.`id` desc
        limit ?
        SQL;

    public function __construct(private StatsRows $rows) {}

    /** @return array{data: list<array<string, mixed>>, nextCursor: ?string} */
    public function page(RunFilters $filters): array
    {
        [$where, $bindings] = $this->conditions($filters);
        $rows = $this->rows->select(StatsSql::fill(self::SQL, ['{filters}' => $where]), [...$bindings, $filters->perPage + 1], 'runs');
        $page = array_slice($rows, 0, $filters->perPage);
        $data = [];
        foreach ($page as $row) {
            $data[] = $this->publish($row);
        }
        $last = $page === [] ? null : $page[count($page) - 1];

        return ['data' => $data, 'nextCursor' => count($rows) > $filters->perPage && $last !== null ? $last->string('id') : null];
    }

    /** @return array{string, list<int|string>} */
    private function conditions(RunFilters $filters): array
    {
        $clauses = ['1 = 1'];
        $bindings = [];
        if ($filters->status !== null) {
            $clauses[] = '`r`.`status` = ?';
            $bindings[] = $filters->status;
        }
        if ($filters->userId !== null) {
            $clauses[] = '`r`.`user_id` = ?';
            $bindings[] = $filters->userId;
        }
        if ($filters->exerciseId !== null) {
            $clauses[] = '`r`.`exercise_id` = ?';
            $bindings[] = $filters->exerciseId;
        }
        if ($filters->since !== null) {
            $clauses[] = '`r`.`created_at` >= ?';
            $bindings[] = Instant::format($filters->since);
        }
        if ($filters->cursor !== null) {
            $clauses[] = '`r`.`id` < ?';
            $bindings[] = $filters->cursor;
        }

        return [implode(' and ', $clauses), $bindings];
    }

    /** @return array<string, mixed> */
    private function publish(RowFields $row): array
    {
        $truncated = $row->nullableInt('truncated');

        return [
            'id' => $row->string('id'),
            'account' => ['id' => $row->int('user_id'), 'name' => $row->string('name')],
            'exerciseId' => $row->string('exercise_id'),
            'language' => $row->string('language'),
            'status' => $row->string('status'),
            'reason' => $row->nullableString('reason'),
            'executorPhase' => $row->nullableString('executor_phase'),
            'exitCode' => $row->nullableInt('exit_code'),
            'truncated' => $truncated === null ? null : $truncated === 1,
            'compileMs' => $row->nullableInt('compile_ms'),
            'runMs' => $row->nullableInt('run_ms'),
            'createdAt' => Moment::iso($row->string('created_at')),
            'startedAt' => Moment::iso($row->nullableString('started_at')),
            'finishedAt' => Moment::iso($row->nullableString('finished_at')),
            'cancelRequested' => $row->flag('cancel_requested'),
        ];
    }
}
