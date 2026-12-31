import { expect, test, type Page } from '@playwright/test';
import { Sim, type Match } from '../../src/sim.ts';
import {
  FRAME,
  open,
  overlaps,
  putCrate,
  putGarrison,
  run,
  runUndrawn,
  snap,
  type Scene,
} from './harness.ts';

const MOUSE = { width: 1280, height: 720 };
const UPRIGHT = { width: 390, height: 844 };
const SIDEWAYS = { width: 844, height: 390 };
const SMALL = { width: 320, height: 568 };
const PICTURES = process.env.GUIDE_PICTURES;
const HOME_CAMERA = { x: 0, z: 70, h: 42 };
const ALL_LESSONS = ['select', 'capture', 'truck', 'garrison', 'rally'];

interface Arrow {
  x: number;
  y: number;
  angle: number;
}
type Gesture = 'mouse' | 'touch';

const guide = (page: Page) => page.locator('#guide');
const ring = (page: Page) => page.locator('#guide-ring');
const words = async (page: Page) =>
  (await guide(page).innerText({ timeout: 2000 })).split('Lewati')[0].trim();
const watchFieldArrow = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { fieldArrow: Arrow | null };
    w.fieldArrow = null;
    const P = CanvasRenderingContext2D.prototype;
    const { fill, clearRect } = P;
    P.clearRect = function forget(...box) {
      if (this.canvas.id === 'ov') w.fieldArrow = null;
      clearRect.apply(this, box);
    };
    P.fill = function record(this: CanvasRenderingContext2D, ...args: unknown[]) {
      const { a, b, e, f } = this.getTransform();
      if (this.canvas.id === 'ov' && this.fillStyle === '#ffcf3a' && this.lineWidth === 2) {
        const density = Math.hypot(a, b);
        w.fieldArrow = { x: e / density, y: f / density, angle: Math.atan2(b, a) };
      }
      (fill as (...rest: unknown[]) => void).apply(this, args);
    };
  });
const fieldArrow = (page: Page) =>
  page.evaluate(() => (window as unknown as { fieldArrow: Arrow | null }).fieldArrow);
const PIXELS_FROM_ARROW_TO_MARK = 54;
const ARROW_HALF_PIXELS = 15;
const pointedAt = ({ x, y, angle }: Arrow) => ({
  x: x + Math.cos(angle) * PIXELS_FROM_ARROW_TO_MARK,
  y: y + Math.sin(angle) * PIXELS_FROM_ARROW_TO_MARK,
});

async function press(page: Page, gesture: Gesture, x: number, y: number, isOrder = false) {
  if (gesture === 'touch') await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y, { button: isOrder ? 'right' : 'left' });
}
async function dragAgainstArrow(page: Page) {
  const { angle } = (await fieldArrow(page))!;
  const { width, height } = page.viewportSize()!;
  const start = { x: width * 0.4, y: height * 0.45 };
  const reach = height * 0.25;
  const client = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', share: number) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        type === 'touchEnd'
          ? []
          : [
              {
                x: start.x - Math.cos(angle) * reach * share,
                y: start.y - Math.sin(angle) * reach * share,
              },
            ],
    });
  await send('touchStart', 0);
  for (const share of [0.33, 0.66, 1]) await send('touchMove', share);
  await send('touchEnd', 0);
}
async function moveCamera(page: Page, gesture: Gesture) {
  if (gesture === 'touch') {
    await dragAgainstArrow(page);
    return;
  }
  await page.keyboard.down('w');
  await run(page, 8);
  await page.keyboard.up('w');
}
async function pressRing(page: Page, gesture: Gesture) {
  const box = (await ring(page).boundingBox())!;
  await press(page, gesture, box.x + box.width / 2, box.y + box.height / 2);
}
async function obey(page: Page, gesture: Gesture) {
  const said = await words(page);
  if (/^Tunggu/.test(said)) {
    await runUndrawn(page, 1.5, FRAME);
    await run(page, 1);
    return said;
  }
  if (await ring(page).isVisible()) await pressRing(page, gesture);
  else if (/^(Geser|Seret)/.test(said)) await moveCamera(page, gesture);
  else {
    const { x, y } = pointedAt((await fieldArrow(page))!);
    await press(page, gesture, x, y, said.startsWith('Klik kanan'));
  }
  await run(page, 4);
  return said;
}
async function pressMainKey(page: Page) {
  const isTouch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  await (isTouch ? page.tap('#b1') : page.click('#b1'));
}
async function startByMenu(page: Page) {
  await watchFieldArrow(page);
  const errors = await open(page, 'low');
  for (let screen = 0; screen < 4; screen++) await pressMainKey(page);
  await run(page, 4);
  return errors;
}
async function resumeMatch(page: Page, scene: Partial<Scene>) {
  await watchFieldArrow(page);
  const G = scene.G ?? Sim.newGame(5, 'easy', true);
  const errors = await open(page, 'low', { cam: HOME_CAMERA, step: 0, ...scene, G });
  await pressMainKey(page);
  await run(page, 4);
  return errors;
}
const learnedBefore = (lesson: string) => ALL_LESSONS.slice(0, ALL_LESSONS.indexOf(lesson));

