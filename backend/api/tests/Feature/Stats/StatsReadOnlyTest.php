<?php

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Tests\Support\Browser;
use Tests\Support\StatsWorld;

it('writes nothing but the session and the cache and takes no lock on any route of C5 (SC-006)', function () {
    $this->travelTo(CarbonImmutable::parse(StatsWorld::NOW, 'UTC'));
    $ids = StatsWorld::create();
    $browser = Browser::for($this)->useDatabaseDrivers()->signIn(User::findOrFail($ids['admin']));
    $urls = [
        '/api/admin/stats/overview?from=2026-10-01&to=2026-10-20',
        '/api/admin/stats/exercises?from=2026-10-01&to=2026-10-20',
        '/api/admin/stats/students',
        "/api/admin/stats/students/{$ids['ana']}",
        "/api/admin/users/{$ids['ana']}",
        "/api/admin/runs?user={$ids['ana']}",
        '/api/admin/queue',
    ];

    $statements = [];
    foreach ($urls as $url) {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $browser->get($url)->assertOk();
        foreach (DB::getQueryLog() as $entry) {
            $statements[] = "{$url}: {$entry['query']}";
        }
        DB::disableQueryLog();
    }

    $writes = array_values(array_filter($statements, fn (string $statement) => preg_match('/:\s*(insert|update|delete|replace|truncate)\b/i', $statement) === 1
        && preg_match('/`(sessions|cache|cache_locks)`/i', $statement) !== 1));
    $locks = array_values(array_filter($statements, fn (string $statement) => preg_match('/for\s+update|for\s+share|lock\s+in\s+share\s+mode/i', $statement) === 1));

    expect($writes)->toBe([])->and($locks)->toBe([]);
});
