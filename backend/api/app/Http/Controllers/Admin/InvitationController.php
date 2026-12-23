<?php

namespace App\Http\Controllers\Admin;

use App\Admin\AdminInvitations;
use App\Admin\AdminMailQuota;
use App\Admin\InviteOutcome;
use App\Admin\PageMeta;
use App\Admin\PublishedInvitation;
use App\Auth\Delivery;
use App\Auth\Email;
use App\Auth\EmailFingerprint;
use App\Auth\IssuedInvitation;
use App\Auth\Role;
use App\Http\ApiCode;
use App\Http\ApiError;
use App\Http\CurrentAccount;
use App\Http\MailUnavailable;
use App\Http\Middleware\RequirePassword;
use App\Http\Requests\Admin\InviteRequest;
use App\Http\Requests\Admin\ListInvitationsRequest;
use App\Http\Requests\Admin\ResendInvitationRequest;
use App\Mail\MailAvailability;
use App\Mail\Mailbox;
use App\Mail\OutgoingMail;
use App\Models\Invitation;
use App\Models\User;
use App\Support\Iso8601;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;
use Throwable;

final class InvitationController
{
    public function __construct(
        private AdminInvitations $invitations,
        private AdminMailQuota $quota,
        private Mailbox $mailbox,
        private MailAvailability $mail,
    ) {}

    public function index(ListInvitationsRequest $request): JsonResponse
    {
        $page = $this->filtered($request)
            ->orderByRaw("(role = 'admin' AND expires_at > ?) DESC", [now()->format('Y-m-d H:i:s.v')])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($request->perPage(), ['*'], 'page', $request->page());

        $inviters = User::whereIn('id', $page->getCollection()->pluck('invited_by')->filter()->all())->get()->keyBy('id');
        $published = $page->getCollection()
            ->map(fn (Invitation $invitation) => PublishedInvitation::from($invitation, $inviters->get($invitation->invited_by))->toPublished())
            ->all();

        return response()->json(['data' => $published, 'meta' => PageMeta::of($page)]);
    }

    public function store(InviteRequest $request): JsonResponse
    {
        $role = $request->role();
        $delivery = $request->delivery();
        if ($this->lacksConfirmation($request, $role)) {
            return ApiError::of(ApiCode::PasswordConfirmationRequired);
        }
        $this->requireMailDelivery($delivery);

        $adminId = CurrentAccount::of($request)->id;
        $entries = [];
        foreach ($request->emails() as $email) {
            $entries[] = $delivery === Delivery::Email
                ? $this->inviteByEmail($email, $role, $adminId)
                : $this->inviteByLink($email, $role, $adminId);
        }

        return response()->json(['data' => $entries]);
    }

    public function resend(ResendInvitationRequest $request, int $invitation): JsonResponse
    {
        $found = $this->invitations->find($invitation);
        if ($this->lacksConfirmation($request, $found->role)) {
            return ApiError::of(ApiCode::PasswordConfirmationRequired);
        }
        $delivery = $request->delivery() ?? Delivery::from($found->delivery);
        $this->requireMailDelivery($delivery);
        $adminId = CurrentAccount::of($request)->id;
        if ($delivery === Delivery::Email && ! $this->quota->reserve($adminId)) {
            return ApiError::of(ApiCode::TooManyRequests, headers: ['Retry-After' => (string) $this->quota->availableIn($adminId)]);
        }

        $issued = $this->resendOrGiveTheMailBack($found, $delivery, $adminId);
        if ($delivery === Delivery::Email) {
            $this->mailbox->queue(OutgoingMail::invitation($issued));
        }
        Log::info('admin.invitation_resent', ['invitation_id' => $invitation, 'role' => $found->role->value, 'delivery' => $delivery->value]);

        $data = [
            'id' => $invitation,
            'email' => $found->email,
            'role' => $found->role->value,
            'delivery' => $delivery->value,
            'expiresAt' => Iso8601::utc($issued->invitation->expires_at),
        ];
        if ($delivery === Delivery::Link) {
            $data['url'] = $issued->link();
        }

        return response()->json(['data' => $data]);
    }

    private function resendOrGiveTheMailBack(Invitation $invitation, Delivery $delivery, int $adminId): IssuedInvitation
    {
        try {
            return $this->invitations->resend($invitation, $delivery);
        } catch (Throwable $error) {
            if ($delivery === Delivery::Email) {
                $this->quota->release($adminId);
            }

            throw $error;
        }
    }

    public function destroy(int $invitation): Response
    {
        $this->invitations->revoke($this->invitations->find($invitation));
        Log::info('admin.invitation_revoked', ['invitation_id' => $invitation]);

        return response()->noContent();
    }

    /** @return Builder<Invitation> */
    private function filtered(ListInvitationsRequest $request): Builder
    {
        $query = Invitation::query();
        $role = $request->role();
        if ($role !== null) {
            $query->where('role', $role->value);
        }
        if ($request->state() === 'pending') {
            $query->where('expires_at', '>', now());
        }
        if ($request->state() === 'expired') {
            $query->where('expires_at', '<=', now());
        }

        return $query;
    }

    private function lacksConfirmation(Request $request, Role $role): bool
    {
        return $role === Role::Admin && ! RequirePassword::isConfirmed($request);
    }

    private function requireMailDelivery(Delivery $delivery): void
    {
        if ($delivery === Delivery::Email && ! $this->mail->isAvailable()) {
            throw new MailUnavailable;
        }
    }

    /** @return array{email: string, result: string, expiresAt?: string, url?: string} */
    private function inviteByLink(string $email, Role $role, int $adminId): array
    {
        $result = $this->invitations->invite($email, $role, $adminId, Delivery::Link);
        $this->logInvitation($result->email, $result->outcome->value, $role, Delivery::Link);
        $entry = $this->entryOf($result->email, $result->outcome, $result->issued);
        if ($result->issued !== null) {
            $entry['url'] = $result->issued->link();
        }

        return $entry;
    }

    /** @return array{email: string, result: string, expiresAt?: string} */
    private function inviteByEmail(string $email, Role $role, int $adminId): array
    {
        if (! $this->quota->reserve($adminId)) {
            $canonical = Email::canonical($email);
            $this->logInvitation($canonical, 'rate_limited', $role, Delivery::Email);

            return ['email' => $canonical, 'result' => 'rate_limited'];
        }
        $result = $this->invitations->invite($email, $role, $adminId, Delivery::Email);
        $this->logInvitation($result->email, $result->outcome->value, $role, Delivery::Email);
        if ($result->issued === null) {
            $this->quota->release($adminId);
        } else {
            $this->mailbox->queue(OutgoingMail::invitation($result->issued));
        }

        return $this->entryOf($result->email, $result->outcome, $result->issued);
    }

    private function logInvitation(string $email, string $result, Role $role, Delivery $delivery): void
    {
        Log::info('admin.invitation', [
            'result' => $result,
            'role' => $role->value,
            'delivery' => $delivery->value,
            'email_hmac' => EmailFingerprint::of($email),
        ]);
    }

    /** @return array{email: string, result: string, expiresAt?: string} */
    private function entryOf(string $email, InviteOutcome $outcome, ?IssuedInvitation $issued): array
    {
        $entry = ['email' => $email, 'result' => $outcome->value];
        if ($issued !== null) {
            $entry['expiresAt'] = Iso8601::utc($issued->invitation->expires_at);
        }

        return $entry;
    }
}
