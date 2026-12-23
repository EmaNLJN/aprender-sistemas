<?php

use App\Admin\AccountChanges;
use App\Auth\EmailVerifications;
use App\Auth\Role;
use App\Jobs\SendPasswordResetLink;
use App\Models\User;
use Tests\Support\Browser;
use Tests\Support\MailWorld;

// The name of an unconfirmed account was typed by whoever registered it, who may not own the address.
beforeEach(function () {
    useSampleBlockedPasswords();
    config(['taller.registration.open' => true, 'app.url' => 'https://taller.example']);
    MailWorld::available();
    MailWorld::onDatabaseQueue();
});

function unconfirmedHolder(): User
{
    return User::factory()->unverified()->create(['email' => 'ana@x.com', 'name' => 'Ganaste un premio']);
}

function onlyMailBody(): string
{
    MailWorld::runWorker();

    return (string) MailWorld::sent()[0]->getOriginalMessage()->getTextBody();
}

it('greets an unconfirmed address without the name in', function (Closure $send) {
    $send($this);

    expect(onlyMailBody())->toStartWith("Hola:\n\n")->not->toContain('premio');
})->with([
    'the verification' => [fn () => app(EmailVerifications::class)->send(unconfirmedHolder())],
    'the recovery' => [function () {
        unconfirmedHolder();
        SendPasswordResetLink::dispatchSync('ana@x.com');
    }],
    'the admin role' => [fn () => app(AccountChanges::class)->change(User::factory()->admin()->create(), unconfirmedHolder()->id, Role::Admin, null)],
    'the registration attempt' => [function (object $test) {
        unconfirmedHolder();
        Browser::for($test)->useDatabaseDrivers()->post('/api/auth/register', [
            'name' => 'Ana', 'email' => 'ana@x.com', 'password' => 'x7Kp2mQ9vL4tZ8w',
            'password_confirmation' => 'x7Kp2mQ9vL4tZ8w', 'privacyVersion' => config()->string('taller.privacy_version'),
        ])->assertStatus(422);
    }],
]);
