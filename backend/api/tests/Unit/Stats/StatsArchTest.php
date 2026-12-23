<?php

use App\Stats\StatsRows;
use Illuminate\Support\Facades\DB;

const STATS_SOURCES = [
    'app/Stats', 'app/Http/Controllers/Admin/StatsController.php', 'app/Http/Controllers/Admin/OperationsController.php',
    'app/Http/Requests/Admin/StatsPeriodRequest.php', 'app/Http/Requests/Admin/ContentStatsRequest.php',
    'app/Http/Requests/Admin/ListStudentsRequest.php', 'app/Http/Requests/Admin/ListRunsRequest.php',
];

// The key of a catalog, which a FormRequest names to check that it exists.
const CATALOG_KEY_RULE = "Rule::exists('catalogs', 'code')";

const STATS_FORBIDDEN_WORDS = [
    'drafts', 'attempt_payloads', 'route_notes', 'sync_operations', 'sessions',
    'custom_test', 'program', 'stdout', 'stderr', 'nonce', 'reflection', 'note', 'body', 'raw_payload', 'report',
    'code_sha256', 'raw_sha256', 'payload_sha256', 'starter_hash', 'client_run_id', 'expected_tests',
];

/** @return list<string> */
function statsSourceProblems(string $source): array
{
    $source = str_replace(CATALOG_KEY_RULE, '', $source);
    $problems = [];
    foreach (STATS_FORBIDDEN_WORDS as $word) {
        if (preg_match('/(?<![\w$])'.preg_quote($word, '/').'(?!\w)/', $source) === 1) {
            $problems[] = "names {$word}";
        }
    }
    if (preg_match_all('/(?<![\w$])code(?!\w)/', $source, $matches, PREG_OFFSET_CAPTURE) > 0) {
        foreach ($matches[0] as [$word, $offset]) {
            if (substr($source, $offset - 5, 5) !== '`c`.`') {
                $problems[] = 'names code outside `c`.`code`';
            }
        }
    }
    if (preg_match('/(?<!::)\b(now|utc_timestamp|sysdate|curdate|curtime)\s*\(|\bcurrent_(timestamp|date)\b/i', $source) === 1) {
        $problems[] = 'reads the clock of MySQL';
    }
    if (preg_match('/for\s+update|for\s+share|lock\s+in\s+share\s+mode|lockForUpdate|sharedLock|transaction\(|AccountLock/i', $source) === 1) {
        $problems[] = 'takes a lock or opens a transaction';
    }

    return $problems;
}

/** @return list<string> */
function statsSourceFiles(): array
{
    $root = dirname(__DIR__, 3);
    $files = [];
    foreach (STATS_SOURCES as $source) {
        if (is_file("{$root}/{$source}")) {
            $files[] = "{$root}/{$source}";

            continue;
        }
        foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator("{$root}/{$source}", FilesystemIterator::SKIP_DOTS)) as $file) {
            if ($file->getExtension() === 'php') {
                $files[] = $file->getPathname();
            }
        }
    }

    return $files;
}

arch('App\Stats reaches the database only through StatsRows')
    ->expect('App\Stats')
    ->not->toUse([DB::class, 'Illuminate\Database\Query\Builder', 'Illuminate\Database\Eloquent\Builder'])
    ->ignoring(StatsRows::class);

it('recognizes each kind of forbidden source', function (string $source, array $problems) {
    expect(statsSourceProblems($source))->toBe($problems);
})->with([
    'a text column' => ['select `p`.`reflection` from `exercise_progress` as `p`', ['names reflection']],
    'a forbidden table' => ['select count(*) from `drafts`', ['names drafts']],
    'the code of a run' => ['select `r`.`code` from `runs` as `r`', ['names code outside `c`.`code`']],
    'the seal flag' => ['select sum(`s`.`code`) from `campaign_seals` as `s`', ['names code outside `c`.`code`']],
    'a hash of the code' => ['select `a`.`code_sha256` from `attempts` as `a`', ['names code_sha256']],
    'the clock of MySQL' => ['where `a`.`attempted_at` >= now() - interval 1 day', ['reads the clock of MySQL']],
    'current_timestamp' => ['where `x` < current_timestamp', ['reads the clock of MySQL']],
    'a lock' => ['select * from `progress_heads` for update', ['takes a lock or opens a transaction']],
]);

it('lets through the catalog code, the flags that contain code and the clock of PHP', function () {
    expect(statsSourceProblems('select `c`.`code` as `catalog`, `r`.`exit_code`, `w`.`code_sealed`, $note, Instant::now(), Rule::exists(\'catalogs\', \'code\')'))->toBe([]);
});

it('finds no forbidden name, clock or lock in the code of C5 (FR-006, FR-014, FR-004)', function () {
    $problems = [];
    foreach (statsSourceFiles() as $file) {
        foreach (statsSourceProblems((string) file_get_contents($file)) as $problem) {
            $problems[] = basename($file).": {$problem}";
        }
    }

    expect(statsSourceFiles())->not->toBe([])
        ->and($problems)->toBe([]);
});
