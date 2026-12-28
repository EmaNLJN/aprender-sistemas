import { expect, test } from '../fixtures';
import { RUST_02 } from '../lib/compiler-results';
import { computedStyle } from '../lib/computed-style';
import { urls } from '../lib/urls';

// The nine rules that legacy-map.md §7 lists as crossing sheets, and a tenth (R10) that the map leaves
// out. The values are what the CSS says today (the file and rule are named on each test); F2 moves
// the rules and the values must not change. The widths are the ones where a media query starts or
// stops matching.
const HEIGHT = 900;

test.describe('R4 · touch-action (styles.css, global)', () => {
  test('buttons, links, inputs, selects and summaries', async ({ shell, page }) => {
    await shell.goto(urls.view('biblioteca'));
    const touch = ['touch-action'];
    const manipulation = { 'touch-action': 'manipulation' };

    expect(await computedStyle(page.getByRole('button').first(), touch)).toEqual(manipulation);
    expect(await computedStyle(page.getByRole('link').first(), touch)).toEqual(manipulation);
    expect(await computedStyle(page.getByRole('searchbox'), touch)).toEqual(manipulation);
    expect(await computedStyle(page.getByRole('combobox').first(), touch)).toEqual(manipulation);
    expect(await computedStyle(page.locator('summary').first(), touch)).toEqual(manipulation);
    expect(await computedStyle(page.locator('main div').first(), touch)).toEqual({
      'touch-action': 'auto',
    });
  });
});

test.describe('R5 · .sr-only (styles.css)', () => {
  test('hides its text from the eye and keeps it for the reader', async ({ shell, page }) => {
    await shell.goto(urls.view('biblioteca'));

    expect(
      await computedStyle(page.locator('.sr-only'), [
        'position',
        'width',
        'height',
        'padding',
        'margin',
        'overflow',
        'clip',
        'white-space',
        'border-top-width',
      ]),
    ).toEqual({
      position: 'absolute',
      width: '1px',
      height: '1px',
      padding: '0px',
      margin: '-1px',
      overflow: 'hidden',
      clip: 'rect(0px, 0px, 0px, 0px)',
      'white-space': 'nowrap',
      'border-top-width': '0px',
    });
  });
});

test.describe('R6 · .lab-map-campaign (lab-map.css)', () => {
  for (const width of [981, 650]) {
    test(`in the lab map at ${width} px`, async ({ shell, page }) => {
      await page.setViewportSize({ width, height: HEIGHT });
      await shell.goto(urls.view('laboratorio'));

      expect(
        await computedStyle(page.locator('.lab-map-campaign'), [
          'display',
          'flex-wrap',
          'justify-content',
          'align-items',
          'padding',
          'border-radius',
          'background-color',
        ]),
      ).toEqual({
        display: 'flex',
        'flex-wrap': 'wrap',
        'justify-content': 'space-between',
        'align-items': 'center',
        padding: '24px 30px',
        'border-radius': '26px',
        'background-color': 'rgb(255, 241, 196)',
      });
    });
  }
});

test.describe('R7 · .quest-lab-context (exercise.css)', () => {
  for (const width of [981, 650]) {
    test(`in a campaign mission at ${width} px`, async ({ shell, page }) => {
      await page.setViewportSize({ width, height: HEIGHT });
      await shell.goto(urls.campaignMission('rust-world-1', 'rust-02'));

      expect(
        await computedStyle(page.locator('.quest-lab-context'), [
          'display',
          'flex-wrap',
          'gap',
          'justify-content',
          'padding',
          'border-radius',
          'margin',
          'font-size',
          'line-height',
          'background-color',
        ]),
      ).toEqual({
        display: 'flex',
        'flex-wrap': 'wrap',
        gap: '8px 16px',
        'justify-content': 'space-between',
        padding: '10px 20px',
        'border-radius': '20px',
        margin: '0px 0px 18px',
        'font-size': '15px',
        'line-height': '22.5px',
        'background-color': 'rgb(243, 240, 250)',
      });
      expect(
        await computedStyle(page.locator('.quest-lab-context a'), ['color', 'font-weight']),
      ).toEqual({ color: 'rgb(43, 37, 80)', 'font-weight': '700' });
    });
  }
});

