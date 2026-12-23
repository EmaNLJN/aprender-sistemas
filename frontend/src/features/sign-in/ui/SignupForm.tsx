import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { PRIVACY_NOTICE, PrivacyNoticeDialog } from '../../../entities/privacy-notice';
import type { PublishedUser } from '../../../entities/session';
import { useApiClient } from '../../../shared/api/http';
import {
  ServerError,
  TextField,
  describeFailure,
  messagesOf,
  useGuardedSubmit,
  useSubmitFailure,
  SubmitButton,
} from '../../../shared/ui/form';
import { acceptInvitation, type InvitationDetails } from '../api/access-endpoints';
import { invitationProblem } from '../model/invitation-problem';
import { VERSION_CHANGED, versionChanged } from '../model/privacy-version';
import AcceptPrivacyField from './AcceptPrivacyField';
import AccessHeading from './AccessHeading';
import NewPasswordFields, {
  confirmationRules,
  newPasswordRules,
  type NewPasswordValues,
} from './NewPasswordFields';
import { REQUIRED } from './access-texts';
import InvitationSummary from './InvitationSummary';

interface SignupValues extends NewPasswordValues {
  name: string;
  accepted: boolean;
}

interface SignupFormProps {
  readonly token: string;
  readonly details: InvitationDetails;
  readonly headingLevel: 1 | 2;
  onCreated(user: PublishedUser): void;
  onGoToSignIn(): void;
  reloadDocument(): void;
}

const VISIBLE_FIELDS = ['name', 'password', 'password_confirmation'] as const;
const ACCEPT_REQUIRED = 'Para crear tu cuenta, aceptá el aviso de privacidad.';
const OPEN_THE_LINK_AGAIN = 'Después de recargar, volvé a abrir el enlace de la invitación.';

const SignupForm = ({
  token,
  details,
  headingLevel,
  onCreated,
  onGoToSignIn,
  reloadDocument,
}: SignupFormProps) => {
  const client = useApiClient();
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [offerSignIn, setOfferSignIn] = useState(false);
  const [offerReload, setOfferReload] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    criteriaMode: 'all',
    defaultValues: { name: '', password: '', password_confirmation: '', accepted: false },
  });
  const { waiting, show } = useSubmitFailure(setError, VISIBLE_FIELDS);

  useEffect(() => {
    setFocus('name');
  }, [setFocus]);

  const submit = useGuardedSubmit(async (values: SignupValues) => {
    const result = await acceptInvitation(client, {
      token,
      name: values.name,
      password: values.password,
      password_confirmation: values.password_confirmation,
      privacyVersion: PRIVACY_NOTICE.version,
    });
    if (result.ok) {
      onCreated(result.value);
      return;
    }
    const problem = invitationProblem(result.failure);
    const outdated = versionChanged(result.failure);
    const described = describeFailure(result.failure, VISIBLE_FIELDS);
    const generalMessages = outdated ? [VERSION_CHANGED, OPEN_THE_LINK_AGAIN] : problem;
    const description = generalMessages === null ? described : { ...described, generalMessages };
    show(description);
    setOfferSignIn(problem !== null);
    setOfferReload(outdated);
  });

  const fieldHasError = VISIBLE_FIELDS.some((field) => errors[field] !== undefined);
  return (
    <>
      <form
        className="form-stack"
        noValidate
        onSubmit={(event) => void handleSubmit(submit)(event)}
      >
        <AccessHeading level={headingLevel}>Creá tu cuenta</AccessHeading>
        <InvitationSummary details={details} />
        <ServerError messages={messagesOf(errors.root?.serverError)} takeFocus={!fieldHasError}>
          {offerSignIn ? (
            <button className="button secondary" type="button" onClick={onGoToSignIn}>
              Ir al ingreso
            </button>
          ) : null}
          {offerReload ? (
            <button className="button secondary" type="button" onClick={reloadDocument}>
              Recargar
            </button>
          ) : null}
        </ServerError>
        <TextField
          label="Tu nombre"
          autoComplete="name"
          required
          registration={register('name', { required: REQUIRED })}
          messages={messagesOf(errors.name)}
        />
        <NewPasswordFields
          password={{
            label: 'Contraseña',
            registration: register('password', newPasswordRules),
            messages: messagesOf(errors.password),
          }}
          confirmation={{
            label: 'Repetí la contraseña',
            registration: register('password_confirmation', confirmationRules),
            messages: messagesOf(errors.password_confirmation),
          }}
        />
        <AcceptPrivacyField
          registration={register('accepted', { required: ACCEPT_REQUIRED })}
          messages={messagesOf(errors.accepted)}
          onRead={() => setPrivacyOpen(true)}
        />
        <SubmitButton
          label="Crear mi cuenta"
          busyLabel="Creando tu cuenta…"
          busy={isSubmitting}
          waiting={waiting}
        />
      </form>
      {privacyOpen ? <PrivacyNoticeDialog onClose={() => setPrivacyOpen(false)} /> : null}
    </>
  );
};

export default SignupForm;
