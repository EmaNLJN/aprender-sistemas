import { useEffect, useState } from 'react';
import type { PublishedUser } from '../../../entities/session';
import { useApiClient, type ApiFailure } from '../../../shared/api/http';
import { describeFailure, useRetryCountdown } from '../../../shared/ui/form';
import { lookupInvitation, type InvitationDetails } from '../api/access-endpoints';
import { invitationProblem } from '../model/invitation-problem';
import InvitationProblem from './InvitationProblem';
import SignupForm from './SignupForm';

interface InvitationScreenProps {
  readonly token: string;
  readonly headingLevel: 1 | 2;
  onCreated(user: PublishedUser): void;
  onGoToSignIn(): void;
  reloadDocument(): void;
}

type Lookup =
  | { readonly state: 'checking' }
  | { readonly state: 'ready'; readonly details: InvitationDetails }
  | { readonly state: 'failed'; readonly messages: readonly string[]; readonly canRetry: boolean };

function failedLookup(failure: ApiFailure): Lookup {
  const problem = invitationProblem(failure);
  if (problem !== null) return { state: 'failed', messages: problem, canRetry: false };
  const { generalMessages } = describeFailure(failure, []);
  return { state: 'failed', messages: generalMessages, canRetry: true };
}

const InvitationScreen = ({
  token,
  headingLevel,
  onCreated,
  onGoToSignIn,
  reloadDocument,
}: InvitationScreenProps) => {
  const client = useApiClient();
  const { waiting, start } = useRetryCountdown();
  const [lookup, setLookup] = useState<Lookup>({ state: 'checking' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void lookupInvitation(client, token).then((result) => {
      if (!active) return;
      if (result.ok) {
        setLookup({ state: 'ready', details: result.value });
        return;
      }
      setLookup(failedLookup(result.failure));
      start(describeFailure(result.failure, []).retryAfterSeconds ?? 0);
    });
    return () => {
      active = false;
    };
  }, [client, token, attempt, start]);
  const retry = (): void => {
    setLookup({ state: 'checking' });
    setAttempt((previous) => previous + 1);
  };
  if (lookup.state === 'checking') return <p role="status">Revisando tu invitación…</p>;
  if (lookup.state === 'failed') {
    return (
      <InvitationProblem
        headingLevel={headingLevel}
        messages={lookup.messages}
        onRetry={lookup.canRetry ? retry : undefined}
        retryDisabled={waiting}
        onGoToSignIn={onGoToSignIn}
      />
    );
  }
  return (
    <SignupForm
      token={token}
      details={lookup.details}
      headingLevel={headingLevel}
      onCreated={onCreated}
      onGoToSignIn={onGoToSignIn}
      reloadDocument={reloadDocument}
    />
  );
};

export default InvitationScreen;
