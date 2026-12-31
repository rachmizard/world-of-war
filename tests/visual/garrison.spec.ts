import { expect, test, type Page } from '@playwright/test';
import { CFG, Sim, type Match, type Side } from '../../src/sim.ts';
import {
  FRAME,
  depotOf,
  open,
  putCrate,
  putGarrison,
  run,
  runUndrawn,
  snap,
  takeBluff,
} from './harness.ts';
import {
  battleCentre,
  messages,
  place,
  quietMatch,
  sector,
  start,
  wordsOnBattlefield,
} from './match.ts';

const SEA_WALL = 1;
const BLUFF = 2;
const VILLAGE = 3;

test.use({ viewport: { width: 640, height: 600 } });

const buildKey = (page: Page) => page.locator('#garrison-build');
const garrisons = async (page: Page) => (await snap(page)).G.garrisons;
const losses = (page: Page) => page.locator('#msg [data-bad]');
function crateMatch(at = SEA_WALL, own: Side = 0) {
  const G = quietMatch();
  putCrate(G, at);
  const [x, z] = depotOf(G, at, own);
  return { G, x, z };
}
function garrisonMatch(at = SEA_WALL, own: Side = 0) {
  const G = quietMatch();
  putGarrison(G, at);
  const [x, z] = depotOf(G, at, own);
  return { G, x, z };
}
async function openAgain(page: Page, change: (G: Match) => void, x: number, z: number) {
  const { G } = await snap(page);
  change(G);
  const next = await page.context().newPage();
  await start(next, G, x, z);
  return next;
}

