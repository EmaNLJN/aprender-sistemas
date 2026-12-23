import { expect, test } from '../fixtures';
import { urls } from '../lib/urls';

// The focus of the packet controls that only quest-explorers-check saw (spec 021, FR-063).
test.describe('the packet explorer (go-106)', () => {
  test('a payload size clears the alterations and keeps the focus on its button', async ({
    shell,
    lab,
  }) => {
    await shell.goto(urls.exercise('go-106', 'learn'));
    await lab.explorerButton('Alternar b0 del primer byte').click();

    await lab.explorerButton('260 bytes').click();

    await expect(lab.packetVerdict()).toContainText(
      'Pasa las comprobaciones representadas en este modelo.',
    );
    await expect(lab.questExplorer()).toContainText('01 04');
    await expect(lab.explorerButton('260 bytes')).toBeFocused();
  });

  test('«Restaurar paquete» leaves a valid packet and keeps the focus on its button', async ({
    shell,
    lab,
  }) => {
    await shell.goto(urls.exercise('go-106', 'learn'));
    await lab.explorerButton('Alternar b0 de la longitud').click();

    await lab.explorerButton('Restaurar paquete').click();

    await expect(lab.packetVerdict()).toContainText(
      'Pasa las comprobaciones representadas en este modelo.',
    );
    await expect(lab.explorerButton('Restaurar paquete')).toBeFocused();
  });
});
