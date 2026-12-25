import type { ReactNode } from 'react';

interface SyncNoticeItemProps {
  readonly text: string;
  readonly children: ReactNode;
}

const SyncNoticeItem = ({ text, children }: SyncNoticeItemProps) => (
  <div className="sync-notice">
    <p>{text}</p>
    <div className="sync-notice-actions">{children}</div>
  </div>
);

export default SyncNoticeItem;
