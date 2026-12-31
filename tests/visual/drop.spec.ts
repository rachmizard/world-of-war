import { expect, test, type Page } from '@playwright/test';
import { CFG as C, type Match } from '../../src/sim.ts';
import {
  FRAME,
  depotOf,
  open,
  overlaps,
  putCrate,
  putDrop,
  putGarrison,
  putTruckOnTheRoad,
  run,
  runUndrawn,
  snap,
  takeBluff,
} from './harness.ts';
import {
  defence,
  landing,
  messages,
  place,
  quietMatch,
  sector,
  start,
  wordsOnBattlefield,
} from './match.ts';

const BEACH = 0;
const SEA_WALL = 1;
const BLUFF = 2;
const VILLAGE = 3;
const HEADQUARTERS = 4;

test.use({ viewport: { width: 640, height: 600 } });

const dropKey = (page: Page) => page.locator('#drop-call');
const row = (page: Page, i: number) => page.locator(`[data-map-sector="${i}"]`);
const mark = (page: Page, side: number) => page.locator(`[data-mark="drop"][data-side="${side}"]`);
const drops = async (page: Page) => (await snap(page)).G.drops;
function richMatch() {
  const G = quietMatch();
  G.sd[0].sup = 500;
  return G;
}
async function refuse(page: Page, i: number) {
  await sector(page, i).click();
  await expect(dropKey(page)).toHaveAttribute('aria-disabled', 'true');
  await dropKey(page).click({ force: true });
}

test('mouse calls a drop from the HUD, and the crate lands after 10 seconds', async ({ page }) => {
  const errors = await start(page, richMatch());
  await sector(page, SEA_WALL).click();
  await expect(dropKey(page)).toContainText(`Biaya ${C.drop.cost}`);
  await dropKey(page).click();
  await run(page, 2);
  await expect(messages(page)).toContainText('Droping menuju Tembok laut');
  await expect(page.locator('#supply')).toHaveCount(0);
  expect(await drops(page)).toMatchObject([{ s: 0, sector: SEA_WALL }]);
  await run(page, 2);
  await expect(sector(page, SEA_WALL)).toHaveAttribute('aria-label', /droping sedang jatuh/);
  await sector(page, SEA_WALL).click();
  await expect(dropKey(page)).toContainText(/Tiba \d+ dtk/);
  await runUndrawn(page, C.drop.fallSeconds, FRAME);
  await run(page, 2);
  const { G } = await snap(page);
  expect(G.drops).toEqual([]);
  expect(G.crates.map((crate) => crate.sector)).toEqual([SEA_WALL]);
  await expect(messages(page)).toContainText('Peti mendarat di Tembok laut');
  expect(errors).toEqual([]);
});

test('keyboard calls a drop from the HUD and from Peta komando', async ({ page }) => {
  await start(page, richMatch(), 0, 50);
  await page.keyboard.press('p');
  await expect(page.locator('#supply')).toHaveAttribute('aria-label', 'Pasokan untuk Tembok laut');
  await expect(dropKey(page)).toBeFocused();
  await page.keyboard.press('p');
  expect(await drops(page)).toHaveLength(1);

  const next = await page.context().newPage();
  const G = richMatch();
  place(G, 0, 'inf', 0, 60);
  await start(next, G);
  await next.keyboard.press('1');
  await next.keyboard.press('m');
  await row(next, BLUFF).press('Enter');
  await next.keyboard.press('p');
  expect(await drops(next)).toMatchObject([{ s: 0, sector: BLUFF }]);
  await run(next, 1);
  await expect(next.locator('#command-map')).toBeVisible();
  await expect(mark(next, 0)).toHaveCount(1);
  await next.keyboard.press('m');
  await expect(next.locator('#cards [aria-pressed=true]')).toHaveCount(1);
});

