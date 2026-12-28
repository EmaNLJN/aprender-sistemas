import { expect, test } from '../fixtures';
import { RUST_02 } from '../lib/compiler-results';
import { computedStyle } from '../lib/computed-style';
import { urls } from '../lib/urls';

// The nine rules that legacy-map.md §7 lists as crossing sheets, and a tenth (R10) that the map leaves
// out. The values are what the CSS says today (the file and rule are named on each test); F2 moves
// the rules and the values must not change. The widths are the ones where a media query starts or
// stops matching.
const HEIGHT = 900;

test.describe('R4 · touch-action (lab.css, global)', () => {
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

test.describe('R5 · .sr-only (lab.css)', () => {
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

test.describe('R6 · .quest-banner (campaign.css)', () => {
  const rows: [number, string, string][] = [
    [981, 'flex', '0px'],
    [650, 'block', '14px'],
  ];
  for (const [width, display, buttonMargin] of rows) {
    test(`in the lab map at ${width} px`, async ({ shell, page }) => {
      await page.setViewportSize({ width, height: HEIGHT });
      await shell.goto(urls.view('laboratorio'));

      expect(
        await computedStyle(page.locator('.quest-banner'), [
          'display',
          'justify-content',
          'align-items',
          'gap',
          'padding',
          'border-radius',
          'margin',
        ]),
      ).toEqual({
        display,
        'justify-content': 'space-between',
        'align-items': 'center',
        gap: '20px',
        padding: '20px 24px',
        'border-radius': '6px',
        margin: '25px 0px',
      });
      expect(
        await computedStyle(page.locator('.quest-banner .button'), ['flex-shrink', 'margin-top']),
      ).toEqual({ 'flex-shrink': '0', 'margin-top': buttonMargin });
    });
  }
});

test.describe('R7 · .quest-lab-context (campaign.css)', () => {
  const rows: [number, string, string, string][] = [
    [981, '13px', '10px', '18px'],
    [650, '8px', '9px', '16.2px'],
  ];
  for (const [width, gap, fontSize, lineHeight] of rows) {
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
        gap,
        'justify-content': 'space-between',
        padding: '14px 17px',
        'border-radius': '5px',
        margin: '0px 0px 20px',
        'font-size': fontSize,
        'line-height': lineHeight,
        'background-color': 'rgb(232, 236, 223)',
      });
      expect(
        await computedStyle(page.locator('.quest-lab-context a'), ['color', 'font-weight']),
      ).toEqual({ color: 'rgb(172, 72, 41)', 'font-weight': '600' });
    });
  }
});

test.describe('R9 · .lab-empty (lab.css, used by Systems)', () => {
  test('the empty state of the catalog', async ({ shell, systems, page }) => {
    await shell.goto(urls.workshop('rust'));
    await systems.search().fill('zzzz');
    await expect(systems.emptyCatalog()).toBeVisible();

    expect(
      await computedStyle(page.locator('.lab-empty'), [
        'grid-column-start',
        'grid-column-end',
        'text-align',
        'padding',
        'border-top-style',
        'border-top-width',
        'border-top-left-radius',
      ]),
    ).toEqual({
      'grid-column-start': '1',
      'grid-column-end': '-1',
      'text-align': 'center',
      padding: '40px',
      'border-top-style': 'dashed',
      'border-top-width': '1px',
      'border-top-left-radius': '5px',
    });
    expect(await computedStyle(page.locator('.lab-empty h2'), ['font-size'])).toEqual({
      'font-size': '23px',
    });
    expect(await computedStyle(page.locator('.lab-empty p'), ['font-size'])).toEqual({
      'font-size': '12px',
    });
  });
});

test.describe('R10 · .quest-direct-lock (campaign.css, drawn inside the lab)', () => {
  // legacy-map.md §7 leaves this rule out: campaign.css styles it and the lab draws it. Deleting
  // campaign.css (F6) before the lab drops the lock bridge (F7) would unstyle it without any notice.
  test('the lock of a mission that is not open yet', async ({ shell, lab, page }) => {
    await shell.goto(urls.campaignMission('rust-world-1', 'rust-103'));
    await expect(lab.campaignLockHeading()).toBeVisible();

    expect(
      await computedStyle(page.locator('.quest-direct-lock h1'), [
        'font-size',
        'letter-spacing',
        'line-height',
      ]),
    ).toEqual({ 'font-size': '40px', 'letter-spacing': '-1.4px', 'line-height': '44px' });
    expect(
      await computedStyle(page.locator('.quest-direct-lock h1 em'), [
        'font-family',
        'font-weight',
        'color',
      ]),
    ).toEqual({
      'font-family': 'Georgia, "Times New Roman", serif',
      'font-weight': '400',
      color: 'rgb(172, 72, 41)',
    });
    for (const text of ['p', 'li']) {
      expect(
        await computedStyle(page.locator(`.quest-direct-lock ${text}`), [
          'font-size',
          'line-height',
        ]),
      ).toEqual({ 'font-size': '13px', 'line-height': '24.7px' });
    }
    expect(await computedStyle(page.locator('.quest-direct-lock ul'), ['margin'])).toEqual({
      margin: '25px 0px',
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

test.describe('reduced motion and the run indicator (lab.css)', () => {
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
