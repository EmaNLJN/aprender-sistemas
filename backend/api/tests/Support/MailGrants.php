<?php

namespace Tests\Support;

use Illuminate\Support\Str;
use RuntimeException;

final class MailGrants
{
    /**
     * The privilege clauses db-grants.sql gives taller_mail in its tables phase, aimed at $database.
     *
     * @return list<string> e.g. "SELECT, INSERT, UPDATE, DELETE ON `taller_test`.`mail_jobs`"
     */
    public static function clauses(string $database): array
    {
        $sql = file_get_contents(base_path('tests/Fixtures/db-grants.sql'));
        if ($sql === false) {
            throw new RuntimeException('db-grants.sql is not in tests/Fixtures: rebuild the test image.');
        }
        preg_match_all("/^GRANT (.+) TO 'taller_mail'@'%';$/m", Str::after($sql, '-- @phase tables'), $matches);

        return array_values(array_map(
            fn (string $clause) => str_replace('ON `taller`.', "ON `{$database}`.", $clause),
            $matches[1],
        ));
    }
}
