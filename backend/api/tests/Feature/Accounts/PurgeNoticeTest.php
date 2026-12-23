<?php

use App\Accounts\AccountDeletion;
use App\Jobs\PurgeUserData;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\MailWorld;

beforeEach(function () {
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    config(['queue.default' => 'database']);
});

function runPurgeWorker(): void
{
    Artisan::call('queue:work', ['connection' => 'database', '--queue' => 'default', '--once' => true, '--stop-when-empty' => true]);
}

function mailedNotices(): array
{
    foreach (range(1, DB::table('mail_jobs')->count()) as $ignored) {
        MailWorld::runWorker();
    }

    return array_map(fn ($sent) => [
        $sent->getOriginalMessage()->getSubject(),
        $sent->getOriginalMessage()->getTo()[0]->getAddress(),
        str_contains((string) $sent->getOriginalMessage()->getTextBody(), 'Hola, Ana Pérez:'),
    ], MailWorld::sent());
}

it('mails the deleted notice with the name the account had, after the purge', function () {
    $user = User::factory()->create(['email' => 'ana@x.com', 'name' => 'Ana Pérez']);

    app(AccountDeletion::class)->request($user->id);
    runPurgeWorker();

    expect(DB::table('users')->where('id', $user->id)->exists())->toBeFalse()
        ->and(DB::table('mail_jobs')->count())->toBe(1)
        ->and(mailedNotices())->toBe([['Borramos tu cuenta del Taller Rust y Go', 'ana@x.com', true]]);
});

it('sends no notice to an address nobody verified', function () {
    $user = User::factory()->unverified()->create();

    app(AccountDeletion::class)->request($user->id);
    runPurgeWorker();

    expect(DB::table('users')->where('id', $user->id)->exists())->toBeFalse()
        ->and(DB::table('mail_jobs')->count())->toBe(0);
});

it('sends no notice when the purge deletes nothing', function () {
    $user = User::factory()->create();
    app(AccountDeletion::class)->request($user->id);
    DB::table('users')->where('id', $user->id)->update(['status' => 'active']);

    runPurgeWorker();

    expect(DB::table('mail_jobs')->count())->toBe(0);
});

it('carries the notice when a stuck purge is resumed', function () {
    $user = User::factory()->create(['email' => 'ana@x.com', 'name' => 'Ana Pérez', 'status' => 'deleting']);
    DB::table('users')->where('id', $user->id)->update(['updated_at' => Carbon::now()->subHour()]);

    $this->artisan('taller:resume-purges')->assertSuccessful();
    runPurgeWorker();

    expect(mailedNotices())->toBe([['Borramos tu cuenta del Taller Rust y Go', 'ana@x.com', true]]);
});

it('keeps the address and the name out of the queued purge', function () {
    $user = User::factory()->create(['email' => 'secreta@x.com', 'name' => 'Ana Pérez']);

    app(AccountDeletion::class)->request($user->id);

    $payload = (string) DB::table('jobs')->where('queue', 'default')->value('payload');
    expect($payload)->toContain(class_basename(PurgeUserData::class))
        ->not->toContain('secreta@x.com')
        ->not->toContain('Ana P');
});

it('sends no notice when the deletion ledger is reapplied', function () {
    $user = User::factory()->create(['email' => 'ana@x.com']);
    $ledger = tempnam(sys_get_temp_dir(), 'ledger');
    file_put_contents($ledger, "user_id\tuser_created_at\tdeleted_at\n{$user->id}\t".$user->fresh()->created_at->format('Y-m-d H:i:s.v')."\t2026-10-06 08:30:00.000\n");

    Artisan::call('taller:reapply-deletions', ['archivo' => $ledger]);
    @unlink($ledger);

    expect(DB::table('users')->where('id', $user->id)->exists())->toBeFalse()
        ->and(DB::table('mail_jobs')->count())->toBe(0);
});
