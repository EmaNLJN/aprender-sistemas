import { expect, test } from '../fixtures';
import { diyIds } from '../lib/built-curriculum';
import { curriculumIds } from '../lib/curriculum';
import { urls } from '../lib/urls';

for (const language of ['rust', 'go'] as const) {
  test(`DIY is a tab of its own in ${language}, and its exercises count from 01`, async ({
    shell,
    lab,
    page,
  }) => {
    const ids = diyIds(language);
    await shell.goto(urls.exercise(ids[0], 'learn'));
    await expect(page.locator('.lab-exercise-heading .eyebrow')).toContainText('Construilo vos');
    await shell.goto(urls.view('laboratorio'));
    await shell.languageButton(language).click();

    await lab.levelButton('DIY').click();

    await expect(lab.levelButton('DIY')).toHaveAttribute('aria-pressed', 'true');
    await expect(lab.filterStatus()).toHaveText(`${ids.length} desafíos visibles.`);
    await expect(lab.exerciseNodes()).toHaveCount(ids.length);
    await expect(lab.exerciseNodes().first()).toHaveText('01');
    await lab.exerciseNodes().first().click();
    await expect(lab.exerciseTitle()).toHaveText(curriculumIds.exercises[ids[0]].title);
  });
}
