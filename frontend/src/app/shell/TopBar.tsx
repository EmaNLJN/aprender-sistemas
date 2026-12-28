import { useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import type { Route } from '../../shared/config/url-grammar';
import NavigationMenu from './NavigationMenu';

interface TopBarProps {
  readonly view: Route | null;
  readonly languageSwitch: ReactNode;
  readonly accountEntryRef: Ref<HTMLDivElement>;
}

const TopBar = ({ view, languageSwitch, accountEntryRef }: TopBarProps) => {
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  function closeWithEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !open) return;
    setOpen(false);
    menuButton.current?.focus();
  }

  return (
    <header className="topbar" data-menu={open ? 'open' : 'closed'} onKeyDown={closeWithEscape}>
      <a className="brand" href="#recorrido" aria-label="Taller, inicio">
        taller
      </a>
      <button
        ref={menuButton}
        className="menu-button"
        aria-expanded={open}
        aria-controls="topbar-menu"
        onClick={() => setOpen(!open)}
      >
        {open ? 'Cerrar' : 'Menú'}
      </button>
      <div className="topbar-menu" id="topbar-menu">
        <NavigationMenu current={view} onNavigate={() => setOpen(false)} />
        <div className="account-entry" id="account-entry" ref={accountEntryRef}></div>
      </div>
      {languageSwitch}
    </header>
  );
};

export default TopBar;
