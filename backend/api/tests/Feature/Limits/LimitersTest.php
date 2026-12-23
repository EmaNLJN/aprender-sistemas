<?php

use App\Auth\Limiters;
use App\Models\User;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Tests\Feature\Limits\DatabaseDrivers;

beforeEach(function () {
    DatabaseDrivers::useWithFixedClock();
    Limiters::register();
    Route::prefix('api')->group(function () {
        Route::post('/probe/invitation', fn () => 'ok')->middleware('throttle:invitations');
        Route::post('/probe/reset', fn () => 'ok')->middleware('throttle:reset-password');
        Route::post('/probe/export', fn () => 'ok')->middleware('throttle:export');
        Route::post('/probe/admin', fn () => 'ok')->middleware('throttle:admin');
    });
    $this->from = fn (string $ip) => $this->withServerVariables(['REMOTE_ADDR' => $ip]);
});

afterEach(fn () => Carbon\Carbon::setTestNow());

it('allows ten invitation requests a minute per network and answers the eleventh with 429', function () {
    foreach (range(1, 10) as $ignored) {
        ($this->from)('10.0.0.1')->postJson('/api/probe/invitation')->assertOk();
    }

    ($this->from)('10.0.0.1')->postJson('/api/probe/invitation')
        ->assertStatus(429)
        ->assertHeader('Retry-After')
        ->assertJsonPath('code', 'too_many_requests');
});

it('does not count two networks together for invitations', function () {
    foreach (range(1, 10) as $ignored) {
        ($this->from)('10.0.0.1')->postJson('/api/probe/invitation')->assertOk();
    }

    ($this->from)('10.0.0.2')->postJson('/api/probe/invitation')->assertOk();
});

it('allows ten reset requests a minute per network', function () {
    foreach (range(1, 10) as $number) {
        ($this->from)('10.0.0.1')->postJson('/api/probe/reset', ['email' => "user{$number}@x.com"])->assertOk();
    }

    ($this->from)('10.0.0.1')->postJson('/api/probe/reset', ['email' => 'user11@x.com'])
        ->assertStatus(429)
        ->assertHeader('Retry-After');
});

it('allows five reset requests a minute per email across networks, canonicalizing the email', function () {
    $spellings = ['ana@x.com', 'ANA@x.com', ' Ana@X.com ', 'ana@x.com', 'ANA@X.COM'];
    foreach ($spellings as $number => $email) {
        ($this->from)("10.0.1.{$number}")->postJson('/api/probe/reset', ['email' => $email])->assertOk();
    }

    ($this->from)('10.0.2.1')->postJson('/api/probe/reset', ['email' => 'Ana@x.com'])
        ->assertStatus(429)
        ->assertHeader('Retry-After');
    ($this->from)('10.0.2.1')->postJson('/api/probe/reset', ['email' => 'bea@x.com'])->assertOk();
});

it('lets the limits go after a minute', function () {
    foreach (range(1, 11) as $ignored) {
        ($this->from)('10.0.0.1')->postJson('/api/probe/invitation');
    }

    $this->travel(61)->seconds();

    ($this->from)('10.0.0.1')->postJson('/api/probe/invitation')->assertOk();
});

it('registers the admin and export limiters', function () {
    expect(RateLimiter::limiter('admin'))->not->toBeNull()
        ->and(RateLimiter::limiter('export'))->not->toBeNull();
});

it('allows three exports a day per account and answers the fourth with 429', function () {
    $account = User::factory()->create();
    foreach (range(1, 3) as $ignored) {
        $this->actingAs($account)->postJson('/api/probe/export')->assertOk();
    }

    $this->actingAs($account)->postJson('/api/probe/export')
        ->assertStatus(429)
        ->assertHeader('Retry-After')
        ->assertJsonPath('code', 'too_many_requests');
});

it('counts the export limit per account, not per network', function () {
    $ana = User::factory()->create();
    $beto = User::factory()->create();
    foreach (range(1, 3) as $ignored) {
        ($this->from)('10.0.0.1')->actingAs($ana)->postJson('/api/probe/export')->assertOk();
    }

    ($this->from)('10.0.0.1')->actingAs($beto)->postJson('/api/probe/export')->assertOk();
});

it('lets the export limit go after a day', function () {
    $account = User::factory()->create();
    foreach (range(1, 4) as $ignored) {
        $this->actingAs($account)->postJson('/api/probe/export');
    }

    $this->travel(25)->hours();

    $this->actingAs($account)->postJson('/api/probe/export')->assertOk();
});

it('keys the limit by network when there is no account', function () {
    foreach (range(1, 3) as $ignored) {
        ($this->from)('10.0.0.1')->postJson('/api/probe/export')->assertOk();
    }

    ($this->from)('10.0.0.1')->postJson('/api/probe/export')->assertStatus(429);
    ($this->from)('10.0.0.2')->postJson('/api/probe/export')->assertOk();
});

it('allows 120 admin requests a minute per account', function () {
    $account = User::factory()->admin()->create();
    foreach (range(1, 120) as $ignored) {
        $this->actingAs($account)->postJson('/api/probe/admin')->assertOk();
    }

    $this->actingAs($account)->postJson('/api/probe/admin')->assertStatus(429);
});

it('limits forgotten passwords per minute and per hour', function () {
    $request = Illuminate\Http\Request::create('/api/auth/forgot-password', 'POST');

    $limits = RateLimiter::limiter('forgot-password')($request);

    expect(collect($limits)->map(fn ($limit) => [$limit->maxAttempts, $limit->decaySeconds])->all())->toBe([[5, 60], [20, 3600]]);
});

it('limits registrations per wide network and in total, by the hour', function () {
    $request = Illuminate\Http\Request::create('/api/auth/register', 'POST');

    $limits = RateLimiter::limiter('register')($request);

    expect(collect($limits)->map(fn ($limit) => [$limit->maxAttempts, $limit->decaySeconds])->all())->toBe([[5, 3600], [100, 3600]]);
});
