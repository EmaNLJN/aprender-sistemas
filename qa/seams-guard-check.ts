import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { findViolations } from './lib/seams-guard.ts';
import { repoRoot } from './lib/sources.ts';

const STORE_FILES: Record<string, string> = {
  'frontend/src/entities/guide/model/route-store.ts': `
    import { openVersionedStore } from '../../../shared/lib/versioned-storage';
    const KEY = 'taller-learning-v1';
    export const createRouteStore = () => openVersionedStore(KEY, {});
    export const routeStore = createRouteStore();`,
  'frontend/src/entities/exercise/model/lab-store.ts': `
    import { openVersionedStore } from '../../../shared/lib/versioned-storage';
    const KEY = 'taller-laboratorio-v1';
    export const createLabStore = () => openVersionedStore(KEY, {});`,
  'frontend/src/entities/campaign/model/create-campaign-engine.ts': `
    import { openVersionedStore } from '../../../shared/lib/versioned-storage';
    const STORAGE_KEY = 'taller-campaign-v1';
    export const createCampaignEngine = () => openVersionedStore(STORAGE_KEY, {});`,
  'frontend/src/entities/systems-workshop/model/create-systems-engine.ts': `
    import { openVersionedStore } from '../../../shared/lib/versioned-storage';
    const STORAGE_KEY = 'taller-systems-v1';
    export const createSystemsEngine = () => openVersionedStore(STORAGE_KEY, {});`,
};

const APP_OWNERS: Record<string, string> = {
  'frontend/src/app/lab/lab-api.ts': `import { labStore, exerciseCatalog } from '../../entities/exercise';
import { campaignEngine } from '../../entities/campaign';
import { systemsEngine } from '../../entities/systems-workshop';`,
  'frontend/src/app/shell/shell-state.ts': `import {\n  trackSteps,\n  routeStore,\n} from '../../entities/guide';`,
  'frontend/src/app/routes/page-engines.ts': `import { campaignEngine, type CampaignEngine } from '../../entities/campaign';
import { systemsEngine, type SystemsEngine } from '../../entities/systems-workshop';`,
};

const INDEXES: Record<string, string> = {
  'frontend/src/entities/guide/index.ts': `export { createRouteStore, routeStore } from './model/route-store';`,
};

let passed = 0;
function test(name: string, run: () => void): void {
  run();
  passed++;
  console.log('PASS ' + name);
}

function rulesOf(violations: string[]): string[] {
  return violations.map((violation) => violation.slice(0, 2));
}

test('the four store owners, the owners in app/, an index, a spec and a clean file give no violations', () => {
  const sources = {
    ...STORE_FILES,
    ...APP_OWNERS,
    ...INDEXES,
    'frontend/src/pages/atlas/model/filter-concepts.ts': `export const filter = () => [];`,
    'frontend/src/pages/atlas/model/atlas-catalog.ts': `import curriculum from '../../../../../build/curriculum.json';`,
    'frontend/src/entities/guide/model/route-store.spec.ts': `
      import { createRouteStore } from './route-store';
      const KEY = 'taller-learning-v1';`,
  };
  assert.deepEqual(findViolations(sources), []);
});

test('R1: a page that opens a progress key is reported', () => {
  const violations = findViolations({
    ...STORE_FILES,
    'frontend/src/pages/route/model/open-route.ts': `const key = "taller-learning-v1";`,
  });
  assert.deepEqual(rulesOf(violations), ['R1']);
  assert.match(violations[0], /frontend\/src\/pages\/route\/model\/open-route\.ts/);
  assert.match(violations[0], /taller-learning-v1/);
});

test('R1: a key literal repeated in another owner is reported', () => {
  const violations = findViolations({
    ...STORE_FILES,
    'frontend/src/entities/campaign/model/create-campaign-engine.ts': `
      import { openVersionedStore } from '../../../shared/lib/versioned-storage';
      const A = 'taller-campaign-v1';
      const B = 'taller-systems-v1';`,
  });
  assert.deepEqual(rulesOf(violations), ['R1']);
  assert.match(violations[0], /taller-systems-v1/);
});

test('R2: a page that imports openVersionedStore is reported', () => {
  const violations = findViolations({
    ...STORE_FILES,
    'frontend/src/pages/route/model/open-route.ts': `
      import { openVersionedStore } from '../../../shared/lib/versioned-storage';
      openVersionedStore('another-key', {});`,
  });
  assert.deepEqual(rulesOf(violations), ['R2']);
});