async function followToTheEnd(page: Page, gesture: Gesture, name: string) {
  const errors = await startByMenu(page);
  const said: string[] = [];
  const MOST_ACTIONS = 90;
  for (let i = 0; i < MOST_ACTIONS && (await page.locator('#skip').isVisible()); i++) {
    const now = await words(page);
    if (said.at(-1) !== now) {
      said.push(now);
      const { G } = await snap(page);
      expect(G.hold).toBe(G.garrisons.length ? 0 : 1);
      if (PICTURES)
        await page.screenshot({
          path: `${PICTURES}/${name}-${`${said.length}`.padStart(2, '0')}.png`,
        });
      expect(await overlaps(page, ['guide', 'system', 'rail', 'dock'])).toEqual([]);
    }
    await obey(page, gesture);
  }
  await expect(page.locator('#skip')).toHaveCount(0);
  const { G } = await snap(page);
  expect(Sim.rallyPoint(G, 0)?.sector).toBe(1);
  expect(errors).toEqual([]);
  await expect(page.locator('#goal')).toBeVisible();
  return said;
}
const wordsFor = (gesture: Gesture) => {
  const verb = gesture === 'mouse' ? 'Klik' : 'Ketuk';
  return [
    `${verb} regu infanterimu.`,
    gesture === 'mouse'
      ? 'Geser kamera ke arah panah dengan tombol W, A, S, D.'
      : 'Seret layar sampai titik yang ditunjuk panah terlihat.',
    `${gesture === 'mouse' ? 'Klik kanan' : 'Ketuk'} titik yang ditunjuk panah untuk merebutnya.`,
    'Tunggu regumu merebut titik ini.',
    `${verb} sektor 2 di peta untuk mengirim truk ke sana.`,
    'Tekan Truk untuk mengirim peti ke sini.',
    'Tunggu truk menurunkan peti di sektor 2.',
    `${verb} sektor 2 di peta untuk membangun garnisun dari petinya.`,
    'Tekan Bangun supaya infanterimu mulai bekerja.',
    'Tunggu infanterimu membangun garnisun di sini.',
    `${verb} sektor 2 di peta untuk memasang titik kumpul.`,
    'Tekan Titik kumpul supaya regu baru tiba di sini.',
  ];
};

test.describe('mouse', () => {
  test.use({ viewport: MOUSE });
  test('following only the arrow and the sentence finishes the guide', async ({ page }) => {
    expect(await followToTheEnd(page, 'mouse', 'laptop')).toEqual(wordsFor('mouse'));
  });
  test('L skips the guide, and the enemy starts', async ({ page }) => {
    await startByMenu(page);
    expect((await snap(page)).G.hold).toBe(1);
    await page.keyboard.press('l');
    await run(page, 4);
    await expect(guide(page)).toHaveCount(0);
    await expect(page.locator('#msg')).toContainText('Musuh mulai bergerak');
    await runUndrawn(page, 5, FRAME);
    const { G } = await snap(page);
    expect(G.hold).toBe(0);
    expect(G.left).toBeLessThan(1200);
    expect(G.units.some(({ s, path }) => s && path.length)).toBe(true);
  });
  test('Tab and Enter reach the same way out', async ({ page }) => {
    await startByMenu(page);
    await page.locator('#skip').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#skip')).toHaveCount(0);
    expect((await snap(page)).G.hold).toBe(0);
  });
  test('shortcuts finish the lessons without the panels', async ({ page }) => {
    await resumeMatch(page, {});
    await page.keyboard.press('q');
    await run(page, 2);
    expect(await words(page)).toContain('Geser kamera');
    await page.keyboard.press('z');
    await run(page, 2);
    expect(await words(page)).toBe('Tunggu regumu merebut titik ini.');
    await page.keyboard.press('t');
    await page.keyboard.press('t');
    await run(page, 2);
    await runUndrawn(page, 40, FRAME);
    await page.keyboard.press('v');
    await runUndrawn(page, 25, FRAME);
    await run(page, 2);
    await expect(page.locator('#skip')).toBeVisible();
    expect(await words(page)).toContain('titik kumpul');
    await page.keyboard.press('k');
    await run(page, 4);
    await expect(page.locator('#skip')).toHaveCount(0);
  });
});

