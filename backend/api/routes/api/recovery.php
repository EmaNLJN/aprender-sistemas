<?php

use App\Http\Controllers\Auth\ForgotPasswordController;
use Illuminate\Support\Facades\Route;

Route::post('/auth/forgot-password', ForgotPasswordController::class)->middleware(['throttle:forgot-password', 'mail.available']);
