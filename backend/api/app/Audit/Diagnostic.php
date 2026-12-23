<?php

namespace App\Audit;

final class Diagnostic
{
    private const MAX_LINES = 8;

    private const MAX_WIDTH = 200;

    private const FAILURE = '/\A(?:error(?:\[E\d+\])?: |thread |panic: |fatal (?:runtime )?error: )/';

    public static function excerpt(?string $stderr, ?string $stdout): ?string
    {
        foreach ([$stderr, $stdout] as $stream) {
            $lines = self::meaningful($stream ?? '');
            if ($lines !== []) {
                return implode("\n", array_slice($lines, self::firstFailure($lines), self::MAX_LINES));
            }
        }

        return null;
    }

    /** @return list<string> */
    private static function meaningful(string $stream): array
    {
        $lines = [];
        foreach (explode("\n", $stream) as $line) {
            $line = rtrim($line);
            if ($line !== '' && ! str_contains($line, '__TALLER_')) {
                $lines[] = mb_strimwidth($line, 0, self::MAX_WIDTH, '…');
            }
        }

        return $lines;
    }

    /** @param  list<string>  $lines */
    private static function firstFailure(array $lines): int
    {
        foreach ($lines as $index => $line) {
            if (preg_match(self::FAILURE, $line) === 1) {
                return $index;
            }
        }

        return 0;
    }
}
