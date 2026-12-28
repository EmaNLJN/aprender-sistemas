import { ACCOUNT_USAGE_GONE } from '../model/usage-labels';

interface AccountGoneProps {
  onBack(): void;
}

const AccountGone = ({ onBack }: AccountGoneProps) => (
  <div className="admin-empty" role="alert">
    <p>{ACCOUNT_USAGE_GONE}</p>
    <button type="button" className="button secondary" onClick={onBack}>
      Volver
    </button>
  </div>
);

export default AccountGone;