test.describe('R9 · .sys-empty (systems.css)', () => {
  test('the empty state of the catalog', async ({ shell, systems, page }) => {
    await shell.goto(urls.workshop('rust'));
    await systems.search().fill('zzzz');
    await expect(systems.emptyCatalog()).toBeVisible();

    expect(
      await computedStyle(page.locator('.sys-empty'), [
        'text-align',
        'padding',
        'border-top-style',
        'border-top-left-radius',
      ]),
    ).toEqual({
      'text-align': 'center',
      padding: '40px 24px',
      'border-top-style': 'none',
      'border-top-left-radius': '26px',
    });
    expect(await computedStyle(page.locator('.sys-empty h2'), ['font-size'])).toEqual({
      'font-size': '22px',
    });
    expect(await computedStyle(page.locator('.sys-empty p'), ['font-size'])).toEqual({
      'font-size': '17px',
    });
  });
});

test.describe('R10 · .lab-map-lock (lab-map.css)', () => {
  test('the lock of a mission that is not open yet', async ({ shell, lab, page }) => {
    await shell.goto(urls.campaignMission('rust-world-1', 'rust-103'));
    await expect(lab.campaignLockHeading()).toBeVisible();

    expect(await computedStyle(page.locator('.lab-map-lock h1'), ['font-weight'])).toEqual({
      'font-weight': '800',
    });
    expect(
      await computedStyle(page.locator('.lab-map-lock ul'), [
        'margin',
        'border-radius',
        'background-color',
      ]),
    ).toEqual({
      margin: '24px 0px',
      'border-radius': '26px',
      'background-color': 'rgb(231, 221, 251)',
    });
  });
});

test.describe('reduced motion (styles.css)', () => {
  test.describe('when the student asks for it', () => {
    test.use({ reducedMotion: 'reduce' });

    test('transitions and smooth scrolling are off', async ({ shell, page }) => {
      await shell.goto(urls.view('campana'));

      expect(await computedStyle(page.locator('html'), ['scroll-behavior'])).toEqual({
        'scroll-behavior': 'auto',
      });
      expect(
        await computedStyle(page.locator('.button').first(), [
          'transition-property',
          'transition-duration',
        ]),
      ).toEqual({ 'transition-property': 'none', 'transition-duration': '0s' });
      expect(await computedStyle(page.locator('.world-node'), ['transition-property'])).toEqual({
        'transition-property': 'none',
      });
    });
  });

  test.describe('when the student does not', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('the page scrolls smoothly and the buttons and world nodes have their transitions', async ({
      shell,
      page,
    }) => {
      await shell.goto(urls.view('campana'));

      expect(await computedStyle(page.locator('html'), ['scroll-behavior'])).toEqual({
        'scroll-behavior': 'smooth',
      });
      expect(await computedStyle(page.locator('.button').first(), ['transition-property'])).toEqual(
        { 'transition-property': 'background' },
      );
      expect(
        await computedStyle(page.locator('.world-node').first(), ['transition-property']),
      ).toEqual({ 'transition-property': 'transform, box-shadow' });
    });
  });
});

test.describe('reduced motion and the run indicator (exercise.css)', () => {
  const rows: ['reduce' | 'no-preference', string][] = [
    ['reduce', 'none'],
    ['no-preference', 'lab-spin'],
  ];
  for (const [motion, animation] of rows) {
    test.describe(`with ${motion}`, () => {
      test.use({ reducedMotion: motion });

      test(`the spinner animation is ${animation}`, async ({ shell, lab, compiler, page }) => {
        await compiler.hold(RUST_02);
        await shell.goto(urls.exercise(RUST_02.id, 'code'));

        await lab.runCode();

        await expect(page.locator('.lab-spinner').first()).toBeVisible();
        expect(
          await computedStyle(page.locator('.lab-spinner').first(), ['animation-name']),
        ).toEqual({
          'animation-name': animation,
        });
      });
    });
  }
});
