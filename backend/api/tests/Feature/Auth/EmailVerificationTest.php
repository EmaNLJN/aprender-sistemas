<?php

use App\Auth\EmailVerificationLinks;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Testing\TestResponse;
use Tests\Feature\Session\ProbeRoutes;
use Tests\Support\Browser;
use Tests\Support\MailWorld;

beforeEach(function () {
    config(['taller.registration.open' => true, 'app.url' => 'https://taller.example']);
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    ProbeRoutes::register();
    $this->user = User::factory()->unverified()->create(['email' => 'ana@x.com']);
    $this->browser = Browser::for($this)->useDatabaseDrivers()->signIn($this->user);
});

function askForVerification(object $test): TestResponse
{
    return $test->browser->post('/api/auth/email/verification-notification');
}

function verifyWith(object $test, string $token): TestResponse
{
    return $test->browser->post('/api/auth/email/verify', ['token' => $token]);
}

function mailedVerificationToken(): string
{
    MailWorld::runWorker();
    preg_match('/#verificar=(\S+)/', (string) MailWorld::sent()[0]->getOriginalMessage()->getTextBody(), $match);

    return $match[1];
}

it('mails a verification link and allows three an hour', function () {
    foreach (range(1, 3) as $ignored) {
        askForVerification($this)->assertStatus(202);
    }

    askForVerification($this)->assertStatus(429)->assertJsonPath('code', 'too_many_requests')->assertHeader('Retry-After');
    expect(DB::table('mail_jobs')->count())->toBe(3);
});

it('sends nothing to an account that is already verified', function () {
    $this->user->markEmailAsVerified();

    askForVerification($this)->assertStatus(202);

    expect(DB::table('mail_jobs')->count())->toBe(0);
});

it('answers 503 without mail', function () {
    config(['taller.mail.required' => true]);

    askForVerification($this)->assertStatus(503)->assertJsonPath('code', 'mail_unavailable');
});

it('verifies the account with the mailed token and opens what needed a verified email', function () {
    askForVerification($this)->assertStatus(202);
    $token = mailedVerificationToken();
    $this->browser->get('/api/probe/study')->assertStatus(403)->assertJsonPath('code', 'email_unverified');

    verifyWith($this, $token)->assertNoContent();

    $this->browser->get('/api/probe/study')->assertOk();
    verifyWith($this, $token)->assertNoContent();
});

it('answers 422 to a token that is not the one of the account', function (Closure $token) {
    verifyWith($this, $token($this->user))
        ->assertStatus(422)
        ->assertJsonPath('code', 'validation_failed')
        ->assertJsonPath('errors.token.0', 'El enlace de verificación no es válido o venció.');

    expect($this->user->fresh()->email_verified_at)->toBeNull();
})->with([
    'of another account' => [function () {
        $other = User::factory()->unverified()->create();
        $url = app(EmailVerificationLinks::class)->issue($other)->url;

        return substr($url, strpos($url, '=') + 1);
    }],
    'altered' => [fn (User $user) => "{$user->id}.9999999999.".str_repeat('0', 64)],
]);

it('rejects a request without a token', function () {
    $this->browser->post('/api/auth/email/verify', [])->assertStatus(422)->assertJsonValidationErrorFor('token');
});

it('has no GET route that verifies', function () {
    $reads = collect(Route::getRoutes()->getRoutes())
        ->filter(fn ($route) => str_starts_with($route->uri(), 'api/auth/email') && in_array('GET', $route->methods(), true));

    expect($reads)->toBeEmpty();
});

it('answers 503 without mail to a verified account too', function () {
    config(['taller.mail.required' => true]);
    $this->user->markEmailAsVerified();

    askForVerification($this)->assertStatus(503);
});

it('words an unusable token as the contract does, also when it is empty or too long', function (array $body) {
    $this->browser->post('/api/auth/email/verify', $body)
        ->assertStatus(422)
        ->assertJsonPath('code', 'validation_failed')
        ->assertJsonPath('errors.token', ['El enlace de verificación no es válido o venció.']);
})->with([
    'no token' => [[]],
    'empty' => [['token' => '']],
    'longer than 200 characters' => [['token' => str_repeat('a', 201)]],
    'not a text' => [['token' => ['a']]],
]);
