<?php

use App\Http\Controllers\Auth\EmailVerificationController;
use Illuminate\Support\Facades\Route;

Route::middleware('registration.open')->group(function () {
    Route::post('/auth/register', fn () => response()->noContent(501))->middleware('throttle:register');
    Route::middleware('account')->prefix('auth/email')->group(function () {
        Route::post('/verification-notification', [EmailVerificationController::class, 'send']);
        Route::post('/verify', [EmailVerificationController::class, 'verify']);
    });
});
