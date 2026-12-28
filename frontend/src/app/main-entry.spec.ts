import { describe, expect, it } from 'vitest';
import source from './main.tsx?raw';

const SHEETS = [
  './fonts.css',
  '../../styles.css',
  './shell/shell.css',
  '../pages/route/ui/route.css',
  '../pages/library/ui/library.css',
  '../pages/project/ui/project.css',
  '../pages/method/ui/method.css',
  '../pages/lab/ui/lab.css',
  '../pages/lab/ui/lab-page.css',
  '../pages/lab/ui/map/lab-map.css',
  '../pages/lab/ui/exercise/exercise.css',
  '../pages/atlas/ui/atlas.css',
  '../pages/campaign/ui/campaign-page.css',
  '../pages/lab/ui/quest-explorers.css',
  '../pages/systems/ui/systems.css',
  '../shared/ui/form/form.css',
  '../entities/privacy-notice/ui/privacy-notice.css',
  '../features/sign-in/ui/access.css',
  '../features/progress-sync/ui/sync.css',
  '../features/progress-sync/ui/notices.css',
  '../pages/account/ui/account.css',
  '../pages/admin/ui/admin.css',
];

describe('main.tsx', () => {
  it('main.tsx imports the typefaces and styles.css first, the shell sheet next and the page sheets in the order of the base', () => {
    const imports = [...source.matchAll(/^import '([^']+)';$/gm)].map(([, specifier]) => specifier);
    expect(imports).toEqual(SHEETS);
  });
});
