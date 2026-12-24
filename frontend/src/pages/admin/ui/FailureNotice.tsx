import type { FunctionComponent, ReactNode } from 'react';
import type { FailureDescription } from '../../../shared/ui/form';

interface FailureNoticeProps {
  readonly failure: FailureDescription | null;
  readonly lead?: string;
  readonly takeFocus?: boolean;
  readonly children?: ReactNode;
}

const FailureNotice: FunctionComponent<FailureNoticeProps> = () => {
  throw new Error('not implemented');
};

export default FailureNotice;