test('a refusal says that it is too expensive, cooling down or out of range', async ({ page }) => {
  const poor = quietMatch();
  poor.sd[0].sup = C.drop.cost - 30;
  await start(page, poor);
  await refuse(page, SEA_WALL);
  await expect(dropKey(page)).toContainText(/Kurang (29|30)/);
  await expect(messages(page)).toContainText(/Kurang (29|30) pasokan untuk Droping/);

  const cooling = await page.context().newPage();
  const G = richMatch();
  G.sd[0].dropReadyAt = G.t + 72;
  await start(cooling, G);
  await refuse(cooling, SEA_WALL);
  await expect(dropKey(cooling)).toContainText(/Siap 1:1[12]/);
  await expect(messages(cooling)).toContainText(/Droping siap 1:1[12] lagi/);
  await refuse(cooling, HEADQUARTERS);
  await expect(dropKey(cooling)).toContainText('Kejauhan');
  await expect(messages(cooling)).toContainText(
    'Droping hanya ke sektormu atau garis depan. Rebut dulu Tebing.',
  );
  expect(await drops(cooling)).toEqual([]);
});

test('Peta komando shows the same reasons', async ({ page }) => {
  const G = richMatch();
  putCrate(G, SEA_WALL);
  await start(page, G);
  await page.keyboard.press('m');
  await row(page, HEADQUARTERS).click();
  await expect(dropKey(page)).toContainText('Kejauhan');
  await dropKey(page).click({ force: true });
  await expect(messages(page)).toContainText('Droping hanya ke sektormu atau garis depan');
  await row(page, SEA_WALL).click();
  await expect(dropKey(page)).toContainText('Sudah ada');
  await dropKey(page).click({ force: true });
  await expect(messages(page)).toContainText('Tembok laut sudah punya peti');
});

test('both parachutes show through the fog, in the field and on the map', async ({ page }) => {
  const G = quietMatch();
  putDrop(G, 0, BEACH, 6);
  putDrop(G, 1, VILLAGE, 6);
  expect(G.units).toEqual([]);
  const [x, z] = depotOf(G, VILLAGE, 1);
  await start(page, G, x, z);
  expect((await wordsOnBattlefield(page)).join()).toContain('Peti musuh mendarat');
  await expect(sector(page, VILLAGE).locator('[data-drop="enemy"]')).toHaveCount(1);
  await expect(sector(page, BEACH).locator('[data-drop="mine"]')).toHaveCount(1);
  await page.keyboard.press('m');
  await expect(mark(page, 0)).toHaveCount(1);
  await expect(mark(page, 1)).toHaveCount(1);
  const shape = (side: number) => mark(page, side).locator('path').first().getAttribute('d');
  expect(await shape(0)).not.toBe(await shape(1));
});

test('the player is warned of an enemy drop', async ({ page }) => {
  const G = quietMatch();
  G.sd[1].sup = 500;
  G.hold = 0;
  putDrop(G, 1, VILLAGE, 3);
  const { x, z } = G.drops[0];
  G.ev.push({ k: 'dropCalled', s: 1, i: VILLAGE, x, z });
  await start(page, G);
  await expect(messages(page)).toContainText('Musuh memanggil droping ke Desa');
});

test('a drop in the air survives save and restore', async ({ page }) => {
  await start(page, richMatch());
  await sector(page, SEA_WALL).click();
  await dropKey(page).click();
  await run(page, 40);
  const { G } = await snap(page);
  const saved = JSON.parse(JSON.stringify(G)) as Match;
  expect(saved.drops[0].landsIn).toBeLessThan(C.drop.fallSeconds - 1);
  const next = await page.context().newPage();
  await start(next, saved);
  await runUndrawn(next, C.drop.fallSeconds, FRAME);
  await run(next, 2);
  const after = (await snap(next)).G;
  expect(after.crates).toMatchObject([{ id: saved.drops[0].id, sector: SEA_WALL }]);
  expect(after.sd[0].dropReadyAt).toBe(saved.sd[0].dropReadyAt);
});

test('in Serang a drop supplies the first sector before it falls', async ({ page }) => {
  const G = landing();
  G.sd[0].sup = 500;
  await start(page, G, 0, 70);
  await page.keyboard.press('p');
  await page.keyboard.press('p');
  await runUndrawn(page, C.drop.fallSeconds, FRAME);
  await run(page, 2);
  expect((await snap(page)).G.crates).toMatchObject([{ sector: BEACH }]);
  await expect(messages(page)).toContainText('Rebut sektornya supaya petinya milikmu');
});

