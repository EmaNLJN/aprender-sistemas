import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { sessionStore } from '../../../entities/session';
import type { AdminSection } from '../model/types';
import AccountsSection from './AccountsSection';
import InvitationsSection from './InvitationsSection';
import { PeriodProvider } from './period-context';
import UsageSection from './UsageSection';

interface AdminPageProps {
  readonly initialSection: AdminSection;
  readonly takesFocus?: boolean;
  onClose(): void;
}

const SECTIONS: readonly { readonly id: AdminSection; readonly label: string }[] = [
  { id: 'accounts', label: 'Cuentas' },
  { id: 'invitations', label: 'Invitaciones' },
  { id: 'usage', label: 'Uso del taller' },
];

function sectionContent(section: AdminSection, ownId: number): ReactNode {
  switch (section) {
    case 'accounts':
      return <AccountsSection ownId={ownId} />;
    case 'invitations':
      return <InvitationsSection ownId={ownId} />;
    case 'usage':
      return <UsageSection ownId={ownId} />;
  }
}

const AdminPage = ({ initialSection, takesFocus = true, onClose }: AdminPageProps) => {
  const ownId = useStore(sessionStore, (state) => state.user?.id ?? null);
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [section, setSection] = useState(initialSection);

  const focusTitle = useEffectEvent(() => {
    if (takesFocus) titleRef.current?.focus();
  });

  useEffect(() => {
    focusTitle();
  }, []);

  if (ownId === null) return null;
  return (
    <section className="admin-page" aria-labelledby={titleId}>
      <div className="admin-top">
        <h2 id={titleId} ref={titleRef} tabIndex={-1}>
          Administración
        </h2>
        <button type="button" className="button secondary" onClick={onClose}>
          Cerrar
        </button>
      </div>
      <div className="admin-sections" role="group" aria-label="Secciones de la administración">
        {SECTIONS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className="admin-section-button"
            aria-pressed={section === id}
            onClick={() => setSection(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <PeriodProvider>{sectionContent(section, ownId)}</PeriodProvider>
    </section>
  );
};

export default AdminPage;
