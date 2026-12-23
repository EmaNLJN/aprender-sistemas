<?php

use App\Auth\AccountStatus;
use App\Auth\Role;
use App\Jobs\SendPasswordResetLink;
use App\Models\User;
use Illuminate\Support\Facades\Queue;
use Illuminate\Testing\TestResponse;
use Tests\Support\MailWorld;

const SENT_MESSAGE = 'Si hay una cuenta con ese email, te mandamos un enlace para elegir otra contraseña. Revisá tu correo en unos minutos.';

beforeEach(fn () => Queue::fake([SendPasswordResetLink::class]));

function forgot(object $test, mixed $email, string $ip = '10.0.0.1'): TestResponse
{
    return $test->withServerVariables(['REMOTE_ADDR' => $ip])->postJson('/api/auth/forgot-password', ['email' => $email]);
}

it('answers 503 to any address in link-only mode and queues nothing', function (bool $hasAccount) {
    if ($hasAccount) {
        User::factory()->create(['email' => 'ana@x.com']);
    }

    forgot($this, 'ana@x.com')
        ->assertStatus(503)
        ->assertHeader('Retry-After', '3600')
        ->assertExactJson(['message' => 'El taller no puede mandar correos por ahora.', 'code' => 'mail_unavailable']);

    Queue::assertNothingPushed();
})->with([true, false]);

it('gives every address the same answer when there is mail', function () {
    MailWorld::available();
    User::factory()->create(['email' => 'ana@x.com']);
    User::factory()->create(['email' => 'off@x.com', 'status' => AccountStatus::Disabled]);
    User::factory()->create(['email' => 'gone@x.com', 'status' => AccountStatus::Deleting]);
    User::factory()->create(['email' => 'boss@x.com', 'role' => Role::Admin]);
    $emails = ['ana@x.com', 'nobody@x.com', 'off@x.com', 'gone@x.com', 'boss@x.com'];

    foreach ($emails as $index => $email) {
        forgot($this, $email, "10.0.1.{$index}")->assertStatus(202)->assertExactJson(['message' => SENT_MESSAGE]);
    }

    $pushed = Queue::pushed(SendPasswordResetLink::class)->map(fn ($job) => $job->email)->all();
    expect($pushed)->toBe($emails);
});

it('rejects an invalid or empty email and queues nothing', function (mixed $email, string $message) {
    MailWorld::available();

    forgot($this, $email)
        ->assertStatus(422)
        ->assertJsonPath('code', 'validation_failed')
        ->assertJsonPath('errors.email.0', $message);

    Queue::assertNothingPushed();
})->with([
    'empty' => ['', 'Escribí tu email.'],
    'not text' => [['a'], 'El email debe ser texto.'],
    'not an email' => ['ana', 'Este email no es válido.'],
    'too long' => [str_repeat('a', 250).'@x.com', 'Un email no puede tener más de 254 caracteres.'],
]);

it('allows five requests a minute from a network and answers the sixth with 429', function () {
    MailWorld::available();
    foreach (range(1, 5) as $number) {
        forgot($this, "user{$number}@x.com")->assertStatus(202);
    }

    forgot($this, 'user6@x.com')->assertStatus(429)->assertJsonPath('code', 'too_many_requests')->assertHeader('Retry-After');
});

it('allows twenty requests an hour from a network', function () {
    MailWorld::available();
    $this->travelTo(now()->startOfHour());
    foreach (range(1, 4) as $minute) {
        foreach (range(1, 5) as $number) {
            forgot($this, "user{$minute}-{$number}@x.com")->assertStatus(202);
        }
        $this->travel(61)->seconds();
    }

    forgot($this, 'late@x.com')->assertStatus(429);
});

it('queues at most three mails an hour for an address and keeps answering 202', function () {
    MailWorld::available();

    foreach (['Ana@X.com ', 'ana@x.com', 'ANA@x.com', 'ana@x.com'] as $index => $email) {
        forgot($this, $email, "10.0.2.{$index}")->assertStatus(202)->assertExactJson(['message' => SENT_MESSAGE]);
    }

    Queue::assertPushed(SendPasswordResetLink::class, 3);
    Queue::assertPushed(SendPasswordResetLink::class, fn ($job) => $job->email === 'ana@x.com');
});

it('applies the network limit before looking at mail availability', function () {
    foreach (range(1, 5) as $number) {
        forgot($this, "user{$number}@x.com")->assertStatus(503);
    }

    forgot($this, 'user6@x.com')->assertStatus(429);
});
