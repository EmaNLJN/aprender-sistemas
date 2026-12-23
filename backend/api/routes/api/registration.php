<?php

use Illuminate\Support\Facades\Route;

Route::middleware('registration.open')->group(function () {
    Route::post('/auth/register', fn () => response()->noContent(501))->middleware('throttle:register');
    Route::middleware('account')->prefix('auth/email')->group(function () {
        Route::post('/verification-notification', fn () => response()->noContent(501));
        Route::post('/verify', fn () => response()->noContent(501));
    });
});
