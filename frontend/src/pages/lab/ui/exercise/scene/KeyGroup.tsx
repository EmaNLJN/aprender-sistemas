import type { ReactNode } from 'react';

interface KeyGroupProps {
  readonly legend: string;
  readonly children: ReactNode;
}

// Buttons that do the same thing with something different each: the legend says what.
const KeyGroup = ({ legend, children }: KeyGroupProps) => (
  <div className="exercise-keys" role="group" aria-label={legend}>
    <span className="exercise-legend" aria-hidden="true">
      {legend}
    </span>
    {children}
  </div>
);

export default KeyGroup;
