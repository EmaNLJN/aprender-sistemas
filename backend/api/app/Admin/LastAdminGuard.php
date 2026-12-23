<?php

namespace App\Admin;

use App\Models\User;
use Illuminate\Database\Eloquent\ModelNotFoundException;

final class LastAdminGuard
{
    /**
     * An admin who never verified their email cannot enter the admin routes, so it does not count as one.
     * The active admins are locked before the target so that two concurrent changes queue on the same first row.
     * Runs inside a WriteTransaction.
     *
     * @throws ModelNotFoundException
     */
    public function lock(int $targetId): LockedTarget
    {
        $activeAdmins = User::query()
            ->where('role', 'admin')
            ->where('status', 'active')
            ->whereNotNull('email_verified_at')
            ->lockForUpdate()
            ->get(['id']);
        $target = User::query()->lockForUpdate()->findOrFail($targetId);

        return new LockedTarget($target, $activeAdmins->reject(fn (User $admin) => $admin->is($target))->count());
    }
}
