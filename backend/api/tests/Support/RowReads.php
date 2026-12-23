<?php

namespace Tests\Support;

use Closure;
use Illuminate\Support\Facades\DB;

/** Rows that MySQL reads through the storage handlers of this session, temporary tables included. */
final class RowReads
{
    public static function during(Closure $work): int
    {
        $before = self::total();
        $work();

        return self::total() - $before;
    }

    private static function total(): int
    {
        return (int) array_sum(array_column(array_map(get_object_vars(...), DB::select("show session status like 'Handler_read%'")), 'Value'));
    }
}
