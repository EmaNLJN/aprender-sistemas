<?php

namespace App\Console\Commands;

use App\Accounts\AccountDeletion;
use App\Admin\LastAdmin;
use App\Auth\AccountStatus;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\Log;

final class PruneUnverified extends Command
{
    protected $signature = 'taller:prune-unverified';

    protected $description = 'Pide la supresión de las cuentas que nadie verificó a tiempo';

    public function handle(AccountDeletion $deletion): int
    {
        $cutoff = now()->subDays(config()->integer('taller.registration.unverified_days'));
        $stale = User::query()
            ->whereNull('email_verified_at')
            ->where('created_at', '<', $cutoff)
            ->where('status', '!=', AccountStatus::Deleting->value)
            ->orderBy('id')
            ->get(['id']);

        $requested = 0;
        foreach ($stale as $account) {
            try {
                if (! $deletion->requestIfStillUnverified($account->id)) {
                    continue;
                }
            } catch (ModelNotFoundException) {
                continue;
            } catch (LastAdmin) {
                Log::warning('account.unverified_prune_skipped', ['user_id' => $account->id, 'reason' => 'last_admin']);

                continue;
            }
            $requested++;
            Log::info('account.unverified_pruned', ['user_id' => $account->id]);
        }

        $this->info($requested === 1 ? '1 cuenta sin verificar pedida para borrar.' : "{$requested} cuentas sin verificar pedidas para borrar.");

        return self::SUCCESS;
    }
}
