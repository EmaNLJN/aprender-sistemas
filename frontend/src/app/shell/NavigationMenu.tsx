import { FREE_LAB_HREF, type Route, type View } from '../../shared/config/url-grammar';

interface MenuEntry {
  readonly view: View;
  readonly label: string;
}

const MENU: readonly MenuEntry[] = [
  { view: 'recorrido', label: 'Recorrido' },
  { view: 'laboratorio', label: 'Laboratorio' },
  { view: 'campana', label: 'Campaña' },
  { view: 'sistemas', label: 'Sistemas' },
  { view: 'atlas', label: 'Atlas' },
  { view: 'biblioteca', label: 'Biblioteca' },
  { view: 'proyecto', label: 'Proyecto' },
  { view: 'metodo', label: 'Método' },
];

interface NavigationMenuProps {
  readonly current: Route | null;
  onNavigate(): void;
}

const NavigationMenu = ({ current, onNavigate }: NavigationMenuProps) => (
  <nav aria-label="Navegación principal" className="navigation">
    {MENU.map(({ view, label }) => (
      <a
        key={view}
        href={view === 'laboratorio' ? FREE_LAB_HREF : `#${view}`}
        data-view={view}
        aria-current={view === current ? 'page' : undefined}
        onClick={onNavigate}
      >
        {label}
      </a>
    ))}
  </nav>
);

export default NavigationMenu;