test('R1 and R2 together: a page that opens a progress key with openVersionedStore', () => {
  const violations = findViolations({
    ...STORE_FILES,
    'frontend/src/pages/route/model/open-route.ts': `
      import { openVersionedStore } from '../../../shared/lib/versioned-storage';
      openVersionedStore('taller-learning-v1', {});`,
  });
  assert.deepEqual(rulesOf(violations).sort(), ['R1', 'R2']);
});

test('R3: an owner that imports a factory is reported, but a re-export is not', () => {
  const violations = findViolations({
    ...INDEXES,
    'frontend/src/app/routes/page-engines.ts': `
      import { createCampaignEngine } from '../../entities/campaign';
      export const engine = createCampaignEngine();`,
  });
  assert.deepEqual(rulesOf(violations), ['R3']);
  assert.match(violations[0], /page-engines\.ts/);
  assert.match(violations[0], /createCampaignEngine/);
});

test('R3: a multi-line import of a factory next to other names is reported', () => {
  const violations = findViolations({
    'frontend/src/pages/lab/ui/lab-page.tsx': `
      import {
        blankLabState,
        createLabStore as makeStore,
      } from '../../../entities/exercise';`,
  });
  assert.deepEqual(rulesOf(violations), ['R3']);
});

test('R3: a type-only import of a factory name is erased and is not reported', () => {
  assert.deepEqual(
    findViolations({
      'frontend/src/pages/lab/ui/lab-page.tsx': `
        import type { createLabStore } from '../../../entities/exercise';
        import { type createRouteStore } from '../../../entities/guide';`,
    }),
    [],
  );
});

test('R4: page entries that import a singleton are reported', () => {
  const violations = findViolations({
    ...APP_OWNERS,
    'frontend/src/app/routes/page-entries.tsx': `import { routeStore } from '../../entities/guide';`,
  });
  assert.deepEqual(rulesOf(violations), ['R4']);
  assert.match(violations[0], /page-entries\.tsx/);
  assert.match(violations[0], /entities\/guide/);
});

test('R4: an owner that imports a singleton of another owner is reported', () => {
  const violations = findViolations({
    'frontend/src/app/shell/shell-state.ts': `import { campaignEngine } from '../../entities/campaign';`,
  });
  assert.deepEqual(rulesOf(violations), ['R4']);
});

test('R4: any value import of a slice index outside its owner is reported', () => {
  const violations = findViolations({
    ...APP_OWNERS,
    'frontend/src/app/root/AppRoot.tsx': `import { diagnose } from '../../entities/exercise';`,
  });
  assert.deepEqual(rulesOf(violations), ['R4']);
  assert.match(violations[0], /AppRoot\.tsx/);
  assert.match(violations[0], /entities\/exercise/);
});

test('R4: a value or bare import of an index from a boot module is reported', () => {
  const violations = findViolations({
    'frontend/src/app/boot/start.ts': `import { summarizeWorlds } from '../../entities/campaign';`,
    'frontend/src/app/boot/warm.ts': `import '../../entities/systems-workshop';`,
  });
  assert.deepEqual(rulesOf(violations), ['R4', 'R4']);
});

test('R4: a React page may import a singleton', () => {
  assert.deepEqual(
    findViolations({
      'frontend/src/pages/route/ui/route-page.tsx': `import { routeStore } from '../../../entities/guide';`,
    }),
    [],
  );
});

test('R4: an inline type import mixed with a value import is reported, a type-only one is not', () => {
  assert.deepEqual(
    rulesOf(
      findViolations({
        'frontend/src/app/boot/start.ts': `import { type Exercise, diagnose } from '../../entities/exercise';`,
      }),
    ),
    ['R4'],
  );
  assert.deepEqual(
    findViolations({
      'frontend/src/app/routes/page-entries.tsx': `
        import type { Exercise } from '../../entities/exercise';
        import { type GuideData } from '../../entities/guide';`,
    }),
    [],
  );
});

test('R4: a spec and an @x entry are not reported', () => {
  assert.deepEqual(
    findViolations({
      'frontend/src/entities/guide/model/route-store.spec.ts': `import { routeStore } from '..';`,
      'frontend/src/entities/exercise/@x/systems-workshop.ts': `export { hasPassingEvidence } from '../model/evidence';`,
      'frontend/src/app/engine-init-order.spec.ts': `import { campaignEngine } from '../entities/campaign';`,
    }),
    [],
  );
});

const PROGRESS_BACKUP_ASSEMBLY = 'frontend/src/app/progress-backup/app-progress-backup.ts';

test('R4: the progress backup assembly may import the guide, campaign and systems-workshop indexes', () => {
  assert.deepEqual(
    findViolations({
      [PROGRESS_BACKUP_ASSEMBLY]: `
        import { campaignEngine } from '../../entities/campaign';
        import { routeStore } from '../../entities/guide';
        import { systemsEngine } from '../../entities/systems-workshop';`,
    }),
    [],
  );
});

