<?php

namespace App\Console\Commands;

use App\Auth\AccountSessions;
use App\Auth\Email;
use App\Auth\EmailFingerprint;
use App\Database\WriteTransaction;
use App\Mail\Mailbox;
use App\Mail\MailKind;
use App\Mail\OutgoingMail;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

final class ChangeEmail extends Command
{
    protected $signature = 'taller:change-email {actual} {nuevo}';

    protected $description = 'Cambia el email de una cuenta, cierra sus sesiones y avisa a las dos direcciones';

    public function handle(AccountSessions $sessions, Mailbox $mailbox): int
    {
        $current = Email::canonical($this->argument('actual'));
        $new = Email::canonical($this->argument('nuevo'));

        try {
            [$user, $refusal] = WriteTransaction::run(fn () => $this->change($current, $new, $sessions));
        } catch (UniqueConstraintViolationException) {
            [$user, $refusal] = [null, $this->takenMessage($new)];
        }
        if ($user === null) {
            $this->error($refusal);

            return self::FAILURE;
        }

        Log::info('account.email_changed', ['user_id' => $user->id, 'from_hmac' => EmailFingerprint::of($current), 'to_hmac' => EmailFingerprint::of($new)]);
        $notified = $mailbox->queue(OutgoingMail::notice(MailKind::EmailChanged, $current, $user->confirmedName()));
        $mailbox->queue(OutgoingMail::notice(MailKind::EmailChanged, $new, $user->confirmedName()));
        $outcome = $notified ? 'le avisamos a las dos direcciones' : 'no se mandaron avisos: el taller no tiene correo';
        $this->info("Email cambiado: {$current} → {$new}. Se cerraron sus sesiones y {$outcome}.");

        return self::SUCCESS;
    }

    /** @return array{User, ''}|array{null, string} the changed account, or why nothing changed */
    private function change(string $current, string $new, AccountSessions $sessions): array
    {
        $user = User::where('email', $current)->lockForUpdate()->first();
        $refusal = match (true) {
            $user === null => "No hay una cuenta con el email {$current}.",
            Validator::make(['email' => $new], ['email' => ['required', 'email', 'max:254']])->fails() => "{$new} no es un email válido.",
            $current === $new => 'El email nuevo es igual al actual.',
            User::where('email', $new)->exists() => $this->takenMessage($new),
            DB::table('invitations')->where('email', $new)->exists() => "Hay una invitación para {$new}: revocala antes de cambiar el email.",
            default => null,
        };
        if ($user === null || $refusal !== null) {
            return [null, (string) $refusal];
        }

        DB::table('password_reset_tokens')->where('email', $current)->delete();
        $user->email = $new;
        $sessions->endAll($user);

        return [$user, ''];
    }

    private function takenMessage(string $email): string
    {
        return "Ya hay una cuenta con el email {$email}.";
    }
}
