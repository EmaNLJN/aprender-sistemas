import type { BootStage } from './run-boot';

// qa/load-order-check.ts reads this list: one `() => import('…'),` per line, in evaluation order.
const LEGACY_MODULES: readonly (() => Promise<unknown>)[] = [
  () => import('../legacy/register-catalogs'),
  () => import('../legacy/register-systems-lowlevel'),
  () => import('../legacy/register-systems-infra'),
  () => import('../legacy/register-systems-play'),
  () => import('../legacy/register-systems-pc'),
  () => import('../legacy/register-lab'),
  () => import('../legacy/register-atlas'),
  () => import('../legacy/register-method-page'),
  () => import('../legacy/register-route'),
  () => import('../legacy/register-library'),
  () => import('../legacy/register-project-page'),
  () => import('../legacy/register-campaign-engine'),
  () => import('../legacy/register-campaign'),
  () => import('../legacy/register-systems-engine'),
  () => import('../legacy/register-project-kit'),
  () => import('../legacy/register-systems'),
  () => import('../../../app.js'),
];

export const legacyViews: BootStage = {
  name: 'legacyViews',
  async run() {
    for (const load of LEGACY_MODULES) await load();
    const { appProgressBackup } = await import('../progress-backup/app-progress-backup');
    const progressBackup = appProgressBackup();
    const { startApp } = await import('../../../app.js');
    startApp(progressBackup);
  },
};
