import { FREE_LAB_HREF, type Route, type View } from '../../shared/config/url-grammar';
import type { MenuCounts } from './menu-counts';

interface MenuEntry {
  readonly view: View;
  readonly symbol: string;
  readonly label: string;
}

const MENU: readonly MenuEntry[] = [
  { view: 'recorrido', symbol: '↗', label: 'Mi recorrido' },
  { view: 'campana', symbol: '✳', label: 'Campaña' },
  { view: 'sistemas', symbol: '▧', label: 'Sistemas' },
  { view: 'atlas', symbol: '{ }', label: 'Atlas del lenguaje' },
  { view: 'laboratorio', symbol: '⌁', label: 'Laboratorio' },
  { view: 'biblioteca', symbol: '▤', label: 'Biblioteca' },
  { view: 'proyecto', symbol: '⌘', label: 'Mi proyecto' },
  { view: 'metodo', symbol: '✎', label: 'Método y notas' },
];

interface NavigationMenuProps {
  readonly current: Route | null;
  readonly counts: MenuCounts;
}

const NavigationMenu = ({ current, counts }: NavigationMenuProps) => (
  <nav aria-label="Navegación principal" className="navigation">
    {MENU.map(({ view, symbol, label }) => {
      const count = counts[view];
      return (
        <a
          key={view}
          href={view === 'laboratorio' ? FREE_LAB_HREF : `#${view}`}
          data-view={view}
          aria-current={view === current ? 'page' : undefined}
        >
          <span className="nav-symbol" aria-hidden="true">
            {symbol}
          </span>
          {count === undefined ? ` ${label}` : ` ${label} `}
          {count !== undefined && (
            <span
              className={view === 'laboratorio' ? 'nav-count lab-nav-count' : 'nav-count'}
              id={view === 'biblioteca' ? 'resource-count' : undefined}
            >
              {count}
            </span>
          )}
        </a>
      );
    })}
  </nav>
);

export default NavigationMenu;
