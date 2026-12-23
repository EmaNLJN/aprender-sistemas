<?php

namespace App\Mail;

use App\Models\User;

final readonly class DeletionNotice
{
    public function __construct(public string $to, public string $name) {}

    /** Only to an address someone confirmed: a never-verified account gets no notice. */
    public static function for(User $user): ?self
    {
        return $user->email_verified_at === null ? null : new self($user->email, $user->name);
    }
}