test('in Pertahanan a drop lands before the enemy does, but not in a fallen sector', async ({
  page,
}) => {
  const G = defence();
  G.sd[0].sup = 500;
  await start(page, G, 0, -60);
  await page.keyboard.press('p');
  await expect(page.locator('#supply')).toHaveAttribute('aria-label', 'Pasokan untuk Pantai');
  await page.keyboard.press('p');
  await runUndrawn(page, C.drop.fallSeconds, FRAME);
  await run(page, 2);
  expect((await snap(page)).G.crates).toMatchObject([{ sector: HEADQUARTERS }]);

  const next = await page.context().newPage();
  const lost = defence(1);
  lost.sd[0].sup = 500;
  await start(next, lost);
  await next.setViewportSize({ width: 320, height: 568 });
  await refuse(next, HEADQUARTERS);
  await expect(dropKey(next)).toContainText('Sudah jatuh');
  await expect(messages(next)).toContainText(
    'Droping hanya ke sektormu. Sektor ini sudah jatuh. Pilih sektor lain.',
  );
  expect(await cutTexts(next, '#supply')).toEqual([]);
});

const SCREENS = [
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [568, 320],
  [667, 331],
  [844, 390],
  [1024, 768],
  [1280, 720],
];
const cutTexts = (page: Page, panel: string) =>
  page.locator(`${panel} button`).evaluateAll((keys) =>
    keys.flatMap((key) => {
      const box = key.getBoundingClientRect();
      const isCut = [...key.querySelectorAll('span,small')].some((text) => {
        const { left, right, width } = text.getBoundingClientRect();
        return width > 0 && (left < box.left + 1 || right > box.right - 1);
      });
      return isCut || Math.min(box.width, box.height) < 43 ? [key.textContent] : [];
    }),
  );
test('three supply keys fit every screen with each reason', async ({ page }) => {
  const G = richMatch();
  takeBluff(G);
  putGarrison(G, SEA_WALL);
  putTruckOnTheRoad(G, 0, 0, 60);
  G.sd[0].dropReadyAt = G.t + C.drop.secondsBetween;
  await start(page, G);
  for (const [width, height] of SCREENS) {
    await page.setViewportSize({ width, height });
    for (const i of [BEACH, SEA_WALL, BLUFF, HEADQUARTERS]) {
      const at = `${width} x ${height}, sector ${i}`;
      await sector(page, i).click();
      await run(page, 1);
      await expect(page.locator('#supply button'), at).toHaveCount(4);
      expect.soft(await cutTexts(page, '#supply'), at).toEqual([]);
      expect(await overlaps(page, ['supply', 'goal', 'system', 'rail', 'dock']), at).toEqual([]);
      await page.keyboard.press('m');
      await row(page, i).click();
      await run(page, 1);
      expect.soft(await cutTexts(page, '#map-orders'), `map ${at}`).toEqual([]);
      await page.keyboard.press('m');
    }
  }
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
  test('touch calls a drop from the HUD and from Peta komando', async ({ page }) => {
    await open(page, 'low', { G: richMatch(), cam: { x: 0, z: 60, h: 40 } });
    await page.tap('#b1');
    await run(page, 2);
    await sector(page, BLUFF).tap();
    await dropKey(page).tap();
    expect(await drops(page)).toMatchObject([{ s: 0, sector: BLUFF }]);

    const next = await page.context().newPage();
    await open(next, 'low', { G: richMatch(), cam: { x: 0, z: 60, h: 40 } });
    await next.tap('#b1');
    await run(next, 2);
    await next.tap('#map-open');
    await row(next, SEA_WALL).tap();
    await dropKey(next).tap();
    expect(await drops(next)).toMatchObject([{ s: 0, sector: SEA_WALL }]);
    await expect(next.locator('#command-map')).toBeVisible();
  });
});
