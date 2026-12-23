<?php

namespace App\Http\Controllers\Admin;

use App\Admin\AccountBeingDeleted;
use App\Admin\AccountChanges;
use App\Admin\LastAdmin;
use App\Admin\PageMeta;
use App\Admin\PublishedAdminUser;
use App\Admin\RestrictsItself;
use App\Admin\UserDirectory;
use App\Auth\AccountStatus;
use App\Auth\PasswordResetLinks;
use App\Auth\ResetLinkThrottled;
use App\Auth\Role;
use App\Http\ApiCode;
use App\Http\ApiError;
use App\Http\CurrentAccount;
use App\Http\MailUnavailable;
use App\Http\Requests\Admin\ListUsersRequest;
use App\Http\Requests\Admin\UpdateUserRequest;
use App\Mail\MailAvailability;
use App\Mail\Mailbox;
use App\Mail\OutgoingMail;
use App\Models\User;
use App\Runs\Record\Instant;
use App\Stats\Accounts\StudentAccessLog;
use App\Stats\Accounts\UsageSummary;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

final class UserController
{
    public function __construct(
        private UserDirectory $directory,
        private AccountChanges $changes,
        private MailAvailability $mail,
        private PasswordResetLinks $resetLinks,
        private Mailbox $mailbox,
    ) {}

    public function index(ListUsersRequest $request): JsonResponse
    {
        $page = $this->directory->page($request->filters());

        return response()->json([
            'data' => $page->getCollection()->map(fn (User $user) => PublishedAdminUser::from($user)->toPublished())->all(),
            'meta' => PageMeta::of($page),
        ]);
    }

    public function show(int $user, UsageSummary $usage, StudentAccessLog $log): JsonResponse
    {
        $found = $this->directory->find($user);
        $summary = $found->status === AccountStatus::Deleting ? null : $usage->of($user, Instant::now());
        $log->viewed($user, 'summary');

        return response()->json(['data' => [...PublishedAdminUser::from($found)->toPublished(), 'usage' => $summary]]);
    }

    public function update(UpdateUserRequest $request, int $user): JsonResponse
    {
        try {
            $changed = $this->changes->change(CurrentAccount::of($request), $user, $request->role(), $request->status());
        } catch (RestrictsItself) {
            $field = $request->status() === AccountStatus::Disabled ? 'status' : 'role';

            return $this->invalid($field, __('admin.restricts_itself.'.$field));
        } catch (AccountBeingDeleted) {
            return $this->invalid($request->status() === null ? 'role' : 'status', __('admin.being_deleted'));
        } catch (LastAdmin) {
            return ApiError::of(ApiCode::LastAdmin);
        }

        return response()->json(['data' => PublishedAdminUser::from($changed)->toPublished()]);
    }

    public function passwordReset(int $user): JsonResponse|Response
    {
        $target = $this->directory->find($user);
        if ($target->role === Role::Admin) {
            return $this->invalid('user', __('admin.password_reset.admin'));
        }
        if ($target->status !== AccountStatus::Active) {
            return $this->invalid('user', __('admin.password_reset.not_active'));
        }

        if (! $this->mail->isAvailable()) {
            Log::info('admin.password_reset_refused', ['target_id' => $user, 'reason' => 'mail_unavailable']);

            throw new MailUnavailable;
        }
        try {
            $issued = $this->resetLinks->issue($target);
        } catch (ResetLinkThrottled $throttled) {
            return ApiError::of(ApiCode::TooManyRequests, headers: ['Retry-After' => (string) $throttled->secondsLeft]);
        }
        $this->mailbox->queue(OutgoingMail::passwordReset($target->email, $target->confirmedName(), $issued));
        Log::info('admin.password_reset_requested', ['target_id' => $user]);

        return response()->noContent(202);
    }

    private function invalid(string $field, string $message): JsonResponse
    {
        return ApiError::of(ApiCode::ValidationFailed, ['errors' => [$field => [$message]]]);
    }
}
