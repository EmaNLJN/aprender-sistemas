<?php

namespace App\Stats\Accounts;

use App\Runs\Record\Instant;
use App\Stats\Moment;
use App\Stats\StatsRows;
use Carbon\CarbonImmutable;

final class UsageSummary
{
    private const SQL = <<<'SQL'
        select
          (select `h`.`last_activity_at` from `progress_heads` as `h` where `h`.`user_id` = ?) as `last_activity_at`,
          (select coalesce(sum(`p`.`server_solved_at` is not null), 0) from `exercise_progress` as `p` where `p`.`user_id` = ?) as `solved_server`,
          (select coalesce(sum(`p`.`solved_at` is not null and `p`.`server_solved_at` is null), 0) from `exercise_progress` as `p` where `p`.`user_id` = ?) as `solved_imported`,
          (select count(*) from `attempts` as `a` where `a`.`user_id` = ? and `a`.`counted` = 1 and `a`.`attempted_at` >= ?) as `attempts_last_month`,
          (select count(*) from `progress_imports` as `i` where `i`.`user_id` = ?) as `imports`
        SQL;

    public function __construct(private StatsRows $rows) {}

    /** @return array{lastActivityAt: ?string, solved: array{server: int, imported: int}, attemptsLastMonth: int, imports: int} */
    public function of(int $userId, CarbonImmutable $now): array
    {
        $row = $this->rows->one(self::SQL, [$userId, $userId, $userId, $userId, Instant::format($now->subDays(30)), $userId], 'users');

        return [
            'lastActivityAt' => Moment::iso($row->nullableString('last_activity_at')),
            'solved' => ['server' => $row->int('solved_server'), 'imported' => $row->int('solved_imported')],
            'attemptsLastMonth' => $row->int('attempts_last_month'),
            'imports' => $row->int('imports'),
        ];
    }
}
