<?php

namespace App\Http\Controllers\Auth;

use App\Auth\EmailVerificationLinks;
use App\Auth\EmailVerifications;
use App\Http\ApiCode;
use App\Http\ApiError;
use App\Http\CurrentAccount;
use App\Http\MailUnavailable;
use App\Http\Requests\VerifyEmailRequest;
use App\Mail\MailAvailability;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

final class EmailVerificationController
{
    public function __construct(
        private EmailVerificationLinks $links,
        private EmailVerifications $verifications,
        private MailAvailability $mail,
    ) {}

    public function send(Request $request): JsonResponse|Response
    {
        $user = CurrentAccount::of($request);
        if ($user->hasVerifiedEmail()) {
            return response()->noContent(202);
        }
        if (! $this->mail->isAvailable()) {
            throw new MailUnavailable;
        }
        if (! $this->verifications->send($user)) {
            return ApiError::of(ApiCode::TooManyRequests, headers: ['Retry-After' => (string) $this->verifications->availableIn($user)]);
        }

        return response()->noContent(202);
    }

    public function verify(VerifyEmailRequest $request): JsonResponse|Response
    {
        $user = CurrentAccount::of($request);
        if (! $this->links->verify($user, $request->string('token')->toString())) {
            return ApiError::of(ApiCode::ValidationFailed, ['errors' => ['token' => [__('registration.verification.invalid')]]]);
        }
        if (! $user->hasVerifiedEmail()) {
            $user->markEmailAsVerified();
        }

        return response()->noContent();
    }
}
