<?php

use App\Auth\Email;
use App\Auth\EmailIdentity;
use App\Models\User;

it('gives two emails one key exactly when users.email finds the same account with both', function (string $stored, string $typed, bool $same) {
    User::factory()->create(['email' => $stored]);

    expect(User::where('email', Email::canonical($typed))->exists())->toBe($same)
        ->and(EmailIdentity::keyOf($typed) === EmailIdentity::keyOf($stored))->toBe($same);
})->with([
    'case and spaces' => ['ana@x.com', ' ANA@X.com ', true],
    'composed and decomposed accent' => ["pap\u{00E1}@x.com", "papa\u{0301}@x.com", true],
    'compatibility letter' => ['ana@x.com', "\u{FF41}na@x.com", true],
    'equal only for the collation, not for NFKC' => ['ana1@x.com', "ana\u{0661}@x.com", true],
    'accent' => ["pap\u{00E1}@x.com", 'papa@x.com', false],
    'other domain' => ['ana@x.com', 'ana@y.com', false],
    'difference in the last of 255 characters' => [str_repeat('a', 249).'@x.com', str_repeat('a', 249).'@x.con', false],
]);

it('does not show the email in the key', function () {
    expect(EmailIdentity::keyOf('ana@x.com'))->toMatch('/^[0-9a-f]{64}$/');
});
