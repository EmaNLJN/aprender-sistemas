import { useEffect, useRef } from 'react';

interface AccountResultProps {
  readonly message: string;
  readonly actionLabel: string;
  onAction(): void;
}

const AccountResult = ({ message, actionLabel, onAction }: AccountResultProps) => {
  const noticeRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    noticeRef.current?.focus();
  }, []);
  return (
    <div className="form-stack">
      <p ref={noticeRef} className="account-result" role="status" tabIndex={-1}>
        {message}
      </p>
      <div className="dialog-actions">
        <button type="button" className="button" onClick={onAction}>
          {actionLabel}
        </button>
      </div>
    </div>
  );
};

export default AccountResult;
