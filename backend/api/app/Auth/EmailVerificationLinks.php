<?php

namespace App\Auth;

use App\Models\User;
use Carbon\CarbonImmutable;

/** A stateless token `id.expires.signature`, bound to the email the account has when it is issued. */
final class EmailVerificationLinks
{
    public function issue(User $user): IssuedVerificationLink
    {
        $expiresAt = CarbonImmutable::now()->addMinutes(config()->integer('taller.registration.verification_minutes'));
        $expires = $expiresAt->getTimestamp();
        $token = "{$user->id}.{$expires}.".$this->signatureOf($user, $expires);

        return new IssuedVerificationLink(rtrim(config()->string('app.url'), '/').'/#verificar='.$token, $expiresAt);
    }

    public function verify(User $user, string $token): bool
    {
        if (preg_match('/\A(\d+)\.(\d+)\.([0-9a-f]+)\z/', $token, $parts) !== 1) {
            return false;
        }
        [, $id, $expires, $signature] = $parts;

        return $id === (string) $user->id
            && (int) $expires > now()->getTimestamp()
            && hash_equals($this->signatureOf($user, (int) $expires), $signature);
    }

    private function signatureOf(User $user, int $expires): string
    {
        $emailHash = hash('sha256', Email::canonical($user->email));

        return hash_hmac('sha256', "{$user->id}.{$expires}.{$emailHash}", config()->string('app.key'));
    }
}
