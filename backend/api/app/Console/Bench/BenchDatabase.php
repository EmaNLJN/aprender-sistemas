<?php

namespace App\Console\Bench;

use Illuminate\Support\ConfigurationUrlParser;
use RuntimeException;

final class BenchDatabase
{
    public const HOST = 'mysql-bench';

    public const DATABASE = 'taller_stats_bench';

    public static function ensure(): void
    {
        $name = config()->string('database.default');
        $effective = (new ConfigurationUrlParser)->parseConfiguration(config()->array("database.connections.{$name}"));
        $host = $effective['host'] ?? null;
        $database = $effective['database'] ?? null;
        $socket = $effective['unix_socket'] ?? '';
        if (isset($effective['read']) || isset($effective['write']) || $host !== self::HOST || $database !== self::DATABASE || $socket !== '') {
            throw new RuntimeException('La medición sólo corre contra mysql-bench/taller_stats_bench (perfil stats-bench de Compose).');
        }
    }
}
