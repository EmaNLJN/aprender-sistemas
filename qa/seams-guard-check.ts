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

const LEGACY_OWNERS: Record<string, string> = {
  'frontend/src/app/legacy/lab-api.ts': `import { labStore, exerciseCatalog } from '../../entities/exercise';`,
  'frontend/app.js': `import {\n  mergeRouteProgress,\n  routeStore,\n} from './src/entities/guide';`,
  'frontend/src/app/legacy/register-campaign-engine.ts': `import { campaignEngine, type CampaignEngine } from '../../entities/campaign';`,
  'frontend/src/app/legacy/register-systems-engine.ts': `import { systemsEngine, type SystemsEngine } from '../../entities/systems-workshop';`,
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

test('the four store owners, the legacy owners, an index, a spec and a clean file give no violations', () => {
  const sources = {
    ...STORE_FILES,
    ...LEGACY_OWNERS,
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

test('R3: an adapter that imports a factory is reported, but a re-export is not', () => {
  const violations = findViolations({
    ...INDEXES,
    'frontend/src/app/legacy/register-campaign-engine.ts': `
      import { createCampaignEngine } from '../../entities/campaign';
      export const engine = createCampaignEngine();`,
  });
  assert.deepEqual(rulesOf(violations), ['R3']);
  assert.match(violations[0], /register-campaign-engine\.ts/);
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

test('R4: a legacy view that imports a singleton of another owner is reported', () => {
  const violations = findViolations({
    ...LEGACY_OWNERS,
    'frontend/campaign.js': `import { routeStore } from './src/entities/guide';`,
  });
  assert.deepEqual(rulesOf(violations), ['R4']);
  assert.match(violations[0], /frontend\/campaign\.js/);
  assert.match(violations[0], /entities\/guide/);
});

test('R4: an adapter under app/legacy that imports a singleton of another owner is reported', () => {
  const violations = findViolations({
    'frontend/src/app/legacy/register-systems-engine.ts': `import { campaignEngine } from '../../entities/campaign';`,
  });
  assert.deepEqual(rulesOf(violations), ['R4']);
});

test('R4: any value import of a slice index outside its legacy owner is reported', () => {
  const violations = findViolations({
    ...LEGACY_OWNERS,
    'frontend/systems.js': `import { diagnose } from './src/entities/exercise';`,
  });
  assert.deepEqual(rulesOf(violations), ['R4']);
  assert.match(violations[0], /frontend\/systems\.js/);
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
      'frontend/src/app/legacy/register-atlas.ts': `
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

test('R6: a legacy view that imports a model file of a slice is reported', () => {
  const violations = findViolations({
    'frontend/campaign.js': `import { campaignMissionContext } from './src/entities/campaign/model/mission-bridge';`,
  });
  assert.deepEqual(rulesOf(violations), ['R6']);
  assert.match(violations[0], /frontend\/campaign\.js/);
  assert.match(violations[0], /\.\/src\/entities\/campaign\/model\/mission-bridge/);
});

test('R6: an adapter under app/legacy that imports a type from a slice model is reported', () => {
  const violations = findViolations({
    'frontend/src/app/legacy/register-x.ts': `import type { LabState } from '../../entities/exercise/model/lab-store';`,
  });
  assert.deepEqual(rulesOf(violations), ['R6']);
});

test('R6: an @x entry of a slice imported from a legacy source is reported', () => {
  const violations = findViolations({
    'frontend/app.js': `import { hasPassingEvidence } from './src/entities/exercise/@x/campaign';`,
  });
  assert.deepEqual(rulesOf(violations), ['R6']);
});

test('R6: the declared stateless entries and the slice entries themselves are not reported', () => {
  assert.deepEqual(
    findViolations({
      'frontend/campaign.js': `import { campaignLinkAccess } from './src/entities/campaign/bridge';`,
      'frontend/systems.js': `import { workshopMissionIds } from './src/entities/systems-workshop/bridge';`,
      'frontend/src/app/legacy/lab-api.ts': `import { initialLabExplorerState } from '../../entities/exercise/explorers';`,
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

test('R5: an adapter under app/legacy may import app/content', () => {
  assert.deepEqual(
    findViolations({
      'frontend/src/app/legacy/register-atlas.tsx': `import { getContent } from '../content';`,
    }),
    [],
  );
});

test('the campaign adapter may import the stateless entry and the URL grammar', () => {
  assert.deepEqual(
    findViolations({
      'frontend/src/app/legacy/register-campaign.tsx': `import { CODE_XP, PREDICTION_XP, campaignLinkAccess, campaignMissionContext, missionTypeLabel } from '../../entities/campaign/bridge';
import type { CampaignEngine } from '../../entities/campaign';
import type { ChallengeType } from '../../entities/exercise';
import { readLinkQuery, worldHref } from '../../shared/config/url-grammar';`,
    }),
    [],
  );
});

test('R6: the campaign adapter that imports the selectors module is reported', () => {
  const violations = findViolations({
    'frontend/src/app/legacy/register-campaign.tsx': `import { missionTypeLabel } from '../../entities/campaign/model/selectors';`,
  });
  assert.deepEqual(rulesOf(violations), ['R6']);
});

test('R4: the campaign adapter that imports a selector from the slice index is reported', () => {
  const violations = findViolations({
    'frontend/src/app/legacy/register-campaign.tsx': `import { missionTypeLabel } from '../../entities/campaign';`,
  });
  assert.deepEqual(rulesOf(violations), ['R4']);
});

function productionSources(): Record<string, string> {
  const sources: Record<string, string> = {};
  const frontend = path.join(repoRoot, 'frontend');
  for (const entry of fs.readdirSync(frontend)) {
    if (entry.endsWith('.js')) sources[`frontend/${entry}`] = readFrontend(entry);
  }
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
