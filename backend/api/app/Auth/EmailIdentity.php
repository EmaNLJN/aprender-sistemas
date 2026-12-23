<?php

namespace App\Auth;

use Illuminate\Support\Facades\DB;
use LogicException;

/**
 * An email as `users.email` compares it. The collation equates spellings that no PHP normalization does, so only the
 * database can tell, and it answers the same way for an email without an account: a key that depended on the account
 * would reveal which emails have one.
 */
final class EmailIdentity
{
    public static function keyOf(string $email): string
    {
        $weights = DB::scalar('select weight_string(? collate utf8mb4_0900_as_ci)', [Email::canonical($email)]);

        if (! is_string($weights)) {
            throw new LogicException('MySQL did not weigh the email.');
        }

        return hash('sha256', $weights);
    }
}
