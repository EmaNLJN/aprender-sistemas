import { describe, expect, it } from 'vitest';
import { createShellStage, type ShellStageSteps } from './shell-stage';

function recordingSteps(warnings: Record<string, string> = {}) {
  const log: string[] = [];
  const open = (store: string) => () => {
    log.push(`open ${store}`);
    return warnings[store] ?? '';
  };
  const steps: ShellStageSteps = {
    openLab: open('lab'),
    openRoute: open('route'),
    openCampaign: open('campaign'),
    openSystems: open('systems'),
    startNavigation: () => log.push('navigate'),
    notify: (message) => log.push(`notify ${message}`),
    watchSync: () => log.push('watch sync'),
  };
  return { log, steps };
}

describe('the shell stage', () => {
  it('is called shellStage', () => {
    expect(createShellStage(recordingSteps().steps).name).toBe('shellStage');
  });

  it('opens the stores, starts the navigation and then watches the synchronization', async () => {
    const { log, steps } = recordingSteps();

    await createShellStage(steps).run();

    expect(log).toEqual([
      'open lab',
      'open route',
      'open campaign',
      'open systems',
      'navigate',
      'watch sync',
    ]);
  });

  it('tells every load warning in one notice, once the page is on screen', async () => {
    const { log, steps } = recordingSteps({
      lab: 'Laboratorio.',
      route: 'Recorrido.',
      campaign: 'Campaña.',
      systems: 'Sistemas.',
    });

    await createShellStage(steps).run();

    expect(log.slice(4)).toEqual([
      'navigate',
      'notify Recorrido. · Campaña. · Sistemas. · Laboratorio.',
      'watch sync',
    ]);
  });

  it('leaves out of the notice the stores with nothing to warn about', async () => {
    const { log, steps } = recordingSteps({ campaign: 'Campaña.' });

    await createShellStage(steps).run();

    expect(log).toContain('notify Campaña.');
  });
});
