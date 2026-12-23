<?php

use App\Admin\AdminInvitations;
use App\Auth\Delivery;
use App\Auth\Invitations;
use App\Auth\PasswordResetLinks;
use App\Auth\Role;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\Support\Browser;

// Browser drops the cookies that expire before the real clock, so these tests live in the future.
beforeEach(function () {
    useSampleBlockedPasswords();
    Carbon::setTestNow('2030-01-01 12:00:00');
    $this->squatter = User::factory()->unverified()->create(['email' => 'ana@x.com']);
    $this->oldSession = Browser::for($this)->useDatabaseDrivers()->signIn($this->squatter);
    preg_match('/#restablecer=([^&]+)/', app(PasswordResetLinks::class)->issue($this->squatter)->url, $match);
    $this->oldResetToken = $match[1];
});

afterEach(fn () => Carbon::setTestNow());

function acceptFor(object $test, Delivery $delivery): Illuminate\Testing\TestResponse
{
    $admin = User::factory()->admin()->create();
    // The invitation exists for an address with an account only when the account appeared after it was issued.
    DB::table('users')->where('id', $test->squatter->id)->update(['email' => 'hold@x.com']);
    $token = app(AdminInvitations::class)->invite('ana@x.com', Role::Student, $admin->id, $delivery)->issued->token;
    DB::table('users')->where('id', $test->squatter->id)->update(['email' => 'ana@x.com']);

    return Browser::for($test)->useDatabaseDrivers()->post('/api/auth/invitations/accept', [
        'token' => $token,
        'name' => 'Ana Pérez',
        'password' => 'x7Kp2mQ9vL4tZ8w',
        'password_confirmation' => 'x7Kp2mQ9vL4tZ8w',
        'privacyVersion' => config()->string('taller.privacy_version'),
    ]);
}

it('replaces an unverified account when the invitation arrived by mail', function () {
    $response = acceptFor($this, Delivery::Email)->assertCreated();

    $new = User::where('email', 'ana@x.com')->firstOrFail();
    expect($new->id)->not->toBe($this->squatter->id)
        ->and($new->email_verified_at)->not->toBeNull()
        ->and($response->json('data.id'))->toBe($new->id)
        ->and(DB::table('users')->where('id', $this->squatter->id)->exists())->toBeFalse()
        ->and(DB::table('account_deletions')->where('user_id', $this->squatter->id)->exists())->toBeTrue();
    $this->oldSession->get('/api/auth/confirmed-password-status')->assertStatus(401);
});

it('a reset token issued to the replaced account does not reset the new one', function () {
    acceptFor($this, Delivery::Email)->assertCreated();

    Browser::for($this)->useDatabaseDrivers()->post('/api/auth/reset-password', [
        'token' => $this->oldResetToken,
        'email' => 'ana@x.com',
        'password' => 'q9Zt4wB7nM2xK5r',
        'password_confirmation' => 'q9Zt4wB7nM2xK5r',
    ])->assertStatus(422)->assertJsonValidationErrorFor('token');
});

it('keeps the account when the invitation was a link', function () {
    acceptFor($this, Delivery::Link)->assertStatus(409)->assertJsonPath('code', 'email_taken');

    expect(User::where('email', 'ana@x.com')->value('id'))->toBe($this->squatter->id);
});

it('keeps a verified account even against an invitation by mail', function () {
    $this->squatter->markEmailAsVerified();

    acceptFor($this, Delivery::Email)->assertStatus(409)->assertJsonPath('code', 'email_taken');

    expect(User::where('email', 'ana@x.com')->value('id'))->toBe($this->squatter->id);
});
