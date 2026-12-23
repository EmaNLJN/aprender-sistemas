interface SubmitButtonProps {
  readonly label: string;
  readonly busyLabel: string;
  readonly busy: boolean;
  readonly waiting: boolean;
}

const SubmitButton = ({ label, busyLabel, busy, waiting }: SubmitButtonProps) => (
  <div className="form-actions">
    <button className="button" type="submit" disabled={busy || waiting}>
      {busy ? busyLabel : label}
    </button>
  </div>
);

export default SubmitButton;