test('R4: the assembly may not import the exercise index', () => {
  const violations = findViolations({
    [PROGRESS_BACKUP_ASSEMBLY]: `import { labStore } from '../../entities/exercise';`,
  });
  assert.deepEqual(rulesOf(violations), ['R4']);
  assert.match(violations[0], /entities\/exercise/);
});

test('R4: another app file next to the assembly is still reported for the same import', () => {
  const violations = findViolations({
    'frontend/src/app/progress-backup/progress-areas.ts': `import { routeStore } from '../../entities/guide';`,
  });
  assert.deepEqual(rulesOf(violations), ['R4']);
});

const FOUR_INDEXES = `
  import { campaignEngine } from '../../entities/campaign';
  import { labStore } from '../../entities/exercise';
  import { routeStore } from '../../entities/guide';
  import { systemsEngine } from '../../entities/systems-workshop';`;

test('R4: the assembly of D1c may import the four indexes', () => {
  assert.deepEqual(
    findViolations({
      'frontend/src/app/progress-sync/store-adapters.ts': FOUR_INDEXES,
      'frontend/src/app/progress-sync/app-progress-sync.ts': FOUR_INDEXES,
    }),
    [],
  );
});

test('R4: another file of app/progress-sync is still reported for the same imports', () => {
  const violations = findViolations({
    'frontend/src/app/progress-sync/progress-context.ts': FOUR_INDEXES,
  });
  assert.deepEqual(rulesOf(violations), ['R4', 'R4', 'R4', 'R4']);
});

test('R5: entities, features and shared that import the curriculum JSON are reported', () => {
  const importJson = `import curriculum from '../../../../build/curriculum.json';`;
  const violations = findViolations({
    'frontend/src/entities/guide/model/read-curriculum.ts': importJson,
    'frontend/src/features/search/model/read-curriculum.ts': importJson,
    'frontend/src/shared/lib/read-curriculum.ts': importJson,
  });
  assert.deepEqual(rulesOf(violations), ['R5', 'R5', 'R5']);
});

test('R6: page entries that import a model file of a slice are reported', () => {
  const violations = findViolations({
    'frontend/src/app/routes/page-entries.tsx': `import { campaignMissionContext } from '../../entities/campaign/model/mission-bridge';`,
  });
  assert.deepEqual(rulesOf(violations), ['R6']);
  assert.match(violations[0], /page-entries\.tsx/);
  assert.match(violations[0], /entities\/campaign\/model\/mission-bridge/);
});

test('R6: a module of app/ that imports a type from a slice model is reported', () => {
  const violations = findViolations({
    'frontend/src/app/routes/page-entries.tsx': `import type { LabState } from '../../entities/exercise/model/lab-store';`,
  });
  assert.deepEqual(rulesOf(violations), ['R6']);
});

test('R6: an @x entry of a slice imported from app/ is reported', () => {
  const violations = findViolations({
    'frontend/src/app/routes/page-engines.ts': `import { hasPassingEvidence } from '../../entities/exercise/@x/campaign';`,
  });
  assert.deepEqual(rulesOf(violations), ['R6']);
});

test('R6: the declared stateless entries and the slice entries themselves are not reported', () => {
  assert.deepEqual(
    findViolations({
      'frontend/src/app/routes/page-entries.tsx': `import { campaignLinkAccess } from '../../entities/campaign/bridge';`,
      'frontend/src/app/routes/project-kit.ts': `import { workshopMissionIds } from '../../entities/systems-workshop/bridge';`,
      'frontend/src/app/lab/lab-api.ts': `import { initialLabExplorerState } from '../../entities/exercise/explorers';`,
      'frontend/src/entities/campaign/bridge.ts': `export { campaignLinkAccess } from './model/mission-bridge';
import { campaignLinkAccess } from './model/mission-bridge';`,
    }),
    [],
  );
});

test('R5: an entity that imports app/content is reported, and only as R5', () => {
  const violations = findViolations({
    'frontend/src/entities/guide/model/route-source.ts': `import { getContent } from '../../../app/content';`,
  });
  assert.deepEqual(rulesOf(violations), ['R5']);
  assert.equal(
    violations[0],
    'R5 frontend/src/entities/guide/model/route-source.ts: imports app/content, and only app/ may read getContent()',
  );
});

test('R5: a page that imports app/content/content is reported', () => {
  const violations = findViolations({
    'frontend/src/pages/atlas/ui/AtlasContent.tsx': `import { getContent } from '../../../app/content/content';`,
  });
  assert.deepEqual(rulesOf(violations), ['R5']);
});

