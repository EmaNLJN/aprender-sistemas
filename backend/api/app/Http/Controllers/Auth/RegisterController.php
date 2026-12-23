<?php

namespace App\Http\Controllers\Auth;

use App\Auth\AllowedDomains;
use App\Auth\EmailTaken;
use App\Auth\EmailVerifications;
use App\Auth\PlainPassword;
use App\Auth\PublishedUser;
use App\Auth\Registrations;
use App\Http\ApiCode;
use App\Http\ApiError;
use App\Http\MailUnavailable;
use App\Http\PasswordRejection;
use App\Http\Requests\RegisterRequest;
use App\Mail\MailAvailability;
use App\Mail\Mailbox;
use App\Mail\MailKind;
use App\Mail\OutgoingMail;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;

final class RegisterController
{
    public function __construct(
        private Registrations $registrations,
        private AllowedDomains $domains,
        private PasswordRejection $rejection,
        private EmailVerifications $verifications,
        private Mailbox $mailbox,
        private MailAvailability $mail,
    ) {}

    public function __invoke(RegisterRequest $request): JsonResponse
    {
        if (! $this->mail->isAvailable()) {
            throw new MailUnavailable;
        }
        $email = $request->string('email')->toString();
        $name = $request->string('name')->toString();
        if (! $this->domains->permits($email)) {
            return $this->invalidEmail(__('registration.domain'));
        }
        $password = PlainPassword::of($request->string('password')->toString());
        $this->rejection->assertAcceptable($password, $name, $email);

        try {
            $user = $this->registrations->register($name, $email, $password, $request->string('privacyVersion')->toString());
        } catch (EmailTaken) {
            $this->tellHolder($email);

            return $this->invalidEmail(__('registration.email_taken'));
        }

        $this->signIn($user);
        $this->verifications->send($user);

        return response()->json(['data' => PublishedUser::from($user)->toPublished()], 201);
    }

    private function tellHolder(string $email): void
    {
        $holder = User::where('email', $email)->first();
        if ($holder !== null) {
            $this->mailbox->queue(OutgoingMail::notice(MailKind::RegistrationAttempt, $holder->email, $holder->name));
        }
    }

    private function signIn(User $user): void
    {
        Auth::guard('web')->login($user);
        session()->put('taller.authenticated_at', now()->getTimestamp());
    }

    private function invalidEmail(string $message): JsonResponse
    {
        return ApiError::of(ApiCode::ValidationFailed, ['errors' => ['email' => [$message]]]);
    }
}
