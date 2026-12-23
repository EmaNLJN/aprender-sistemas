<?php

namespace App\Auth;

use App\Database\WriteTransaction;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Date;

final class Registrations
{
    public function __construct(private AccountPasswords $passwords) {}

    /** @throws EmailTaken when the email already has an account, also on a unique-key race */
    public function register(string $name, string $canonicalEmail, PlainPassword $password, string $privacyVersion): User
    {
        $hash = $this->passwords->hash($password);

        try {
            return WriteTransaction::run(function () use ($name, $canonicalEmail, $hash, $privacyVersion) {
                if (User::where('email', $canonicalEmail)->exists()) {
                    throw new EmailTaken;
                }
                $user = new User;
                $user->forceFill([
                    'name' => $name,
                    'email' => $canonicalEmail,
                    'password' => $hash,
                    'role' => Role::Student,
                    'status' => AccountStatus::Active,
                    'email_verified_at' => null,
                    'privacy_version' => $privacyVersion,
                    'privacy_accepted_at' => Date::now(),
                ])->save();

                return $user;
            });
        } catch (UniqueConstraintViolationException) {
            throw new EmailTaken;
        }
    }
}
