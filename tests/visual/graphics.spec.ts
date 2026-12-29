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
const measuredPhone: FrameMs = (tier) => ({ Tinggi: 44, Sedang: 35, Ringan: 17 })[tier];
const verySlowPhone: FrameMs = (tier, width) =>
  ({ Tinggi: 100, Sedang: 80, Ringan: (50 * width) / FULL_WIDTH })[tier];

test.use({
  viewport: { width: FULL_WIDTH, height: 300 },
  screen: COMPUTER_SCREEN,
  deviceScaleFactor: 2,
});

const heading = (page: Page) => page.getByRole('heading', { name: /^Grafis/ });
const tierShown = async (page: Page) =>
  (await heading(page).innerText()).match(/Ringan|Sedang|Tinggi/)?.[0] as TierName;
const pictureWidth = (page: Page) =>
  page.locator('#gl').evaluate((canvas: HTMLCanvasElement) => canvas.width);
const openSettings = (page: Page) =>
  page.getByRole('button', { name: 'Pengaturan', exact: true }).click();

async function visit(page: Page, match: Match = QUIET_FIELD, graphics: Graphics = 'auto') {
  const errors = await open(page, graphics, { G: match, cam: { x: 0, z: 10, h: 40 } });
  await openSettings(page);
  await runUndrawn(page, 1.5, SMOOTH_FRAME_MS);
  return errors;
}
async function visitAgain(page: Page) {
  await page.reload();
  await run(page, 2);
  await openSettings(page);
  await runUndrawn(page, 1.5, SMOOTH_FRAME_MS);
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

test('a phone below 50 fps goes down until it runs smoothly', async ({ page }) => {
  const errors = await visit(page);
  expect(await pass(page, 20, measuredPhone)).toEqual(['Tinggi', 'Sedang', 'Ringan']);
  expect(errors).toEqual([]);
});

test('a smooth period brings the tier back one step at a time', async ({ page }) => {
  await visit(page);
  await pass(page, 20, measuredPhone);
  expect(await pass(page, 25, smooth)).toEqual(['Ringan', 'Sedang']);
  expect(await pass(page, 40, smooth)).toEqual(['Sedang', 'Tinggi']);
  expect(await pass(page, 40, smooth)).toEqual(['Tinggi']);
});

test('the resolution goes down after the lowest tier, and recovers first', async ({ page }) => {
  await visit(page);
  expect(await pass(page, 20, verySlowPhone)).toEqual(['Tinggi', 'Ringan']);
  expect(await pictureWidth(page)).toBeLessThan(FULL_WIDTH * 0.7);
  expect(await pass(page, 75, smooth)).toEqual(['Ringan']);
  expect(await pictureWidth(page)).toBe(FULL_WIDTH);
  expect(await pass(page, 75, smooth)).toEqual(['Ringan', 'Sedang', 'Tinggi']);
});

test('a failed step up makes the next one wait much longer', async ({ page }) => {
  await visit(page);
  await pass(page, 20, measuredPhone);
  expect(await pass(page, 45, measuredPhone)).toEqual(['Ringan', 'Sedang', 'Ringan']);
  expect(await pass(page, 110, measuredPhone)).toEqual(['Ringan']);
  expect(await pass(page, 40, measuredPhone)).toEqual(['Ringan', 'Sedang', 'Ringan']);
  expect(await pass(page, 300, measuredPhone)).toEqual(['Ringan']);
});

test('the long frame right after a step up does not undo it', async ({ page }) => {
  const LONG_FRAME_SECONDS = 1.2;
  await visit(page);
  await pass(page, 20, measuredPhone);
  while ((await tierShown(page)) === 'Ringan') await pass(page, 0.5, smooth);
  await runUndrawn(page, LONG_FRAME_SECONDS, LONG_FRAME_SECONDS * 1000);
  expect(await pass(page, 15, smooth)).toEqual(['Sedang']);
});

test('a phone capped at 30 fps keeps its tier when lower ones do not help', async ({ page }) => {
  await visit(page);
  expect(await pass(page, 25, cappedAt30)).toEqual(['Tinggi', 'Sedang', 'Ringan', 'Tinggi']);
  expect(await pass(page, 120, cappedAt30)).toEqual(['Tinggi']);
  await visitAgain(page);
  expect(await tierShown(page)).toBe('Tinggi');
});

test('the tier does not go up during a crowded fight', async ({ page }) => {
  await visit(page, FIREFIGHT);
  await pass(page, 20, measuredPhone);
  expect(await pass(page, 60, smooth)).toEqual(['Ringan']);
});

test('a new visit forgets a short slow period', async ({ page }) => {
  await visit(page);
  await pass(page, 20, measuredPhone);
  expect(await tierShown(page)).toBe('Ringan');
  await visitAgain(page);
  expect(await tierShown(page)).toBe('Tinggi');
});

test('a new visit starts where a step up failed, and still recovers', async ({ page }) => {
  await visit(page);
  await pass(page, 65, measuredPhone);
  await visitAgain(page);
  expect(await pass(page, 100, smooth)).toEqual(['Ringan']);
  expect(await pass(page, 40, smooth)).toEqual(['Ringan', 'Sedang']);
});

test('a tier picked by hand never changes', async ({ page }) => {
  await visit(page, QUIET_FIELD, 'mid');
  await page.getByRole('button', { name: 'Sedang', exact: true }).click();
  const picked = page.getByRole('button', { name: 'Sedang', exact: true });
  const width = await pictureWidth(page);
  await runUndrawn(page, 30, 90);
  expect(await pictureWidth(page)).toBe(width);
  await runUndrawn(page, 60, SMOOTH_FRAME_MS);
  expect(await pictureWidth(page)).toBe(width);
  await expect(picked).toHaveAttribute('aria-pressed', 'true');
});
