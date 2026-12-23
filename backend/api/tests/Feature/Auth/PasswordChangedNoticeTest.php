<?php

use App\Auth\PasswordResetLinks;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Tests\Support\Browser;
use Tests\Support\MailWorld;

beforeEach(function () {
    MailWorld::available();
    MailWorld::onDatabaseQueue();
    $this->browser = Browser::for($this)->useDatabaseDrivers();
    $this->user = User::factory()->withPassword('the-old-password-123')->create(['email' => 'ana@x.com', 'name' => 'Ana Pérez']);
});

function resetPasswordOf(object $test, ?string $token = null): Illuminate\Testing\TestResponse
{
    $url = app(PasswordResetLinks::class)->issue($test->user)->url;
    preg_match('/#restablecer=([^&]+)/', $url, $match);

    return $test->browser->post('/api/auth/reset-password', [
        'token' => $token ?? $match[1],
        'email' => 'ana@x.com',
        'password' => 'x7Kp2mQ9vL4tZ8w',
        'password_confirmation' => 'x7Kp2mQ9vL4tZ8w',
    ]);
}

function changePasswordOf(object $test, string $current): Illuminate\Testing\TestResponse
{
    $test->browser->signIn($test->user);

    return $test->browser->send('PUT', '/api/me/password', [
        'current_password' => $current,
        'password' => 'x7Kp2mQ9vL4tZ8w',
        'password_confirmation' => 'x7Kp2mQ9vL4tZ8w',
    ]);
}

function expectOneNoticeToTheHolder(): void
{
    expect(DB::table('mail_jobs')->count())->toBe(1);
    MailWorld::runWorker();
    $message = MailWorld::sent()[0]->getOriginalMessage();
    expect($message->getSubject())->toBe('Cambió la contraseña de tu cuenta del taller')
        ->and($message->getTo()[0]->getAddress())->toBe('ana@x.com');
}

it('tells the holder when the password is reset', function () {
    resetPasswordOf($this)->assertOk();

    expectOneNoticeToTheHolder();
});

it('tells the holder when the password is changed', function () {
    changePasswordOf($this, 'the-old-password-123')->assertSuccessful();

    expectOneNoticeToTheHolder();
});

it('sends nothing when the reset token or the current password is wrong', function () {
    resetPasswordOf($this, str_repeat('0', 64))->assertStatus(422);
    changePasswordOf($this, 'not-the-password-9')->assertStatus(422);

    expect(DB::table('mail_jobs')->count())->toBe(0);
});

it('sends nothing when the write that follows rolls back', function () {
    User::saving(fn () => throw new RuntimeException('save failed'));

    resetPasswordOf($this)->assertStatus(500);

    expect(DB::table('mail_jobs')->count())->toBe(0);
});

it('answers as before and queues nothing without mail', function () {
    config(['taller.mail.required' => true]);

    resetPasswordOf($this)->assertOk();
    changePasswordOf($this, 'x7Kp2mQ9vL4tZ8w')->assertSuccessful();

    expect(DB::table('mail_jobs')->count())->toBe(0);
});
