<?php

namespace App\Auth;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

final class CurrentSession
{
    /** When the session was signed in, for its maximum age (DropInvalidSession). */
    public const AUTHENTICATED_AT_KEY = 'taller.authenticated_at';

    public static function start(User $user, bool $remember = false): void
    {
        Auth::guard('web')->login($user, $remember);
        session()->put(self::AUTHENTICATED_AT_KEY, now()->getTimestamp());
    }

    public static function end(Request $request): void
    {
        Auth::guard('web')->logoutCurrentDevice();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
    }
}
