<?php

use App\Models\User;
use Illuminate\Support\Facades\Route;
use Tests\Support\Browser;
use Tests\Support\MailWorld;

const REGISTRATION_ROUTES = ['api/auth/register', 'api/auth/email/verification-notification', 'api/auth/email/verify'];

beforeEach(fn () => $this->browser = Browser::for($this)->useDatabaseDrivers());

it('answers 404 in JSON to the three routes while registration is closed, with and without a session', function (string $uri, bool $signedIn) {
    if ($signedIn) {
        $this->browser->signIn(User::factory()->unverified()->create());
    }

    $this->browser->post('/'.$uri)->assertStatus(404)->assertJsonPath('code', 'not_found');
})->with(REGISTRATION_ROUTES)->with([false, true]);

it('does not announce registration while it is closed', function () {
    MailWorld::available();

    $this->getJson('/api/session')->assertJsonPath('features.registration', false);
});

it('serves the verification routes to a session once registration is open', function (string $uri) {
    config(['taller.registration.open' => true]);
    $this->browser->signIn(User::factory()->unverified()->create());

    expect($this->browser->post('/'.$uri)->getStatusCode())->not->toBe(404);
})->with(['api/auth/email/verification-notification', 'api/auth/email/verify']);

it('registers the three routes whether registration is open or not', function () {
    $uris = collect(Route::getRoutes()->getRoutes())->map(fn ($route) => $route->uri());

    expect(array_diff(REGISTRATION_ROUTES, $uris->all()))->toBe([]);
});

it('allows five registrations an hour from a network, before validating the body', function () {
    config(['taller.registration.open' => true]);
    MailWorld::available();
    foreach (range(1, 5) as $ignored) {
        expect($this->browser->fromIp('10.0.4.1')->post('/api/auth/register')->getStatusCode())->not->toBe(429);
    }

    $this->browser->fromIp('10.0.4.1')->post('/api/auth/register')->assertStatus(429)->assertHeader('Retry-After');
    expect($this->browser->fromIp('10.0.4.2')->post('/api/auth/register')->getStatusCode())->not->toBe(429);
});

it('caps the registrations of an hour across all networks', function () {
    config(['taller.registration.open' => true, 'taller.registration.per_hour_global' => 3]);
    MailWorld::available();
    foreach (range(1, 3) as $network) {
        $this->browser->fromIp("10.0.5.{$network}")->post('/api/auth/register');
    }

    $this->browser->fromIp('10.0.5.4')->post('/api/auth/register')->assertStatus(429);
});
