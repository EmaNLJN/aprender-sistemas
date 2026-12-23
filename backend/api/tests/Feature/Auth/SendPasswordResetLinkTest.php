<?php

use App\Auth\AccountStatus;
use App\Auth\Role;
use App\Jobs\SendPasswordResetLink;
use App\Mail\MailNotSent;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Tests\Support\MailWorld;

beforeEach(function () {
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    config(['app.url' => 'https://taller.example']);
    $this->handler = MailWorld::captureLogs();
});

function resetSkippedReasons(object $test): array
{
    return collect(MailWorld::recordsNamed($test->handler, 'mail.reset_skipped'))
        ->map(fn ($record) => $record->context['reason'])
        ->all();
}

it('sends an active student a link that resets the password', function () {
    $this->travelTo(now()->setTime(12, 0));
    User::factory()->create(['email' => 'ana@x.com']);

    SendPasswordResetLink::dispatchSync('ana@x.com');
    expect(DB::table('mail_jobs')->count())->toBe(1);
    MailWorld::runWorker();

    $text = MailWorld::sent()[0]->getOriginalMessage()->getTextBody();
    $expires = now()->addMinutes(60)->setTimezone('America/Argentina/Buenos_Aires')->format('d/m/Y \a \l\a\s H:i');
    preg_match('/#restablecer=([^&]+)&email=ana%40x\.com/', $text, $match);
    expect($text)->toContain('https://taller.example/#restablecer=')->toContain($expires);
    $this->postJson('/api/auth/reset-password', [
        'token' => $match[1],
        'email' => 'ana@x.com',
        'password' => 'una frase larga y nueva',
        'password_confirmation' => 'una frase larga y nueva',
    ])->assertOk();
});

it('sends nothing to an account that may not recover by mail', function (?array $attributes, string $reason) {
    if ($attributes !== null) {
        User::factory()->create(['email' => 'ana@x.com', ...$attributes]);
    }

    SendPasswordResetLink::dispatchSync('ana@x.com');

    expect(DB::table('mail_jobs')->count())->toBe(0)
        ->and(DB::table('password_reset_tokens')->where('email', 'ana@x.com')->count())->toBe(0)
        ->and(resetSkippedReasons($this))->toBe([$reason]);
})->with([
    'no account' => [null, 'no_account'],
    'disabled' => [['status' => AccountStatus::Disabled], 'not_active'],
    'being deleted' => [['status' => AccountStatus::Deleting], 'not_active'],
    'admin' => [['role' => Role::Admin], 'admin'],
]);

it('queues a single mail when the same account asks twice within a minute', function () {
    User::factory()->create(['email' => 'ana@x.com']);

    SendPasswordResetLink::dispatchSync('ana@x.com');
    SendPasswordResetLink::dispatchSync('ana@x.com');

    expect(DB::table('mail_jobs')->count())->toBe(1)
        ->and(resetSkippedReasons($this))->toBe(['throttled']);
});

it('issues no token in link-only mode', function () {
    config(['taller.mail.required' => true]);
    User::factory()->create(['email' => 'ana@x.com']);

    SendPasswordResetLink::dispatchSync('ana@x.com');

    expect(DB::table('password_reset_tokens')->count())->toBe(0)
        ->and(resetSkippedReasons($this))->toBe(['link_only']);
});

it('keeps the address out of the queued job', function () {
    config(['queue.default' => 'database']);

    SendPasswordResetLink::dispatch('ana@x.com');

    expect(DB::table('jobs')->count())->toBe(1)
        ->and(DB::table('jobs')->value('payload'))->not->toContain('ana@x.com')
        ->and(DB::table('jobs')->value('queue'))->toBe('default');
});

it('fails without the address in the exception, which failed_jobs keeps verbatim', function () {
    DB::listen(function ($query) {
        if (str_contains($query->sql, '`users`')) {
            throw new RuntimeException('select * from users where email = ana@x.com');
        }
    });

    expect(fn () => SendPasswordResetLink::dispatchSync('ana@x.com'))
        ->toThrow(fn (MailNotSent $error) => expect($error->getMessage())->not->toContain('ana@x.com')
            ->and($error->getPrevious())->toBeNull()
            ->and($error->cause())->toBe('RuntimeException 0'));
});