test.describe('phone', () => {
  test.use({ viewport: UPRIGHT, hasTouch: true, isMobile: true });
  test('following only the arrow and the sentence finishes the guide', async ({ page }) => {
    expect(await followToTheEnd(page, 'touch', 'upright')).toEqual(wordsFor('touch'));
  });
  test('Lewati panduan is a target for a finger', async ({ page }) => {
    await startByMenu(page);
    expect((await page.locator('#skip').boundingBox())!.height).toBeGreaterThanOrEqual(43);
    await page.locator('#skip').tap();
    await run(page, 2);
    await expect(guide(page)).toHaveCount(0);
    expect((await snap(page)).G.hold).toBe(0);
  });
  test('Peta komando finishes a lesson, and the arrow goes along', async ({ page }) => {
    const learned = learnedBefore('truck');
    await resumeMatch(page, { learned });
    await page.locator('#map-open').tap();
    await run(page, 4);
    await expect(page.locator('#map-hint')).toContainText('Ketuk sektor 2 di peta');
    if (PICTURES) await page.screenshot({ path: `${PICTURES}/map-1.png` });
    await pressRing(page, 'touch');
    await run(page, 4);
    await expect(page.locator('#map-orders')).toContainText('Tekan Truk');
    if (PICTURES) await page.screenshot({ path: `${PICTURES}/map-2.png` });
    await pressRing(page, 'touch');
    await run(page, 4);
    expect((await snap(page)).G.trucks[0].sector).toBe(1);
    await expect(page.locator('#map-orders')).toContainText('Tutup peta ini untuk lanjut.');
    if (PICTURES) await page.screenshot({ path: `${PICTURES}/map-3.png` });
    await pressRing(page, 'touch');
    await run(page, 4);
    await expect(page.locator('#command-map')).toHaveCount(0);
    expect(await words(page)).toBe('Tunggu truk menurunkan peti di sektor 2.');
  });
  for (const place of ['HUD', 'Peta komando'])
    test(`Droping from the ${place} replaces the truck`, async ({ page }) => {
      await resumeMatch(page, { learned: learnedBefore('truck') });
      if (place === 'Peta komando') {
        await page.locator('#map-open').tap();
        await run(page, 4);
      }
      await pressRing(page, 'touch');
      await run(page, 4);
      expect(await overlaps(page, ['truck-send', 'drop-call'])).toEqual([]);
      const [key, box] = await Promise.all([
        page.locator('#truck-send').boundingBox(),
        ring(page).boundingBox(),
      ]);
      expect(Math.abs(box!.x + box!.width / 2 - key!.x - key!.width / 2)).toBeLessThan(2);
      await page.locator('#drop-call').tap();
      await run(page, 4);
      if (place === 'Peta komando') {
        await expect(page.locator('#map-orders')).toContainText('Tutup peta ini untuk lanjut.');
        await pressRing(page, 'touch');
        await run(page, 4);
      }
      expect(await words(page)).toBe('Tunggu peti mendarat di sektor 2.');
      if (PICTURES) await page.screenshot({ path: `${PICTURES}/drop.png` });
      const arrow = (await fieldArrow(page))!;
      const news = (await page.locator('#msg').boundingBox())!;
      const isBelowNews = arrow.y - ARROW_HALF_PIXELS >= news.y + news.height;
      const isRightOfNews = arrow.x - ARROW_HALF_PIXELS >= news.x + news.width;
      expect(isBelowNews || isRightOfNews).toBe(true);
      const { G } = await snap(page);
      expect([G.drops.length, G.trucks[0].sector, G.hold]).toEqual([1, -1, 1]);
      await runUndrawn(page, 11, FRAME);
      await run(page, 4);
      expect(await words(page)).toContain('membangun garnisun dari petinya');
    });
  test('the enemy sleeps on when the garrison comes before the first strongpoint', async ({
    page,
  }) => {
    const G = Sim.newGame(5, 'easy', true);
    putGarrison(G, 1);
    await resumeMatch(page, { G });
    await runUndrawn(page, 5, FRAME);
    await run(page, 4);
    expect((await snap(page)).G.hold).toBe(1);
    expect(await words(page)).toBe('Ketuk regu infanterimu.');
  });
  test('the guide can be skipped on Peta komando', async ({ page }) => {
    await resumeMatch(page, { learned: learnedBefore('truck') });
    await page.locator('#map-open').tap();
    await run(page, 4);
    const { x, y, height } = (await page.locator('#map-skip').boundingBox())!;
    await page.touchscreen.tap(x + 10, y + height + 5);
    await run(page, 4);
    await expect(page.locator('#map-skip')).toHaveCount(0);
    await expect(page.locator('#command-map')).toBeVisible();
    expect((await snap(page)).G.hold).toBe(0);
  });
  test('the arrow leaves the pause menu alone', async ({ page }) => {
    await resumeMatch(page, { learned: learnedBefore('truck') });
    await expect(ring(page)).toBeVisible();
    await page.locator('#pause').tap();
    await run(page, 2);
    await expect(ring(page)).toHaveCount(0);
    await expect(page.locator('#guide-arrow')).toHaveCount(0);
  });
  test('the player without infantry is led to the shop', async ({ page }) => {
    const G = Sim.newGame(5, 'easy', true);
    G.units = G.units.filter(({ s }) => s);
    await resumeMatch(page, { G });
    expect(await words(page)).toBe('Tekan Beli untuk menambah infanteri.');
    await pressRing(page, 'touch');
    await run(page, 4);
    expect(await words(page)).toBe('Tekan Infanteri untuk membelinya.');
    if (PICTURES) await page.screenshot({ path: `${PICTURES}/shop.png` });
    await pressRing(page, 'touch');
    await run(page, 4);
    expect(await words(page)).toBe('Tunggu infanterimu tiba.');
    await runUndrawn(page, 6, FRAME);
    await run(page, 4);
    expect(await words(page)).toBe('Ketuk regu infanterimu.');
  });
});

