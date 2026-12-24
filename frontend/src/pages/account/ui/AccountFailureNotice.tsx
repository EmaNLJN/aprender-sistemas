import { ServerError } from '../../../shared/ui/form';

interface AccountFailureNoticeProps {
  readonly messages: readonly string[];
  readonly takeFocus: boolean;
  readonly offerReload: boolean;
  onReload(): void;
}

const AccountFailureNotice = ({
  messages,
  takeFocus,
  offerReload,
  onReload,
}: AccountFailureNoticeProps) => (
  <ServerError messages={messages} takeFocus={takeFocus}>
    {offerReload ? (
      <button className="button secondary" type="button" onClick={onReload}>
        Recargar
      </button>
    ) : null}
  </ServerError>
);

export default AccountFailureNotice;
