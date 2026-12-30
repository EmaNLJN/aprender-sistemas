import { spawnSync } from 'node:child_process';
import path from 'node:path';

const webChecks = [
  'build-check.ts',
  'csp-guard-check.ts',
  'public-script-check.ts',
  'vite-proxy-check.ts',
  'seams-guard-check.ts',
  'content-tools-check.ts',
  'content-harness-check.ts',
  'content-exercises-check.ts',
  'content-records-check.ts',
  'content-guide-check.ts',
  'content-atlas-check.ts',
  'curriculum-meta-check.ts',
  'curriculum-ids-check.ts',
  'content-baseline-check.ts',
  'atlas-check.ts',
  'guide-content-check.ts',
  'content-check.ts',
  'challenge-oracle-check.ts',
  'exercise-evidence-check.ts',
  'lab-state-check.ts',
  'campaign-check.ts',
  'campaign-content-check.ts',
  'systems-check.ts',
  'systems-lowlevel-check.ts',
  'systems-infra-check.ts',
  'systems-play-check.ts',
  'systems-pc-check.ts',
  'project-kit-check.ts',
  'kernel-kit-check.ts',
  'shared-lib-check.ts',
  'route-progress-check.ts',
  'versioned-storage-check.ts',
  'nginx-api-blocks-check.ts',
  'nginx-headers-check.ts',
  'nginx-public-check.ts',
  'route-milestones-check.ts',
  'merge-fixture-check.ts',
  'import-cases-check.ts',
];

// The web image (frontend/Dockerfile) builds without backend/ in its context and without the
// openssl and git CLIs, so it runs with QA_CHECKS=web and skips the checks of the operations files.
const operationChecks = [
  'audit-summary-check.ts',
  'compose-runs-check.ts',
  'curriculum-audit-check.ts',
  'init-env-check.ts',
  'deploy-script-check.ts',
  'apply-grants-check.ts',
  'compose-mail-check.ts',
  'go-warm-cache-check.ts',
  'hold-connections-check.ts',
];

const checks = process.env.QA_CHECKS === 'web' ? webChecks : [...webChecks, ...operationChecks];

for (const check of checks) {
  const result = spawnSync(process.execPath, [path.join(import.meta.dirname, check)], {
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    console.error(`FAIL ${check} (exit ${result.status ?? result.signal})`);
    process.exit(result.status ?? 1);
  }
}

console.log(`${checks.length} checks passed.`);
