<?php

namespace App\Console\Bench;

use LogicException;

final class SyntheticPopulation
{
    private const OUTCOMES = [25 => 'passed', 70 => 'failed', 90 => 'compile_error', 95 => 'runtime_error', 97 => 'timeout', 99 => 'infra_error', 100 => 'canceled'];

    public function __construct(int $seed)
    {
        mt_srand($seed);
    }

    public static function outcome(int $roll): string
    {
        foreach (self::OUTCOMES as $limit => $outcome) {
            if ($roll <= $limit) {
                return $outcome;
            }
        }
        throw new LogicException("A roll goes from 1 to 100: {$roll}");
    }

    /**
     * @param  list<int>  $userIds
     * @param  list<string>  $exerciseIds
     * @return list<array{user_id: int, exercise_id: string, outcome: string, second: int}>
     */
    public function day(array $userIds, array $exerciseIds, int $attempts): array
    {
        $draws = [];
        for ($i = 0; $i < $attempts; $i++) {
            $draws[] = [
                'user_id' => $userIds[mt_rand(0, count($userIds) - 1)],
                'exercise_id' => $exerciseIds[mt_rand(0, count($exerciseIds) - 1)],
                'outcome' => self::outcome(mt_rand(1, 100)),
                'second' => mt_rand(0, 86_399),
            ];
        }

        return $draws;
    }
}
