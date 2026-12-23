import { ServerError } from '../../../shared/ui/form';
import AccessHeading from './AccessHeading';

interface InvitationProblemProps {
  readonly headingLevel: 1 | 2;
  readonly messages: readonly string[];
  readonly retryDisabled: boolean;
  onRetry?(): void;
  onGoToSignIn(): void;
}

const InvitationProblem = ({
  headingLevel,
  messages,
  retryDisabled,
  onRetry,
  onGoToSignIn,
}: InvitationProblemProps) => (
  <div className="form-stack">
    <AccessHeading level={headingLevel}>Creá tu cuenta</AccessHeading>
    <ServerError messages={messages} takeFocus>
      <div className="form-actions">
        {onRetry === undefined ? null : (
          <button className="button" type="button" disabled={retryDisabled} onClick={onRetry}>
            Reintentar
          </button>
        )}
        <button className="button secondary" type="button" onClick={onGoToSignIn}>
          Ir al ingreso
        </button>
      </div>
    </ServerError>
  </div>
);

export default InvitationProblem;
