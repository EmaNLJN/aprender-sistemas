<?php

namespace App\Stats;

use App\Auth\AccountStatus;
use App\Auth\Role;
use App\Content\Record\RowFields;
use App\Runs\Record\Instant;
use Carbon\CarbonImmutable;

final class OverviewReader
{
    /** The key of the row that WITH ROLLUP adds, whose bucket is NULL: the figures of the whole period. */
    private const WHOLE_PERIOD = -1;

    // The period narrows the table before STRAIGHT_JOIN matches it with the buckets, so it is read once; empty buckets are filled in PHP.
    private const ATTEMPTS_SQL = <<<'SQL'
        select `b`.`bucket`, {attempt_counts},
          count(distinct case when `a`.`counted` = 1 then `a`.`user_id` end) as `students`
        from `attempts` as `a`
        join `users` as `u` on `u`.`id` = `a`.`user_id` and {population}
        straight_join {buckets} on `a`.`attempted_at` >= `b`.`starts` and `a`.`attempted_at` < `b`.`ends`
        where `a`.`attempted_at` >= ? and `a`.`attempted_at` < ?
        group by `b`.`bucket` with rollup
        SQL;

    private const SOLVES_SQL = <<<'SQL'
        select `b`.`bucket`,
          coalesce(sum(`p`.`server_solved_at` is not null), 0) as `server`,
          coalesce(sum(`p`.`server_solved_at` is null), 0) as `imported`
        from `exercise_progress` as `p`
        join `users` as `u` on `u`.`id` = `p`.`user_id` and {population}
        straight_join {buckets} on `p`.`solved_at` >= `b`.`starts` and `p`.`solved_at` < `b`.`ends`
        where `p`.`solved_at` >= ? and `p`.`solved_at` < ?
        group by `b`.`bucket` with rollup
        SQL;

    private const NEW_STUDENTS_SQL = <<<'SQL'
        select `b`.`bucket`, count(*) as `students`
        from `users` as `u`
        straight_join {buckets} on `u`.`created_at` >= `b`.`starts` and `u`.`created_at` < `b`.`ends`
        where {population} and `u`.`created_at` >= ? and `u`.`created_at` < ?
        group by `b`.`bucket` with rollup
        SQL;

    private const IMPORTS_SQL = <<<'SQL'
        select `b`.`bucket`, count(*) as `imports`
        from `progress_imports` as `i`
        join `users` as `u` on `u`.`id` = `i`.`user_id` and {population}
        straight_join {buckets} on `i`.`imported_at` >= `b`.`starts` and `i`.`imported_at` < `b`.`ends`
        where `i`.`imported_at` >= ? and `i`.`imported_at` < ?
        group by `b`.`bucket` with rollup
        SQL;

    private const ACCOUNTS_SQL = 'select `role`, `status`, count(*) as `accounts` from `users` group by `role`, `status`';

    private const ACTIVITY_SQL = <<<'SQL'
        select
          coalesce(sum(`h`.`last_activity_at` >= ?), 0) as `last_day`,
          coalesce(sum(`h`.`last_activity_at` >= ?), 0) as `last_week`,
          coalesce(sum(`h`.`last_activity_at` >= ?), 0) as `last_month`,
          coalesce(sum(`h`.`last_activity_at` is null), 0) as `never`
        from `users` as `u`
        left join `progress_heads` as `h` on `h`.`user_id` = `u`.`id`
        where {population}
        SQL;

    private const INVITATIONS_SQL = <<<'SQL'
        select
          coalesce(sum(`expires_at` > ?), 0) as `pending`,
          coalesce(sum(`expires_at` <= ?), 0) as `expired`,
          coalesce(sum(`role` = 'admin' and `expires_at` > ?), 0) as `pending_admin`
        from `invitations`
        SQL;

    private const RESETS_SQL = <<<'SQL'
        select count(*) as `students`
        from `progress_heads` as `h`
        join `users` as `u` on `u`.`id` = `h`.`user_id` and {population}
        where `h`.`epoch` > 1
        SQL;

    public function __construct(private StatsRows $rows) {}

