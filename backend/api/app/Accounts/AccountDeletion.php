<?php

namespace App\Accounts;

use App\Admin\AccountChanges;
use App\Admin\LastAdmin;
use App\Jobs\PurgeUserData;
use App\Mail\DeletionNotice;
use App\Models\User;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\Log;

final class AccountDeletion
{
    public function __construct(private AccountChanges $changes) {}

    /**
     * @throws LastAdmin
     * @throws ModelNotFoundException
     */
    public function request(int $targetId): User
    {
        $target = $this->changes->beginDeletion($targetId);
        $this->purge($target);

        return $target;
    }

    /**
     * False when the account verified its email in the meantime.
     *
     * @throws LastAdmin
     * @throws ModelNotFoundException
     */
    public function requestIfStillUnverified(int $targetId): bool
    {
        $target = $this->changes->beginDeletionOfUnverified($targetId);
        if ($target === null) {
            return false;
        }
        $this->purge($target);

        return true;
    }

    private function purge(User $target): void
    {
        Log::info('account.deletion_requested', ['target_id' => $target->id]);
        PurgeUserData::dispatch($target->id, DeletionNotice::for($target));
    }
}
