import { useState } from 'react';
import { PRIVACY_NOTICE, PrivacyNoticeText } from '../../../entities/privacy-notice';
import type { PublishedUser } from '../../../entities/session';
import { forgetContentCopy } from '../../../shared/api/content';
import { useApiClient, type ApiFailure } from '../../../shared/api/http';
import {
  ServerError,
  describeFailure,
  useGuardedSubmit,
  useRetryCountdown,
  type FailureDescription,
} from '../../../shared/ui/form';
import { acceptPrivacy } from '../api/access-endpoints';
import { VERSION_CHANGED, versionChanged } from '../model/privacy-version';
import { signOut, signOutFailureMessages } from '../model/sign-out';
import AccessHeading from './AccessHeading';
import { useSignOutProgress } from './sign-out-progress-context';

interface PrivacyReacceptanceProps {
  readonly account: PublishedUser;
  readonly headingLevel: 1 | 2;
  onAccepted(user: PublishedUser): void;
  onSessionLost(): void;
  reloadDocument(): void;
}

interface Problem {
  readonly messages: readonly string[];
  readonly offerReload: boolean;
}

const NOTICE_CHANGED =
  'El aviso de privacidad cambió desde la última vez que lo aceptaste. Leelo y aceptalo para seguir.';
function acceptProblem(failure: ApiFailure, description: FailureDescription): Problem {
  if (versionChanged(failure)) return { messages: [VERSION_CHANGED], offerReload: true };
  return { messages: description.generalMessages, offerReload: description.offerReload };
}

const PrivacyReacceptance = ({
  account,
  headingLevel,
  onAccepted,
  onSessionLost,
  reloadDocument,
}: PrivacyReacceptanceProps) => {
  const client = useApiClient();
  const progress = useSignOutProgress();
  const { waiting, start } = useRetryCountdown();
  const [pending, setPending] = useState<'accept' | 'leave' | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);

  const accept = useGuardedSubmit(async () => {
    setPending('accept');
    setProblem(null);
    const result = await acceptPrivacy(client, account.id, PRIVACY_NOTICE.version);
    if (result.ok) {
      onAccepted({ ...account, privacyAccepted: true });
      return;
    }
    setPending(null);
    const description = describeFailure(result.failure, []);
    if (description.signedOut) {
      onSessionLost();
      return;
    }
    setProblem(acceptProblem(result.failure, description));
    start(description.retryAfterSeconds ?? 0);
  });

  const leave = useGuardedSubmit(async () => {
    setPending('leave');
    setProblem(null);
    const outcome = await signOut({
      client,
      userId: account.id,
      forgetContentCopy,
      progress: progress ?? undefined,
    });
    if (outcome.kind === 'signed-out') {
      reloadDocument();
      return;
    }
    setPending(null);
    if (outcome.kind === 'stayed') return;
    const description = describeFailure(outcome.failure, []);
    setProblem({
      messages: signOutFailureMessages(description),
      offerReload: description.offerReload,
    });
    start(description.retryAfterSeconds ?? 0);
  });

  return (
    <div className="form-stack">
      <AccessHeading level={headingLevel} takeFocus>
        Aviso de privacidad
      </AccessHeading>
      <p>{NOTICE_CHANGED}</p>
      <PrivacyNoticeText headingLevel={headingLevel === 1 ? 2 : 3} />
      <ServerError messages={problem?.messages ?? []} takeFocus>
        {problem?.offerReload ? (
          <button className="button secondary" type="button" onClick={reloadDocument}>
            Recargar
          </button>
        ) : null}
      </ServerError>
      <div className="form-actions">
        <button
          className="button"
          type="button"
          disabled={pending !== null || waiting}
          onClick={() => void accept()}
        >
          {pending === 'accept' ? 'Guardando…' : 'Acepto'}
        </button>
        <button
          className="button secondary"
          type="button"
          disabled={pending !== null || waiting}
          onClick={() => void leave()}
        >
          {pending === 'leave' ? 'Saliendo…' : 'Salir'}
        </button>
      </div>
    </div>
  );
};

export default PrivacyReacceptance;