test('R5: a module of app/ may import app/content', () => {
  assert.deepEqual(
    findViolations({
      'frontend/src/app/routes/page-entries.tsx': `import { getContent } from '../content';`,
    }),
    [],
  );
});

test('the page entries may import the stateless entry and the URL grammar', () => {
  assert.deepEqual(
    findViolations({
      'frontend/src/app/routes/page-entries.tsx': `import { CODE_XP, PREDICTION_XP, campaignLinkAccess, campaignMissionContext, missionTypeLabel } from '../../entities/campaign/bridge';
import type { CampaignEngine } from '../../entities/campaign';
import type { ChallengeType } from '../../entities/exercise';
import { readLinkQuery, worldHref } from '../../shared/config/url-grammar';`,
    }),
    [],
  );
});

test('R6: page entries that import the selectors module are reported', () => {
  const violations = findViolations({
    'frontend/src/app/routes/page-entries.tsx': `import { missionTypeLabel } from '../../entities/campaign/model/selectors';`,
  });
  assert.deepEqual(rulesOf(violations), ['R6']);
});

test('R4: page entries that import a selector from the slice index are reported', () => {
  const violations = findViolations({
    'frontend/src/app/routes/page-entries.tsx': `import { missionTypeLabel } from '../../entities/campaign';`,
  });
  assert.deepEqual(rulesOf(violations), ['R4']);
});

test('R7: the start may only name the administration where it is downloaded, and its sheet', () => {
  assert.deepEqual(
    findViolations({
      'frontend/src/app/main.tsx': `import '../pages/admin/ui/admin.css';`,
      'frontend/src/app/account/use-admin-code.ts': `
        export type AdminCode = typeof import('../../pages/admin');
        const load = () => import('../../pages/admin');`,
      'frontend/src/app/account/AdminRoute.tsx': `import type { AdminSection } from '../../pages/admin';`,
      'frontend/src/pages/admin/index.ts': `export { default as AdminPage } from './ui/AdminPage';`,
    }),
    [],
  );
});

test('R7: any other way to reach the administration would bring it back to the start', () => {
  const violations = findViolations({
    'frontend/src/app/account/AdminRoute.tsx': `import { AdminPage } from '../../pages/admin';`,
    'frontend/src/app/routes/page-entries.tsx': `import SeriesChart from '../../pages/admin/ui/SeriesChart';`,
    'frontend/src/app/shell/charts.ts': `export { plotBars } from '../../pages/admin/model/bar-chart';`,
    'frontend/src/app/root/AppRoot.tsx': `const early = () => import('../../pages/admin');`,
    'frontend/src/pages/route/ui/RoutePage.tsx': `import { formatCount } from '../../admin/model/usage-format';`,
  });
  assert.deepEqual(rulesOf(violations), ['R7', 'R7', 'R7', 'R7', 'R7']);
});

function productionSources(): Record<string, string> {
  const sources: Record<string, string> = {};
  const frontend = path.join(repoRoot, 'frontend');
  for (const entry of fs.readdirSync(path.join(frontend, 'src'), { recursive: true })) {
    const relative = String(entry).split(path.sep).join('/');
    if (/\.tsx?$/.test(relative) && !/\.spec\.tsx?$/.test(relative)) {
      sources[`frontend/src/${relative}`] = readFrontend(`src/${relative}`);
    }
  }
  return sources;
}

function readFrontend(relative: string): string {
  return fs.readFileSync(path.join(repoRoot, 'frontend', relative), 'utf8');
}

const REAL_KEY_OWNERS: Record<string, string> = {
  'taller-learning-v1': 'frontend/src/entities/guide/model/route-store.ts',
  'taller-laboratorio-v1': 'frontend/src/entities/exercise/model/lab-store.ts',
  'taller-campaign-v1': 'frontend/src/entities/campaign/model/create-campaign-engine.ts',
  'taller-systems-v1': 'frontend/src/entities/systems-workshop/model/create-systems-engine.ts',
};

test('the real tree opens each key in exactly one file', () => {
  const sources = productionSources();
  for (const [key, owner] of Object.entries(REAL_KEY_OWNERS)) {
    const files = Object.keys(sources).filter((file) => sources[file].includes(key));
    assert.deepEqual(files, [owner]);
  }
});

test('the real tree has no violations', () => {
  const sources = productionSources();
  assert.ok(Object.keys(sources).length > 100);
  assert.deepEqual(findViolations(sources), []);
});

console.log(passed + ' seams-guard scenarios PASS.');
