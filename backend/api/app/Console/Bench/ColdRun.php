<?php

namespace App\Console\Bench;

use Closure;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;

/**
 * Times one reader and keeps the statements it sends. They are taken before they run, because Laravel only logs
 * the ones that finish, and the statement that the time limit cuts is the one the report needs.
 */
final class ColdRun
{
    /** @var list<array{sql: string, bindings: array<mixed>, ms: ?float}> */
    private array $statements = [];

    private bool $recording = false;

    public function __construct()
    {
        DB::beforeExecuting(function (string $sql, array $bindings): void {
            if ($this->recording) {
                $this->statements[] = ['sql' => $sql, 'bindings' => $bindings, 'ms' => null];
            }
        });
        DB::listen(function (QueryExecuted $query): void {
            $last = count($this->statements) - 1;
            if ($this->recording && $last >= 0) {
                $this->statements[$last] = [...$this->statements[$last], 'ms' => (float) $query->time];
            }
        });
    }

    /** @return array{elapsedMs: int, outcome: string, statements: list<array{sql: string, bindings: array<mixed>, ms: ?float}>} */
    public function of(Closure $reader): array
    {
        $this->statements = [];
        $this->recording = true;
        $outcome = 'ok';
        $started = hrtime(true);
        try {
            $reader();
        } catch (HttpResponseException) {
            $outcome = 'stats_timeout';
        } finally {
            $this->recording = false;
        }

        return ['elapsedMs' => intdiv(hrtime(true) - $started, 1_000_000), 'outcome' => $outcome, 'statements' => $this->statements];
    }
}
