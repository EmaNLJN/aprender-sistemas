<?php

namespace App\Http\Controllers\Auth;

use App\Auth\Email;
use App\Http\Requests\ForgotPasswordRequest;
use App\Jobs\SendPasswordResetLink;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\RateLimiter;

final class ForgotPasswordController
{
    public function __invoke(ForgotPasswordRequest $request): JsonResponse
    {
        $email = Email::canonical($request->string('email')->toString());
        RateLimiter::attempt(
            'forgot-password:email:'.hash('sha256', $email),
            config()->integer('taller.forgot_password.per_hour_email'),
            function () use ($email) {
                SendPasswordResetLink::dispatch($email);
            },
            3600,
        );

        return response()->json(['message' => __('recovery.sent')], 202);
    }
}
