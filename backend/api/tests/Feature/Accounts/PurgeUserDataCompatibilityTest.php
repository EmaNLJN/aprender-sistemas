<?php

use App\Jobs\PurgeUserData;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\Support\MailWorld;

/** The serialized command a release before C3c put in `jobs`: not encrypted and without the notice. */
function legacyPurgeCommand(int $userId): string
{
    $command = serialize(new PurgeUserData($userId));
    $without = str_replace('s:6:"notice";N;', '', $command);

    return $without === $command ? $command : (string) preg_replace_callback(
        '/^(O:\d+:"[^"]+":)(\d+)/',
        fn (array $match) => $match[1].((int) $match[2] - 1),
        $without,
    );
}

it('a purge queued before C3c still runs and sends no notice', function () {
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    $user = User::factory()->create(['status' => 'deleting']);
    $command = legacyPurgeCommand($user->id);
    DB::table('jobs')->insert([
        'queue' => 'default',
        'payload' => json_encode([
            'uuid' => (string) Str::uuid(),
            'displayName' => PurgeUserData::class,
            'job' => 'Illuminate\\Queue\\CallQueuedHandler@call',
            'maxTries' => 8,
            'timeout' => 300,
            'backoff' => '60,300,900,1800,3600',
            'data' => ['commandName' => PurgeUserData::class, 'command' => $command],
        ], JSON_THROW_ON_ERROR),
        'attempts' => 0,
        'reserved_at' => null,
        'available_at' => now()->getTimestamp(),
        'created_at' => now()->getTimestamp(),
    ]);

    Artisan::call('queue:work', ['connection' => 'database', '--queue' => 'default', '--once' => true, '--stop-when-empty' => true]);

    expect($command)->toStartWith('O:')->not->toContain('notice')
        ->and(DB::table('users')->where('id', $user->id)->exists())->toBeFalse()
        ->and(DB::table('failed_jobs')->count())->toBe(0)
        ->and(DB::table('mail_jobs')->count())->toBe(0);
});
