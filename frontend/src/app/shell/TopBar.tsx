import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import type { Route } from '../../shared/config/url-grammar';
import NavigationMenu from './NavigationMenu';

interface TopBarProps {
  readonly view: Route | null;
  readonly languageSwitch: ReactNode;
  readonly accountEntryRef: Ref<HTMLDivElement>;
}

const TopBar = ({ view, languageSwitch, accountEntryRef }: TopBarProps) => {
  // The menu opens on a view: when another one arrives, it is closed.
  const [openOn, setOpenOn] = useState<{ readonly view: Route | null } | null>(null);
  const open = openOn !== null && openOn.view === view;
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  function closeAfterLink(): void {
    if (!open) return;
    setOpenOn(null);
    // The link hides with the menu. When it leads to another view, the router moves the focus later.
    menuButtonRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return undefined;
    function closeWithEscape(event: KeyboardEvent): void {
      // A dialog that opened over the menu closes first.
      if (event.key !== 'Escape' || document.querySelector('dialog[open]') !== null) return;
      setOpenOn(null);
      menuButtonRef.current?.focus();
    }
    document.addEventListener('keydown', closeWithEscape);
    return () => document.removeEventListener('keydown', closeWithEscape);
  }, [open]);

  return (
    <header className="topbar" data-menu={open ? 'open' : 'closed'}>
      <a className="brand" href="#recorrido" aria-label="Taller, inicio">
        taller
      </a>
      <button
        ref={menuButtonRef}
        className="menu-button"
        aria-expanded={open}
        aria-controls="topbar-menu"
        onClick={() => setOpenOn(open ? null : { view })}
      >
        {open ? 'Cerrar' : 'Menú'}
      </button>
      <div className="topbar-menu" id="topbar-menu">
        <NavigationMenu current={view} onNavigate={closeAfterLink} />
        <div className="account-entry" id="account-entry" ref={accountEntryRef}></div>
      </div>
      {languageSwitch}
    </header>
  );
};

export default TopBar;