test('infantry sent to a crate builds a garrison, and the map shows its progress', async ({
  page,
}) => {
  const { G, x, z } = crateMatch();
  place(G, 0, 'inf', x + 10, z);
  const errors = await start(page, G, x, z);
  await run(page, 2);
  await page.keyboard.press('1');
  const centre = await battleCentre(page);
  await page.mouse.click(centre.x, centre.y - 6, { button: 'right' });
  expect(await wordsOnBattlefield(page)).toContain('Bangun garnisun');
  await runUndrawn(page, 6, FRAME);
  await run(page, 2);
  await expect(sector(page, SEA_WALL)).toHaveAttribute('aria-label', /garnisun \d+% jadi/);
  expect((await wordsOnBattlefield(page)).join()).toMatch(/Membangun \d+%/);
  await runUndrawn(page, CFG.garrison.buildSeconds - 2.5, FRAME);
  await run(page, 2);
  await expect(messages(page)).toContainText('Garnisunmu berdiri di Tembok laut');
  await expect(sector(page, SEA_WALL)).toHaveAttribute('aria-label', /garnisunmu terbuka/);
  await expect(sector(page, SEA_WALL).locator('[data-garrison=open]')).toBeVisible();
  expect(await garrisons(page)).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('Bangun sends the nearest infantry, by mouse and by keyboard', async ({ page }) => {
  const { G, x, z } = crateMatch();
  place(G, 0, 'inf', 20, 80);
  const near = place(G, 0, 'inf', x + 9, z + 3);
  place(G, 0, 'mg', x + 3, z + 3);
  await start(page, G, x, z);
  await sector(page, SEA_WALL).click();
  await expect(buildKey(page)).toContainText('Kirim regu');
  await buildKey(page).click();
  await expect(messages(page)).toContainText('Regu 2 membangun garnisun di Tembok laut');
  await expect(page.locator('#supply')).toHaveCount(0);
  await expect(page.locator(`#cards [data-u="${near}"]`)).toHaveAttribute('aria-pressed', 'true');
  const next = await openAgain(page, () => {}, x, z);
  await next.keyboard.press('v');
  await expect(messages(next)).toContainText(/membangun garnisun di Tembok laut/);
  await runUndrawn(next, 14, FRAME);
  expect(await garrisons(next)).toHaveLength(1);
});

test('leaving pauses the work, and the field says how to go on', async ({ page }) => {
  const { G, x, z } = crateMatch();
  G.crates[0].built = 0.4;
  await start(page, G, x, z);
  await run(page, 6);
  expect((await snap(page)).G.crates[0].built).toBe(0.4);
  expect(await wordsOnBattlefield(page)).toContain('Berhenti dibangun. Kirim infanteri');
  await sector(page, SEA_WALL).click();
  await expect(page.locator('#supply')).toContainText('Garnisun 40% jadi, berhenti');
});

test('every refusal gives the reason and the way out', async ({ page }) => {
  const G = quietMatch();
  putGarrison(G, 0);
  const refusals: [number, string, string][] = [
    [SEA_WALL, 'Butuh peti', 'Belum ada peti di Tembok laut. Kirim truk ke sana dulu.'],
    [VILLAGE, 'Rebut dulu', 'Garnisun hanya bisa dibangun di sektormu. Rebut dulu Tebing.'],
  ];
  await start(page, G);
  for (const [at, note, reason] of refusals) {
    await sector(page, at).click();
    await expect(buildKey(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(buildKey(page)).toContainText(note);
    await buildKey(page).click({ force: true });
    await expect(messages(page)).toContainText(reason);
  }
  await sector(page, 0).click();
  await expect(buildKey(page)).toHaveCount(0);
  await page.keyboard.press('v');
  await expect(messages(page)).toContainText(
    'Pantai sudah punya garnisun. Satu sektor hanya bisa punya satu.',
  );
});

test('without infantry the refusal says so, also for a machine gun beside the crate', async ({
  page,
}) => {
  const { G, x, z } = crateMatch();
  place(G, 0, 'mg', x + 3, z);
  await start(page, G, x, z);
  await run(page, 2);
  expect(await wordsOnBattlefield(page)).toContain('Hanya infanteri yang bisa membangun');
  await page.keyboard.press('v');
  await expect(messages(page)).toContainText('Hanya infanteri yang bisa membangun. Beli Infanteri');
});

test('with an enemy beside the crate building stops, and the player sees why', async ({ page }) => {
  const { G, x, z } = crateMatch();
  G.crates[0].built = 0.4;
  place(G, 0, 'inf', x - 3, z + 1);
  place(G, 1, 'inf', x + 3, z);
  await start(page, G, x, z);
  await run(page, 6);
  expect((await snap(page)).G.crates[0].built).toBe(0.4);
  expect(await wordsOnBattlefield(page)).toContain('Diperebutkan. Usir musuh dulu');
  await expect(messages(page)).toContainText('Musuh menghentikan pembangunan di Tembok laut');
  await sector(page, SEA_WALL).click();
  await expect(page.locator('#supply')).toContainText('Peti diperebutkan. Usir musuh');
  await expect(buildKey(page)).toContainText('Ada musuh');
});

test('locking and opening again are told with the place, and Space goes there', async ({
  page,
}) => {
  const { G, x, z } = garrisonMatch();
  const enemy = place(G, 1, 'mg', x + 10, z - 4);
  await start(page, G, 0, -60);
  await run(page, 4);
  await expect(messages(page)).toContainText(
    'Garnisun di Tembok laut terkunci. Usir musuh di dekatnya.',
  );
  await expect(sector(page, SEA_WALL)).toHaveAttribute('aria-label', /garnisunmu terkunci/);
  await expect(sector(page, SEA_WALL).locator('[data-garrison=locked]')).toBeVisible();
  await page.keyboard.press(' ');
  await run(page, 2);
  expect(Math.abs((await snap(page)).cam.z - z)).toBeLessThan(3);
  expect(await wordsOnBattlefield(page)).toContain('Terkunci. Usir musuh');

  await sector(page, SEA_WALL).click();
  await expect(page.locator('#supply')).toContainText('Garnisun terkunci. Usir musuh');
  const next = await openAgain(
    page,
    (match) => {
      const leaving = match.units.find(({ id }) => id === enemy)!;
      Sim.move(match, leaving, x, z - 24, false);
    },
    x,
    z,
  );
  await runUndrawn(next, 4, FRAME);
  await run(next, 2);
  await expect(messages(next)).toContainText('Garnisun di Tembok laut terbuka lagi');
  await expect(sector(next, SEA_WALL)).toHaveAttribute('aria-label', /garnisunmu terbuka/);
});

test('a raid gives a warning, and the loss names the place and the cause', async ({ page }) => {
  const { G, x, z } = garrisonMatch();
  place(G, 1, 'inf', x + 2, z);
  await start(page, G, x, z);
  await runUndrawn(page, 2, FRAME);
  await run(page, 2);
  await expect(messages(page)).toContainText('Musuh mulai menghancurkan garnisunmu di Tembok laut');
  expect(await wordsOnBattlefield(page)).toContain('Sedang dihancurkan. Usir musuh');
  await runUndrawn(page, CFG.garrison.razeSeconds - 1.5, FRAME);
  await run(page, 2);
  await expect(losses(page)).toHaveText('Garnisunmu di Tembok laut dihancurkan infanteri musuh');
  expect(await garrisons(page)).toEqual([]);
  await expect(sector(page, SEA_WALL).locator('[data-garrison]')).toHaveCount(0);
});

test('a garrison that falls with its sector is told as a loss', async ({ page }) => {
  const G = quietMatch();
  takeBluff(G);
  putGarrison(G, BLUFF);
  takeBluff(G, 1);
  await start(page, G);
  await run(page, 2);
  await expect(losses(page)).toHaveText('Garnisunmu di Tebing hilang bersama sektornya');
});

test('squads destroy an enemy garrison by order, and a machine gun says it cannot', async ({
  page,
}) => {
  const G = quietMatch();
  takeBluff(G);
  putGarrison(G, VILLAGE);
  const [x, z] = depotOf(G, VILLAGE, 1);
  place(G, 0, 'mg', x - 12, z + 5);
  place(G, 0, 'inf', x + 9, z + 4);
  await start(page, G, x, z);
  await run(page, 2);
  const { x: atX, y: atY } = await battleCentre(page);
  await page.keyboard.press('1');
  await page.mouse.click(atX, atY - 6, { button: 'right' });
  await expect(messages(page)).toContainText('Senapan mesin tidak bisa menghancurkan garnisun');
  await page.keyboard.press('2');
  await page.mouse.click(atX, atY - 6, { button: 'right' });
  await runUndrawn(page, CFG.garrison.razeSeconds + 4, FRAME);
  await run(page, 2);
  await expect(messages(page)).toContainText('Kamu menghancurkan garnisun musuh di Desa Vierville');
  expect(await garrisons(page)).toEqual([]);
});

test('the truck waits while its sector has a garrison, and the panel says so', async ({ page }) => {
  const { G } = garrisonMatch();
  await start(page, G);
  await sector(page, SEA_WALL).click();
  await page.locator('#truck-send').click();
  await expect(messages(page)).toContainText(
    'Tembok laut sudah punya garnisun. Truk menunggu di markas.',
  );
  await runUndrawn(page, 5, FRAME);
  expect((await snap(page)).G.trucks[0]).toMatchObject({ st: 'home', sector: SEA_WALL });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
  test('touch builds a garrison: one tap on the sector, one on Bangun', async ({ page }) => {
    const { G, x, z } = crateMatch();
    place(G, 0, 'inf', x + 8, z);
    await open(page, 'low', { G, cam: { x, z, h: 40 } });
    await page.tap('#b1');
    await run(page, 2);
    await sector(page, SEA_WALL).tap();
    await buildKey(page).tap();
    await runUndrawn(page, CFG.garrison.buildSeconds + 4, FRAME);
    await run(page, 2);
    expect(await garrisons(page)).toHaveLength(1);
    await expect(messages(page)).toContainText('Garnisunmu berdiri di Tembok laut');
  });
});
