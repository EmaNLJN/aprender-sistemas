<?php

namespace App\Http\Middleware;

use App\Http\MailUnavailable;
use App\Mail\MailAvailability;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

final class EnsureMailAvailable
{
    public function __construct(private MailAvailability $mail) {}

    public function handle(Request $request, Closure $next): Response
    {
        if (! $this->mail->isAvailable()) {
            throw new MailUnavailable;
        }

        return $next($request);
    }
}
