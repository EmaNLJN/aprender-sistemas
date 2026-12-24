import { useId } from 'react';

interface SignOutChoiceProps {
  readonly label: string;
  readonly hint: string;
  readonly emphasis?: 'dark' | 'secondary';
  onChoose(): void;
}

const SignOutChoice = ({ label, hint, emphasis = 'secondary', onChoose }: SignOutChoiceProps) => {
  const hintId = useId();
  return (
    <div className="sign-out-choice">
      <button
        type="button"
        className={`button ${emphasis}`}
        aria-describedby={hintId}
        onClick={onChoose}
      >
        {label}
      </button>
      <p id={hintId} className="form-hint">
        {hint}
      </p>
    </div>
  );
};

export default SignOutChoice;
