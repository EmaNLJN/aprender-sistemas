<?php

use App\Auth\EmailVerifications;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Tests\Support\Parallel;

it('mails three verifications however many requests arrive at once', function () {
    $id = User::factory()->unverified()->create()->id;
    $at = microtime(true) + 3;
    $request = function () use ($id, $at): bool {
        config(['taller.mail.required' => false, 'queue.connections.mail.driver' => 'database', 'cache.default' => 'database', 'logging.default' => 'null']);
        $user = User::findOrFail($id);
        $verifications = app(EmailVerifications::class);
        time_sleep_until($at);

        return $verifications->send($user);
    };

    $accepted = array_filter(Parallel::run(array_fill(0, 8, $request)));

    expect($accepted)->toHaveCount(3)
        ->and(DB::table('mail_jobs')->count())->toBe(3);
});
