<?php

namespace App\Auth;

use App\Database\WriteTransaction;
use App\Models\Invitation;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

final class Invitations
{
    public function __construct(private AccountPasswords $passwords) {}

    public function issue(string $email, Role $role, ?int $invitedBy): IssuedInvitation
    {
        $canonical = Email::canonical($email);
        if (User::where('email', $canonical)->exists()) {
            throw new EmailTaken;
        }

        $token = InvitationToken::generate();
        $invitation = Invitation::where('email', $canonical)->first();
        $renewed = $invitation !== null;
        $invitation ??= (new Invitation)->forceFill(['email' => $canonical]);
        $invitation->forceFill([
            'role' => $role,
            'delivery' => 'link',
            'token_hash' => InvitationToken::hash($token),
            'invited_by' => $invitedBy,
            'expires_at' => $this->expiryOf($role),
            'sent_at' => null,
            'send_failed_at' => null,
        ])->save();

        return new IssuedInvitation($invitation, $token, $renewed);
    }

    public function lookup(string $token): Invitation
    {
        $invitation = $this->find($token);

        return $this->assertCurrent($invitation);
    }

    public function accept(string $token, string $name, PlainPassword $password, string $privacyVersion): User
    {
        $hash = $this->passwords->hash($password);

        try {
            [$user, $invitedBy, $replacedId] = WriteTransaction::run(function () use ($token, $name, $hash, $privacyVersion) {
                $invitation = $this->assertCurrent($this->find($token, lock: true));
                $replacedId = $this->replaceUnverifiedHolderOf($invitation);
                $user = $this->createAccount($invitation, $name, $hash, $privacyVersion);
                $invitation->delete();

                return [$user, $invitation->invited_by, $replacedId];
            });
        } catch (UniqueConstraintViolationException) {
            throw new EmailTaken;
        }

        if ($replacedId !== null) {
            Log::info('invitation.replaced_unverified', ['replaced_id' => $replacedId, 'user_id' => $user->id]);
        }
        Log::info('invitation.accepted', ['invited_by' => $invitedBy, 'user_id' => $user->id]);

        return $user;
    }

    private function find(string $token, bool $lock = false): Invitation
    {
        if (! InvitationToken::isWellFormed($token)) {
            throw new InvitationNotFound;
        }

        $query = Invitation::where('token_hash', InvitationToken::hash($token));

        return ($lock ? $query->lockForUpdate() : $query)->first() ?? throw new InvitationNotFound;
    }

    private function assertCurrent(Invitation $invitation): Invitation
    {
        if ($invitation->expires_at->isBefore(Date::now())) {
            throw new InvitationExpired;
        }

        return $invitation;
    }

    /**
     * Whoever opens an invitation mail owns the address, so an account registered with it and never verified gives way.
     *
     * @return int|null the id of the replaced account
     *
     * @throws EmailTaken when the invitation was a link or the account is verified
     */
    private function replaceUnverifiedHolderOf(Invitation $invitation): ?int
    {
        $holder = User::where('email', $invitation->email)->lockForUpdate()->first();
        if ($holder === null) {
            return null;
        }
        if ($invitation->delivery !== Delivery::Email->value || $holder->email_verified_at !== null) {
            throw new EmailTaken;
        }

        DB::table('account_deletions')->insertOrIgnore([
            'user_id' => $holder->id,
            'user_created_at' => $holder->created_at?->format('Y-m-d H:i:s.v'),
            'deleted_at' => Date::now()->format('Y-m-d H:i:s.v'),
        ]);
        DB::table('password_reset_tokens')->where('email', $holder->email)->delete();
        DB::delete('delete from `users` where `id` = ?', [$holder->id]);

        return $holder->id;
    }

    private function createAccount(Invitation $invitation, string $name, string $hash, string $privacyVersion): User
    {
        $user = new User;
        $user->forceFill([
            'name' => $name,
            'email' => $invitation->email,
            'password' => $hash,
            'role' => $invitation->role,
            'status' => AccountStatus::Active,
            'email_verified_at' => Date::now(),
            'privacy_version' => $privacyVersion,
            'privacy_accepted_at' => Date::now(),
        ])->save();

        return $user;
    }

    private function expiryOf(Role $role): CarbonInterface
    {
        if ($role === Role::Admin) {
            return Date::now()->addHours(config()->integer('taller.invitations.admin_hours'));
        }

        return Date::now()->addDays(config()->integer('taller.invitations.student_days'));
    }
}
