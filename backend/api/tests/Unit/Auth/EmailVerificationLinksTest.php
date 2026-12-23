<?php

use App\Auth\EmailVerificationLinks;
use App\Models\User;
use Tests\TestCase;

uses(TestCase::class);

beforeEach(function () {
    config(['app.key' => 'base64:'.base64_encode(str_repeat('k', 32)), 'app.url' => 'https://taller.example']);
    $this->user = (new User)->forceFill(['id' => 12, 'email' => 'ana@x.com']);
    $this->links = new EmailVerificationLinks;
    $this->url = $this->links->issue($this->user)->url;
    $this->token = substr($this->url, strpos($this->url, '=') + 1);
});

it('issues a link with the account, the expiry and the signature, and accepts its token', function () {
    expect($this->url)->toMatch('~\Ahttps://taller\.example/#verificar=12\.\d{10}\.[0-9a-f]{64}\z~')
        ->and($this->links->verify($this->user, $this->token))->toBeTrue();
});

it('rejects a token that was altered', function (Closure $alter) {
    [$id, $expires, $signature] = explode('.', $this->token);

    expect($this->links->verify($this->user, $alter($id, $expires, $signature)))->toBeFalse();
})->with([
    'another account' => [fn ($id, $expires, $signature) => "13.{$expires}.{$signature}"],
    'another signature' => [fn ($id, $expires, $signature) => "{$id}.{$expires}.".strrev($signature)],
    'another expiry' => [fn ($id, $expires, $signature) => "{$id}.".($expires + 60).".{$signature}"],
    'empty' => [fn () => ''],
    'one part' => [fn () => '12'],
    'not numbers' => [fn () => '12.x.y'],
    'four parts' => [fn ($id, $expires, $signature) => "{$id}.{$expires}.{$signature}.x"],
]);

it('rejects the token once it expired', function () {
    $this->travel(61)->minutes();

    expect($this->links->verify($this->user, $this->token))->toBeFalse();
});

it('rejects the token once the account has another email', function () {
    $this->user->email = 'other@x.com';

    expect($this->links->verify($this->user, $this->token))->toBeFalse();
});
