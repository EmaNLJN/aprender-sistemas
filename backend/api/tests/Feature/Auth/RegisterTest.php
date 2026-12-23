<?php

use App\Auth\AccountStatus;
use App\Auth\Invitations;
use App\Auth\Role;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Feature\Session\ProbeRoutes;
use Tests\Support\Browser;
use Tests\Support\MailWorld;

beforeEach(function () {
    useSampleBlockedPasswords();
    config(['taller.registration.open' => true, 'app.url' => 'https://taller.example']);
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    ProbeRoutes::register();
    $this->browser = Browser::for($this)->useDatabaseDrivers();
});

function register(object $test, array $overrides = []): TestResponse
{
    return $test->browser->post('/api/auth/register', $overrides + [
        'name' => 'Ana Pérez',
        'email' => 'Ana@X.com',
        'password' => 'x7Kp2mQ9vL4tZ8w',
        'password_confirmation' => 'x7Kp2mQ9vL4tZ8w',
        'privacyVersion' => config()->string('taller.privacy_version'),
    ]);
}

function mailKindsWaiting(): array
{
    foreach (range(1, DB::table('mail_jobs')->count()) as $ignored) {
        MailWorld::runWorker();
    }

    return array_map(fn ($sent) => [$sent->getOriginalMessage()->getSubject(), $sent->getOriginalMessage()->getTo()[0]->getAddress()], MailWorld::sent());
}

it('creates an unverified student, signs it in and mails the verification', function () {
    $response = register($this);

    $user = User::where('email', 'ana@x.com')->firstOrFail();
    $response->assertCreated()->assertExactJson(['data' => ['id' => $user->id, 'name' => 'Ana Pérez', 'email' => 'ana@x.com', 'role' => 'student', 'privacyAccepted' => true]]);
    expect($user->email_verified_at)->toBeNull()
        ->and($user->status)->toBe(AccountStatus::Active);
    $this->browser->get('/api/session')->assertJsonPath('user.id', $user->id);
    $this->browser->signedInAs($user)->get('/api/probe/study')->assertStatus(403)->assertJsonPath('code', 'email_unverified');
    expect(mailKindsWaiting())->toBe([['Confirmá tu email para el Taller Rust y Go', 'ana@x.com']]);
});

it('lets the new account study once it opens the mailed link', function () {
    register($this)->assertCreated();
    $this->browser->signedInAs(User::where('email', 'ana@x.com')->firstOrFail());
    MailWorld::runWorker();
    preg_match('/#verificar=(\S+)/', (string) MailWorld::sent()[0]->getOriginalMessage()->getTextBody(), $match);

    $this->browser->post('/api/auth/email/verify', ['token' => $match[1]])->assertNoContent();

    $this->browser->get('/api/probe/study')->assertOk();
});

it('tells the holder instead of creating a second account', function () {
    User::factory()->create(['email' => 'ana@x.com']);

    register($this)->assertStatus(422)->assertJsonPath('errors.email.0', 'Ya hay una cuenta con ese email.');

    expect(User::count())->toBe(1)
        ->and(mailKindsWaiting())->toBe([['Alguien intentó crear una cuenta con tu email', 'ana@x.com']]);
    $this->browser->get('/api/session')->assertJsonPath('user', null);
});

it('refuses a domain outside the list and queues nothing', function () {
    config(['taller.registration.allowed_domains' => ['escuela.edu.ar']]);

    register($this, ['email' => 'ana@otra.org'])
        ->assertStatus(422)
        ->assertJsonPath('errors.email.0', 'Con este email no se puede crear una cuenta: el registro está abierto sólo para algunos dominios.');

    expect(User::count())->toBe(0)->and(DB::table('mail_jobs')->count())->toBe(0);
});

it('applies the password policy', function () {
    register($this, ['password' => 'corta', 'password_confirmation' => 'corta'])->assertStatus(422)->assertJsonValidationErrorFor('password');

    expect(User::count())->toBe(0);
});

it('leaves a pending invitation of the address as it was', function () {
    app(Invitations::class)->issue('ana@x.com', Role::Student, null);
    $before = DB::table('invitations')->first(['token_hash', 'expires_at']);

    register($this)->assertCreated();

    expect(DB::table('invitations')->first(['token_hash', 'expires_at']))->toEqual($before);
});

it('answers 503 without mail and creates nothing', function () {
    config(['taller.mail.required' => true]);

    register($this)->assertStatus(503)->assertJsonPath('code', 'mail_unavailable');

    expect(User::count())->toBe(0);
    $this->browser->get('/api/session')->assertJsonPath('features.registration', false);
});

it('counts the verification of the registration against the hourly three', function () {
    register($this)->assertCreated();
    $this->browser->signedInAs(User::where('email', 'ana@x.com')->firstOrFail());

    $statuses = [];
    foreach (range(1, 3) as $ignored) {
        $statuses[] = $this->browser->post('/api/auth/email/verification-notification')->getStatusCode();
    }

    expect($statuses)->toBe([202, 202, 429]);
});

it('answers 503 without mail before looking at the body', function () {
    config(['taller.mail.required' => true]);

    $this->browser->post('/api/auth/register', ['email' => 'no-es-un-email'])->assertStatus(503)->assertJsonPath('code', 'mail_unavailable');
});

it('dates the session it opens, which is what limits its age', function () {
    $this->travelTo('2026-10-12 12:00:00');
    register($this)->assertCreated();
    $this->travel(5)->minutes();

    $this->browser->signedInAs(User::where('email', 'ana@x.com')->firstOrFail())
        ->get('/api/probe/authenticated-at')
        ->assertJsonPath('at', now()->subMinutes(5)->getTimestamp());
});
