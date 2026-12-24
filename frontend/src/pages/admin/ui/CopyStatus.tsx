export interface CopyNotice {
  readonly target: string;
  readonly text: string;
  readonly attempt: number;
}

interface CopyStatusProps {
  readonly notice: CopyNotice | null;
  readonly target: string;
}

const CopyStatus = ({ notice, target }: CopyStatusProps) => (
  <p className="admin-notice" role="status">
    {notice?.target === target ? <span key={notice.attempt}>{notice.text}</span> : null}
  </p>
);

export default CopyStatus;
