import type { ReactNode } from 'react';
import { reloadDocument } from '../../../shared/lib/reload-document';
import { ServerError, type FailureDescription } from '../../../shared/ui/form';

interface FailureNoticeProps {
  readonly failure: FailureDescription | null;
  readonly lead?: string;
  readonly takeFocus?: boolean;
  readonly children?: ReactNode;
}

const FailureNotice = ({ failure, lead, takeFocus = true, children }: FailureNoticeProps) => {
  const messages = [...(lead === undefined ? [] : [lead]), ...(failure?.generalMessages ?? [])];
  return (
    <ServerError messages={messages} takeFocus={takeFocus}>
      {failure?.offerReload === true ? (
        <button type="button" className="button secondary" onClick={reloadDocument}>
          Recargar
        </button>
      ) : (
        children
      )}
    </ServerError>
  );
};

export default FailureNotice;
