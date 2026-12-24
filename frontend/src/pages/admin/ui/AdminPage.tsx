import { useEffect, useId, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { sessionStore } from '../../../entities/session';
import type { AdminSection } from '../model/types';
import AccountsSection from './AccountsSection';
import InvitationsSection from './InvitationsSection';

interface AdminPageProps {
  readonly initialSection: AdminSection;
  onClose(): void;
}

const SECTIONS: readonly { readonly id: AdminSection; readonly label: string }[] = [
  { id: 'accounts', label: 'Cuentas' },
  { id: 'invitations', label: 'Invitaciones' },
];

const AdminPage = ({ initialSection, onClose }: AdminPageProps) => {
  const ownId = useStore(sessionStore, (state) => state.user?.id ?? null);
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [section, setSection] = useState(initialSection);

  useEffect(() => {
    titleRef.current?.focus();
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
      {section === 'accounts' ? (
        <AccountsSection ownId={ownId} />
      ) : (
        <InvitationsSection ownId={ownId} />
      )}
    </section>
  );
};

export default AdminPage;
