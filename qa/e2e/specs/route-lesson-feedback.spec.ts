import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { urls } from '../lib/urls';

const RIGHT = 'Ese caso comprobó la propiedad expresada por el test.';
const feedbackNode = (page: Page) => page.locator('#quiz-feedback');

// A live region has to be in the page before its text: one that appears already written is not
// announced by every screen reader.
test.describe('the feedback of the lesson', () => {
  test('exists empty before an answer, as a polite status that takes no space', async ({
    shell,
    route,
    page,
  }) => {
    await shell.goto(urls.view('recorrido'));
    await route.startSession().click();
    await expect(route.lesson).toBeVisible();

    const feedback = feedbackNode(page);
    await expect(feedback).toBeAttached();
    await expect(feedback).toHaveAttribute('role', 'status');
    await expect(feedback).toHaveAttribute('aria-live', 'polite');
    await expect(feedback).toBeEmpty();
    expect((await feedback.boundingBox())?.height).toBe(0);
    expect(await feedback.evaluate((region) => getComputedStyle(region).margin)).toBe('0px');
  });

  test('shows the answer in the same region, without recreating it', async ({
    shell,
    route,
    page,
  }) => {
    await shell.goto(urls.view('recorrido'));
    await route.startSession().click();
    await expect(route.lesson).toBeVisible();
    const region = await feedbackNode(page).elementHandle();
    expect(region).not.toBeNull();

    await route.quizOption(RIGHT).click();

    await expect(feedbackNode(page)).toContainText('Bien pensado.');
    expect(await region?.evaluate((before) => before.isConnected)).toBe(true);
    expect((await feedbackNode(page).boundingBox())?.height).toBeGreaterThan(0);
  });
});
