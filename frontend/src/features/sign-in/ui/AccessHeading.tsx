import { useEffect, useRef, type ReactNode } from 'react';

interface AccessHeadingProps {
  readonly level: 1 | 2;
  readonly takeFocus?: boolean;
  readonly children: ReactNode;
}

const AccessHeading = ({ level, takeFocus = false, children }: AccessHeadingProps) => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takeFocus) headingRef.current?.focus();
  }, [takeFocus]);
  const Heading = level === 1 ? 'h1' : 'h2';
  return (
    <Heading ref={headingRef} className="access-title" tabIndex={takeFocus ? -1 : undefined}>
      {children}
    </Heading>
  );
};

export default AccessHeading;
