<?php

use App\Auth\Invitations;
use App\Auth\Role;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;
use Tests\Support\Browser;

// Anyone can register with somebody else's address: deleting that account must not cancel the owner's invitation.
beforeEach(function () {
    Queue::fake();
    app(Invitations::class)->issue('ana@x.com', Role::Student, null);
});

function deleteOwnAccount(object $test, User $account): void
{
    Browser::for($test)->useDatabaseDrivers()->signIn($account)->confirmPassword()->send('DELETE', '/api/me')->assertStatus(202);
}

function pruneUnverified(object $test, User $account): void
{
    $account->forceFill(['created_at' => now()->subDays(8)])->save();
    Artisan::call('taller:prune-unverified');
}

function deleteAsAdmin(object $test, User $account): void
{
    $admin = User::factory()->admin()->create();
    Browser::for($test)->useDatabaseDrivers()->signIn($admin)->confirmPassword()->send('DELETE', "/api/admin/users/{$account->id}")->assertStatus(202);
}

$paths = [
    'its own holder' => ['deleteOwnAccount'],
    'the prune of unverified accounts' => ['pruneUnverified'],
    'an admin' => ['deleteAsAdmin'],
];

it('keeps the invitation when an unverified account is deleted by', function (string $delete) {
    $account = User::factory()->unverified()->create(['email' => 'ana@x.com']);

    $delete($this, $account);

    expect($account->fresh()->status->value)->toBe('deleting')
        ->and(DB::table('invitations')->where('email', 'ana@x.com')->count())->toBe(1);
})->with($paths);

it('still drops the invitation when a verified account is deleted by', function (string $delete) {
    $account = User::factory()->create(['email' => 'ana@x.com']);

    $delete($this, $account);

    expect(DB::table('invitations')->where('email', 'ana@x.com')->count())->toBe(0);
})->with(array_diff_key($paths, ['the prune of unverified accounts' => null]));
