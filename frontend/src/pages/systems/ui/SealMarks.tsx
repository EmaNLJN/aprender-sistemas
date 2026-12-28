const SEAL_COUNT = 3;

const SealMarks = ({ seals }: { readonly seals: number }) => (
  <span className="sys-seal-marks" aria-hidden="true">
    {Array.from({ length: SEAL_COUNT }, (_, index) => (
      <i key={index} className={index < seals ? 'earned' : undefined} />
    ))}
  </span>
);

export default SealMarks;
