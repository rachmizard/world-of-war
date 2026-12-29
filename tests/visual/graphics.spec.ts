import { expect, test, type Page } from '@playwright/test';
import type { Match } from '../../src/sim.ts';
import { open, run, runUndrawn, state, type Graphics } from './harness.ts';

type TierName = 'Ringan' | 'Sedang' | 'Tinggi';
type FrameMs = (tier: TierName, pictureWidth: number) => number;

const FULL_WIDTH = 320;
const COMPUTER_SCREEN = { width: 1280, height: 800 };
const SMOOTH_FRAME_MS = 17;
const CAPPED_AT_30_FPS_MS = 33.3;
const QUIET_FIELD = state(7919, 4);
const FIREFIGHT = state(424242, 345);

const smooth: FrameMs = () => SMOOTH_FRAME_MS;
const cappedAt30: FrameMs = () => CAPPED_AT_30_FPS_MS;
const iphone17Pro: FrameMs = (tier) => ({ Tinggi: 44, Sedang: 35, Ringan: 17 })[tier];
const verySlowPhone: FrameMs = (tier, width) =>
  ({ Tinggi: 100, Sedang: 80, Ringan: (50 * width) / FULL_WIDTH })[tier];

const heading = (page: Page) => page.getByRole('heading', { name: /^Grafis/ });
const tierShown = async (page: Page) =>
  (await heading(page).innerText()).match(/Ringan|Sedang|Tinggi/)?.[0] as TierName;
const pictureWidth = (page: Page) =>
  page.locator('#gl').evaluate((canvas: HTMLCanvasElement) => canvas.width);

async function readSettings(page: Page) {
  await page.getByRole('button', { name: 'Pengaturan', exact: true }).click();
  await runUndrawn(page, 1.5, SMOOTH_FRAME_MS);
}
async function visit(page: Page, match: Match = QUIET_FIELD, graphics: Graphics = 'auto') {
  const errors = await open(page, graphics, { G: match, cam: { x: 0, z: 10, h: 40 } });
  await readSettings(page);
  return errors;
}
async function visitAgain(page: Page) {
  await page.reload();
  await run(page, 2);
  await readSettings(page);
}
async function pass(page: Page, seconds: number, frameMs: FrameMs) {
  const SLICE_SECONDS = 0.5;
  const tiers = [await tierShown(page)];
  for (let passed = 0; passed < seconds; passed += SLICE_SECONDS) {
    const tier = tiers.at(-1)!;
    await runUndrawn(page, SLICE_SECONDS, frameMs(tier, await pictureWidth(page)));
    const next = await tierShown(page);
    if (next !== tier) tiers.push(next);
  }
  return tiers;
}
async function haveOneLongFrame(page: Page) {
  const LONG_FRAME_SECONDS = 1.2;
  await runUndrawn(page, LONG_FRAME_SECONDS, LONG_FRAME_SECONDS * 1000);
}

test.describe('Otomatis on a phone', () => {
  test.use({ viewport: { width: FULL_WIDTH, height: 300 }, deviceScaleFactor: 2 });

  test('leaves a tier that stays at 28 fps, and the next visit forgets it', async ({ page }) => {
    const errors = await visit(page);
    expect(await pass(page, 15, iphone17Pro)).toEqual(['Sedang', 'Ringan']);
    await visitAgain(page);
    expect(await tierShown(page)).toBe('Sedang');
    expect(errors).toEqual([]);
  });

  test('waits much longer after a failed step up', async ({ page }) => {
    await visit(page);
    await pass(page, 15, iphone17Pro);
    expect(await pass(page, 40, iphone17Pro)).toEqual(['Ringan', 'Sedang', 'Ringan']);
    expect(await pass(page, 100, iphone17Pro)).toEqual(['Ringan']);
    await visitAgain(page);
    expect(await tierShown(page)).toBe('Ringan');
  });

  test('recovers a remembered lower tier, also for the next visit', async ({ page }) => {
    await visit(page);
    await page.evaluate(() => localStorage.setItem('wow.auto', '"low"'));
    await visitAgain(page);
    expect(await pass(page, 130, smooth)).toEqual(['Ringan', 'Sedang']);
    await pass(page, 125, smooth);
    await visitAgain(page);
    expect(await tierShown(page)).toBe('Sedang');
  });

  test('does not go down for one long frame', async ({ page }) => {
    await visit(page);
    await pass(page, 5, smooth);
    await haveOneLongFrame(page);
    expect(await pass(page, 5, smooth)).toEqual(['Sedang']);
  });

  test('keeps its tier under a 30 fps cap, until the cap ends', async ({ page }) => {
    await visit(page);
    expect(await pass(page, 20, cappedAt30)).toEqual(['Sedang', 'Ringan', 'Sedang']);
    expect(await pass(page, 60, cappedAt30)).toEqual(['Sedang']);
    expect(await pass(page, 80, iphone17Pro)).toEqual(['Sedang', 'Ringan']);
  });

  test('does not go up during a crowded fight', async ({ page }) => {
    await visit(page, FIREFIGHT);
    await pass(page, 15, iphone17Pro);
    expect(await pass(page, 45, smooth)).toEqual(['Ringan']);
  });
});

test.describe('Otomatis on a computer', () => {
  test.use({
    viewport: { width: FULL_WIDTH, height: 300 },
    screen: COMPUTER_SCREEN,
    deviceScaleFactor: 2,
  });

  test('goes back up one tier at a time', async ({ page }) => {
    await visit(page);
    expect(await pass(page, 20, iphone17Pro)).toEqual(['Tinggi', 'Sedang', 'Ringan']);
    while ((await tierShown(page)) === 'Ringan') await pass(page, 0.5, smooth);
    await haveOneLongFrame(page);
    expect(await pass(page, 20, smooth)).toEqual(['Sedang']);
    expect(await pass(page, 20, smooth)).toEqual(['Sedang', 'Tinggi']);
    expect(await pass(page, 10, smooth)).toEqual(['Tinggi']);
  });

  test('lowers the resolution last and recovers it first', async ({ page }) => {
    await visit(page);
    expect(await pass(page, 20, verySlowPhone)).toEqual(['Tinggi', 'Ringan']);
    expect(await pictureWidth(page)).toBeLessThan(FULL_WIDTH * 0.7);
    expect(await pass(page, 75, smooth)).toEqual(['Ringan']);
    expect(await pictureWidth(page)).toBe(FULL_WIDTH);
    expect(await pass(page, 35, smooth)).toEqual(['Ringan', 'Sedang']);
  });
});

test.describe('a tier picked by hand', () => {
  test.use({ viewport: { width: FULL_WIDTH, height: 300 }, deviceScaleFactor: 2 });

  test('never changes', async ({ page }) => {
    const MID_WIDTH = FULL_WIDTH * 1.5;
    await visit(page, QUIET_FIELD, 'mid');
    await runUndrawn(page, 20, 90);
    expect(await pictureWidth(page)).toBe(MID_WIDTH);
    await runUndrawn(page, 40, SMOOTH_FRAME_MS);
    expect(await pictureWidth(page)).toBe(MID_WIDTH);
  });
});
