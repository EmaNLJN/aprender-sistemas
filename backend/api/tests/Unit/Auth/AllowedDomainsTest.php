<?php

use App\Auth\AllowedDomains;
use Tests\TestCase;

uses(TestCase::class);

it('allows any domain when the list is empty', function () {
    config(['taller.registration.allowed_domains' => []]);

    expect((new AllowedDomains)->permits('ana@otra.org'))->toBeTrue();
});

it('allows only the listed domains, compared exactly', function (string $email, bool $permitted) {
    config(['taller.registration.allowed_domains' => ['escuela.edu.ar']]);

    expect((new AllowedDomains)->permits($email))->toBe($permitted);
})->with([
    ['ana@escuela.edu.ar', true],
    ['ana@alumnos.escuela.edu.ar', false],
    ['ana@otra.org', false],
]);