test.describe('phone held sideways', () => {
  test.use({ viewport: SIDEWAYS, hasTouch: true, isMobile: true });
  test('following only the arrow and the sentence finishes the guide', async ({ page }) => {
    expect(await followToTheEnd(page, 'touch', 'sideways')).toEqual(wordsFor('touch'));
  });
});

const learningAt = (lesson: string, prepare: (G: Match) => void = () => {}) => {
  const G = Sim.newGame(5, 'easy', true);
  prepare(G);
  return { G, learned: learnedBefore(lesson) };
};
for (const [name, viewport] of Object.entries({ MOUSE, UPRIGHT, SIDEWAYS, SMALL }))
  test.describe(`arrow, ${name.toLowerCase()}`, () => {
    const isTouch = name !== 'MOUSE';
    test.use({ viewport, hasTouch: isTouch, isMobile: isTouch });
    test('it touches neither its target nor the guide', async ({ page }) => {
      const scenes = [
        learningAt('truck'),
        learningAt('garrison', (G) => putCrate(G, 1)),
        learningAt('rally', (G) => putGarrison(G, 1)),
      ];
      const [first] = scenes;
      await resumeMatch(page, first);
      const check = async () => {
        expect(await overlaps(page, ['guide-arrow', 'guide', 'rail', 'dock'])).toEqual([]);
        expect(await overlaps(page, ['guide-arrow', 'guide-ring'])).toEqual([]);
        await expect(page.locator('#guide-arrow')).toBeVisible();
      };
      await check();
      await pressRing(page, isTouch ? 'touch' : 'mouse');
      await run(page, 4);
      expect(await words(page)).toContain('Tekan Truk');
      expect(await overlaps(page, ['guide-arrow', 'supply'])).toEqual([]);
      await check();
      await page.locator('#cards [data-u]').first().click();
      await run(page, 4);
      await check();
      await pressRing(page, isTouch ? 'touch' : 'mouse');
      await run(page, 4);
      expect(await overlaps(page, ['guide-arrow', 'supply'])).toEqual([]);
      await check();
    });
  });

test.describe('saved matches', () => {
  test.use({ viewport: UPRIGHT, hasTouch: true, isMobile: true });
  test('a match continues at its own lesson, with the enemy still waiting', async ({ page }) => {
    await resumeMatch(
      page,
      learningAt('garrison', (G) => putCrate(G, 1)),
    );
    expect(await words(page)).toContain('membangun garnisun');
    expect((await snap(page)).G.hold).toBe(1);
    expect((await snap(page)) as unknown as { learned: string[] }).toMatchObject({
      learned: learnedBefore('garrison'),
    });
  });
  test('a match saved during the old guide goes on with the new one', async ({ page }) => {
    const oldStep = 5;
    await resumeMatch(page, { step: oldStep });
    expect(await words(page)).toBe('Ketuk regu infanterimu.');
  });
});
