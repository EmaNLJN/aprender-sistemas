<?php

namespace App\Http\Middleware;

use App\Http\ApiCode;
use App\Http\ApiError;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

final class EnsureRegistrationOpen
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! config()->boolean('taller.registration.open')) {
            return ApiError::of(ApiCode::NotFound);
        }

        return $next($request);
    }
}
