import type { BootStage } from './run-boot';

export interface ShellStageSteps {
  openLab(): string;
  openRoute(): string;
  openCampaign(): string;
  openSystems(): string;
  startNavigation(): void;
  notify(message: string): void;
  watchSync(): void;
}

export function createShellStage(steps: ShellStageSteps): BootStage {
  return {
    name: 'shellStage',
    async run() {
      const lab = steps.openLab();
      const route = steps.openRoute();
      const campaign = steps.openCampaign();
      const systems = steps.openSystems();
      steps.startNavigation();
      const notices = [route, campaign, systems, lab].filter((notice) => notice !== '');
      if (notices.length > 0) steps.notify(notices.join(' · '));
      steps.watchSync();
    },
  };
}
