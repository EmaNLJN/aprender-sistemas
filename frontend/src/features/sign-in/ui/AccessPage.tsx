import { useEffect, type ReactNode } from 'react';
import { Miniature } from '../../../shared/ui/miniature';
import { DOOR_PICTURE_LABEL, doorScene } from './door-scene';

interface AccessPageProps {
  setShellInert(inert: boolean): void;
  readonly children: ReactNode;
}

const AccessPage = ({ setShellInert, children }: AccessPageProps) => {
  useEffect(() => {
    setShellInert(true);
    return () => setShellInert(false);
  }, [setShellInert]);
  return (
    <div className="access-page">
      <div className="access-picture">
        <p className="access-brand">taller</p>
        <div className="access-drawing">
          <Miniature
            scene={doorScene}
            origin={[300, 330]}
            unit={62}
            viewBox="10 -90 600 740"
            label={DOOR_PICTURE_LABEL}
          />
        </div>
      </div>
      <main className="access-main">{children}</main>
    </div>
  );
};

export default AccessPage;
