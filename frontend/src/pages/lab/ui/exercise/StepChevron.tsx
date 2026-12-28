const PATHS = { previous: 'M14 6l-6 6 6 6', next: 'M10 6l6 6-6 6' };

const StepChevron = ({ direction }: { direction: keyof typeof PATHS }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path
      d={PATHS[direction]}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export default StepChevron;
