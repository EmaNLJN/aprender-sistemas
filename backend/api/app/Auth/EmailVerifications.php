<?php

namespace App\Auth;

use App\Mail\Mailbox;
use App\Mail\OutgoingMail;
use App\Models\User;
use Illuminate\Support\Facades\RateLimiter;

final class EmailVerifications
{
    public function __construct(private EmailVerificationLinks $links, private Mailbox $mailbox) {}

    /** False when the account already used its mails of the last hour. */
    public function send(User $user): bool
    {
        return (bool) RateLimiter::attempt(
            $this->keyOf($user),
            config()->integer('taller.registration.verification_per_hour'),
            function () use ($user) {
                $link = $this->links->issue($user);
                $this->mailbox->queue(OutgoingMail::emailVerification($user->email, $user->name, $link->url, $link->expiresAt));
            },
            3600,
        );
    }

    public function availableIn(User $user): int
    {
        return RateLimiter::availableIn($this->keyOf($user));
    }

    private function keyOf(User $user): string
    {
        return 'verification-mail:'.$user->id;
    }
}