    /** @return array<string, mixed> */
    public function read(Period $period, CarbonImmutable $now): array
    {
        $buckets = $period->buckets();
        $figures = $this->figures($period, count($buckets));
        $series = [];
        foreach ($buckets as $index => $bucket) {
            $series[] = ['start' => $bucket['start'], ...$figures[$index]];
        }

        return [
            'accounts' => $this->accounts(),
            'activeStudents' => $this->activeStudents($now),
            'invitations' => $this->invitations($now),
            'resetStudents' => $this->rows->one(StatsSql::fill(self::RESETS_SQL), [], 'progress_heads')->int('students'),
            'totals' => $figures[self::WHOLE_PERIOD],
            'series' => $series,
        ];
    }

    /** @return array<int, array<string, mixed>> by bucket, empty ones included, plus the whole period */
    private function figures(Period $period, int $buckets): array
    {
        $bindings = [$period->bucketsJson(), $period->startsUtc(), $period->endsUtc()];
        $attempts = $this->byBucket(self::ATTEMPTS_SQL, $bindings, 'attempts');
        $solves = $this->byBucket(self::SOLVES_SQL, $bindings, 'exercise_progress');
        $students = $this->byBucket(self::NEW_STUDENTS_SQL, $bindings, 'users');
        $imports = $this->byBucket(self::IMPORTS_SQL, $bindings, 'progress_imports');
        $figures = [];
        foreach ([...range(0, $buckets - 1), self::WHOLE_PERIOD] as $index) {
            $row = $attempts[$index] ?? null;
            $solved = $solves[$index] ?? null;
            $figures[$index] = [
                ...($row === null ? AttemptCounts::zero() : AttemptCounts::from($row)),
                'firstSolves' => ['server' => $solved?->int('server') ?? 0, 'imported' => $solved?->int('imported') ?? 0],
                'newStudents' => ($students[$index] ?? null)?->int('students') ?? 0,
                'imports' => ($imports[$index] ?? null)?->int('imports') ?? 0,
                'studentsWhoRan' => $row?->int('students') ?? 0,
            ];
        }

        return $figures;
    }

    /**
     * @param  list<string>  $bindings
     * @return array<int, RowFields>
     */
    private function byBucket(string $sql, array $bindings, string $source): array
    {
        $rows = [];
        foreach ($this->rows->select(StatsSql::fill($sql), $bindings, $source) as $row) {
            $rows[$row->nullableInt('bucket') ?? self::WHOLE_PERIOD] = $row;
        }

        return $rows;
    }

    /** @return list<array{role: string, status: string, count: int}> */
    private function accounts(): array
    {
        $counts = [];
        foreach ($this->rows->select(self::ACCOUNTS_SQL, [], 'users') as $row) {
            $counts[$row->string('role').'|'.$row->string('status')] = $row->int('accounts');
        }
        $accounts = [];
        foreach (Role::cases() as $role) {
            foreach (AccountStatus::cases() as $status) {
                $accounts[] = ['role' => $role->value, 'status' => $status->value, 'count' => $counts[$role->value.'|'.$status->value] ?? 0];
            }
        }

        return $accounts;
    }

    /** @return array{lastDay: int, lastWeek: int, lastMonth: int, never: int} */
    private function activeStudents(CarbonImmutable $now): array
    {
        $row = $this->rows->one(
            StatsSql::fill(self::ACTIVITY_SQL),
            [Instant::format($now->subDay()), Instant::format($now->subDays(7)), Instant::format($now->subDays(30))],
            'progress_heads',
        );

        return ['lastDay' => $row->int('last_day'), 'lastWeek' => $row->int('last_week'), 'lastMonth' => $row->int('last_month'), 'never' => $row->int('never')];
    }

    /** @return array{pending: int, expired: int, pendingAdmin: int} */
    private function invitations(CarbonImmutable $now): array
    {
        $at = Instant::format($now);
        $row = $this->rows->one(self::INVITATIONS_SQL, [$at, $at, $at], 'invitations');

        return ['pending' => $row->int('pending'), 'expired' => $row->int('expired'), 'pendingAdmin' => $row->int('pending_admin')];
    }
}
