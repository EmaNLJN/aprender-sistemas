<?php

use App\Mail\MailAvailability;
use Tests\TestCase;

uses(TestCase::class);

it('decides mail availability from the required flag and the configured transport', function (bool $required, string $mailer, string $transport, bool $expected) {
    config([
        'taller.mail.required' => $required,
        'mail.default' => $mailer,
        "mail.mailers.{$mailer}.transport" => $transport,
    ]);

    expect(app(MailAvailability::class)->isAvailable())->toBe($expected);
})->with([
    'required log' => [true, 'log', 'log', false],
    'required array' => [true, 'array', 'array', false],
    'required smtp' => [true, 'smtp', 'smtp', true],
    'optional log' => [false, 'log', 'log', true],
    'custom log transport' => [true, 'custom', 'log', false],
]);

it('takes a mailer that is not configured as no mail at all', function () {
    config(['taller.mail.required' => true, 'mail.default' => 'brevo']);

    expect(app(MailAvailability::class)->isAvailable())->toBeFalse();
});

it('counts a composite mailer as real mail only when every member delivers', function (string $transport, array $members, bool $expected) {
    config(['taller.mail.required' => true, 'mail.default' => 'composite', 'mail.mailers.composite' => ['transport' => $transport, 'mailers' => $members]]);

    expect(app(MailAvailability::class)->isAvailable())->toBe($expected);
})->with([
    'failover that falls back to the log' => ['failover', ['smtp', 'log'], false],
    'failover between providers' => ['failover', ['smtp', 'postmark'], true],
    'roundrobin with the log' => ['roundrobin', ['log', 'smtp'], false],
    'failover with no members' => ['failover', [], false],
]);
