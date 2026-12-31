import { expect, test, type Page } from '@playwright/test';
import { CFG, Sim, type Diff, type Match, type Side } from '../../src/sim.ts';
import {
  FRAME,
  open,
  overlaps,
  putCrate,
  putGarrison,
  putTruckOnTheRoad,
  run,
  runUndrawn,
  snap,
  takeBluff,
} from './harness.ts';
import { landing, messages, place, quietMatch, start } from './match.ts';

const BEACH = 0;
const SEA_WALL = 1;
const BLUFF = 2;
const VILLAGE = 3;
const SMALLEST_TOUCH_TARGET = 43;
const SCREENS = [
  [320, 568],
  [360, 640],
  [375, 667],
  [393, 660],
  [393, 852],
  [568, 320],
  [667, 331],
  [750, 342],
  [852, 393],
  [1024, 768],
  [1280, 720],
  [1920, 1080],
];

test.use({ viewport: { width: 640, height: 600 } });

const map = (page: Page) => page.locator('#command-map');
const row = (page: Page, sector: number) => page.locator(`[data-map-sector="${sector}"]`);
const truckKey = (page: Page) => page.locator('#truck-send');
const rallyKey = (page: Page) => page.locator('#rally');
const marks = (page: Page, kind: string, side: number) =>
  page.locator(`[data-mark="${kind}"][data-side="${side}"]`);
const selected = (page: Page) => page.locator('#cards [aria-pressed=true]');
const truck = async (page: Page) => (await snap(page)).G.trucks[0];
async function rallySector(page: Page) {
  return Sim.rallyPoint((await snap(page)).G, 0)?.sector;
}
async function openMap(page: Page) {
  await page.keyboard.press('m');
  await expect(map(page)).toBeVisible();
}

function crowdedMatch() {
  const G = quietMatch();
  takeBluff(G);
  putGarrison(G, BEACH);
  putGarrison(G, BLUFF, { isLocked: true });
  putCrate(G, SEA_WALL);
  putGarrison(G, VILLAGE);
  putTruckOnTheRoad(G, 0, 0, 50);
  Sim.setRally(G, 0, BEACH);
  for (const x of [-18, 0, 18]) place(G, 0, 'inf', x, 2);
  place(G, 0, 'tank', 3, 5);
  for (const kind of ['mg', 'inf', 'tank', 'mg'] as const) place(G, 0, kind, 0, 80);
  for (const x of [-14, 4, 16]) place(G, 1, 'inf', x, -14);
  place(G, 1, 'tank', 6, -18);
  place(G, 1, 'inf', -18, 20);
  return G;
}

test('the small map and M open it, and the button, M and Escape close it without a pause', async ({
  page,
}) => {
  const errors = await start(page, quietMatch());
  await page.locator('#map-open').click();
  await expect(map(page)).toBeVisible();
  await page.locator('#map-close').click();
  await expect(map(page)).toHaveCount(0);
  for (const key of ['m', 'Escape']) {
    await openMap(page);
    await page.keyboard.press(key);
    await expect(map(page)).toHaveCount(0);
    await expect(page.locator('#mt')).toHaveCount(0);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('#mt')).toBeVisible();
  expect(errors).toEqual([]);
});

test('opening the map keeps the focus inside, and closing gives it back', async ({ page }) => {
  await start(page, quietMatch());
  await page.locator('#map-open').focus();
  await page.keyboard.press('Enter');
  await expect(map(page)).toBeFocused();
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('#command-map'))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('#map-open')).toBeFocused();
});

test('it shows the front line, own squads, garrisons with their state, trucks and crates', async ({
  page,
}) => {
  await start(page, crowdedMatch());
  await openMap(page);
  await run(page, 1);
  const { G } = await snap(page);
  const own = G.units.filter(({ s }) => !s);
  for (const kind of ['inf', 'mg', 'tank'] as const)
    await expect(marks(page, kind, 0)).toHaveCount(own.filter(({ k }) => k === kind).length);
  await expect(page.locator('[data-front-line]')).toHaveCount(1);
  await expect(marks(page, 'garrison', 0)).toHaveCount(1);
  await expect(marks(page, 'garrison', 0).locator('[data-tag="i-flag"]')).toHaveCount(1);
  await expect(marks(page, 'garrison-locked', 0)).toHaveCount(1);
  await expect(marks(page, 'garrison-locked', 0).locator('[data-tag="i-lock"]')).toHaveCount(1);
  await expect(marks(page, 'garrison', 1)).toHaveCount(1);
  await expect(marks(page, 'crate', 0)).toHaveCount(1);
  await expect(marks(page, 'truck', 0)).toHaveCount(1);
});

test('ownership has a shape and words, not only a colour', async ({ page }) => {
  const G = quietMatch();
  putGarrison(G, SEA_WALL);
  putGarrison(G, VILLAGE);
  await start(page, G);
  await openMap(page);
  const shapes = await Promise.all(
    [SEA_WALL, BLUFF, VILLAGE].map((i) => row(page, i).locator('path').first().getAttribute('d')),
  );
  expect(new Set(shapes).size).toBe(3);
  await expect(row(page, SEA_WALL)).toContainText('Milikmu');
  await expect(row(page, BLUFF)).toContainText('Bisa direbut');
  await expect(row(page, VILLAGE)).toContainText('Milik musuh');
  const garrisonShape = (side: number) =>
    marks(page, 'garrison', side).locator('path').first().getAttribute('d');
  expect(await garrisonShape(0)).not.toBe(await garrisonShape(1));
});

test('it shows an enemy only while the field shows it', async ({ page }) => {
  const G = quietMatch();
  takeBluff(G);
  place(G, 0, 'inf', -20, 10);
  place(G, 1, 'inf', -18, -10);
  place(G, 1, 'tank', 20, -78);
  putTruckOnTheRoad(G, 1, 0, -70);
  G.trucks[1].hp = 9000;
  G.units.forEach((squad) => Object.assign(squad, { hp: 9000 }));
  G.diff = 'normal';
  await start(page, G);
  await run(page, 8);
  await openMap(page);
  const { G: seen } = await snap(page);
  const [near, far] = seen.units.filter(({ s }) => s);
  expect([!!near.vis, !!far.vis, !!seen.trucks[1].vis]).toEqual([true, false, false]);
  await expect(marks(page, 'inf', 1)).toHaveCount(1);
  await expect(marks(page, 'tank', 1)).toHaveCount(0);
  await expect(marks(page, 'truck', 1)).toHaveCount(0);

  const scouted = seen;
  Object.assign(scouted.units[0], { x: 12, z: -66, px: 12, pz: -66 });
  const next = await page.context().newPage();
  await start(next, scouted);
  await run(next, 8);
  await openMap(next);
  await expect(marks(next, 'tank', 1)).toHaveCount(1);
  await expect(marks(next, 'truck', 1)).toHaveCount(1);
});

test('the selection and the aim survive the map, and no order for squads works on it', async ({
  page,
}) => {
  const G = quietMatch();
  place(G, 0, 'inf', -6, 60);
  place(G, 0, 'mg', 6, 60);
  await start(page, G);
  await page.keyboard.press('2');
  await page.keyboard.press('e');
  await openMap(page);
  await expect(page.locator('[data-chosen]')).toHaveCount(1);
  const before = await snap(page);
  for (const key of ['1', 'q', 'r', 'f', 'z', 'b']) await page.keyboard.press(key);
  await page.keyboard.down('w');
  await run(page, 6);
  await page.keyboard.up('w');
  await row(page, SEA_WALL).click();
  await truckKey(page).click();
  await page.mouse.click(400, 300);
  await run(page, 2);
  const after = await snap(page);
  expect(after.cam).toEqual(before.cam);
  expect(after.G.units.map(({ st }) => st)).toEqual(['idle', 'idle']);
  expect(after.G.units.map(({ path }) => path.length)).toEqual([0, 0]);
  await page.keyboard.press('Escape');
  await expect(selected(page)).toHaveCount(1);
  await expect(selected(page)).toHaveAttribute('aria-label', /^Senapan mesin 2/);
  await expect(page.locator('#go')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#supply')).toHaveCount(0);
});

test('Truk sends, redirects and recalls from the map', async ({ page }) => {
  await start(page, quietMatch());
  await openMap(page);
  await expect(page.locator('#map-hint')).toContainText('Klik sektor');
  await row(page, SEA_WALL).click();
  await expect(truckKey(page)).toContainText('Kirim');
  await truckKey(page).click();
  await expect(messages(page)).toContainText('Truk menuju Tembok laut');
  await expect(page.locator('#map-orders')).toContainText('Truk di jalan ke sini');
  await run(page, 10);
  expect(await truck(page)).toMatchObject({ st: 'out', sector: SEA_WALL });
  await expect(page.locator('#truck-route')).toHaveCount(1);
  await row(page, BEACH).click();
  await expect(truckKey(page)).toContainText('Alihkan');
  await truckKey(page).click();
  expect((await truck(page)).sector).toBe(BEACH);
  await expect(truckKey(page)).toHaveAttribute('aria-pressed', 'true');
  await truckKey(page).click();
  expect((await truck(page)).sector).toBe(-1);
  await expect(messages(page)).toContainText('Truk kembali ke markas');
});

test('Titik kumpul moves between a garrison and headquarters', async ({ page }) => {
  const G = quietMatch();
  putGarrison(G, SEA_WALL);
  await start(page, G);
  await openMap(page);
  await row(page, SEA_WALL).click();
  await rallyKey(page).click();
  expect(await rallySector(page)).toBe(SEA_WALL);
  await expect(marks(page, 'garrison', 0).locator('[data-tag="i-flag"]')).toHaveCount(1);
  await row(page, BEACH).click();
  await expect(rallyKey(page)).toContainText('Ke markas');
  await rallyKey(page).click();
  expect(await rallySector(page)).toBeUndefined();
  await expect(marks(page, 'i-house', 0).locator('[data-tag="i-flag"]')).toHaveCount(1);
});

test('the keyboard alone supplies a sector', async ({ page }) => {
  const G = quietMatch();
  putGarrison(G, BEACH);
  await start(page, G, 0, 40);
  await openMap(page);
  await page.keyboard.press('t');
  await expect(row(page, SEA_WALL)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('t');
  expect((await truck(page)).sector).toBe(SEA_WALL);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('k');
  expect(await rallySector(page)).toBe(BEACH);
  await page.keyboard.press('y');
  expect((await truck(page)).sector).toBe(-1);
  await expect(map(page)).toBeVisible();
});

test('a refusal gives the reason and the way out', async ({ page }) => {
  await start(page, quietMatch());
  await openMap(page);
  await row(page, VILLAGE).click();
  await expect(truckKey(page)).toHaveAttribute('aria-disabled', 'true');
  await truckKey(page).click({ force: true });
  await expect(messages(page)).toContainText('Truk hanya melayani sektormu. Rebut dulu Tebing.');
  await row(page, SEA_WALL).click();
  await expect(rallyKey(page)).toContainText('Butuh garnisun');
  await rallyKey(page).click({ force: true });
  await expect(messages(page)).toContainText('Belum ada garnisun di Tembok laut. Kirim truk');
});

test('a squad under attack gives a warning on the map, which leads to the squad', async ({
  page,
}) => {
  const G = quietMatch();
  G.t = 50;
  place(G, 0, 'inf', 0, 60);
  G.units[0].hit = 50;
  await start(page, G, 0, 60);
  await expect(page.locator('#alert')).toHaveCount(0);
  await openMap(page);
  await expect(page.locator('#alert')).toContainText('Regu 1 diserang');
  await expect(marks(page, 'inf', 0)).toHaveAttribute('data-hurt', 'true');
  await page.locator('#alert').click();
  await expect(map(page)).toHaveCount(0);
  expect((await snap(page)).cam.z).toBeCloseTo(60, 0);
});

test('after an order by keyboard, Space goes to the attack and does not repeat the order', async ({
  page,
}) => {
  const G = quietMatch();
  G.t = 50;
  place(G, 0, 'inf', 0, 60);
  G.units[0].hit = 52;
  await start(page, G, 0, 20);
  await openMap(page);
  await page.keyboard.press('t');
  await page.keyboard.press('t');
  await page.keyboard.press(' ');
  await expect(map(page)).toHaveCount(0);
  const { G: after, cam } = await snap(page);
  expect(after.trucks[0].sector).toBeGreaterThanOrEqual(0);
  expect(cam.z).toBeCloseTo(60, 0);
});

test('a tip waits until the map is closed', async ({ page }) => {
  const G = quietMatch();
  G.sd[0].sup = CFG.U.tank.cost;
  await open(page, 'low', { G, cam: { x: 0, z: 60, h: 40 }, tips: [] });
  await page.evaluate(() => {
    document.getElementById('b1')!.click();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'm' }));
  });
  await expect(map(page)).toBeVisible();
  await run(page, 4);
  await page.keyboard.press('m');
  await expect(page.locator('#shut')).toHaveCount(0);
  await run(page, 2);
  await expect(page.locator('#shut')).toHaveCount(1);
});

test('a loss is announced on the map', async ({ page }) => {
  const G = quietMatch();
  putTruckOnTheRoad(G, 0, 0, 70);
  G.trucks[0].hp = 1;
  G.proj.push({ k: 'gren', s: 1, t: 0.4, T: 1, x: 0, z: 70, fx: 0, fz: 60 });
  await start(page, G);
  await openMap(page);
  await runUndrawn(page, 2, FRAME);
  await run(page, 2);
  await expect(page.locator('#command-map #msg [data-bad]')).toContainText('Trukmu hancur');
});

const SECONDS_MEASURED = 6;
async function secondsPassed(page: Page) {
  const { G: before } = await snap(page);
  await runUndrawn(page, SECONDS_MEASURED, FRAME);
  return (await snap(page)).G.t - before.t;
}
for (const [diff, pace, mode, match] of [
  ['easy', 0.3, 'Territory', quietMatch],
  ['normal', 1, 'Territory', quietMatch],
  ['hard', 1, 'Territory', quietMatch],
  ['easy', 0.3, 'Serang', landing],
  ['normal', 1, 'Serang', landing],
] as [Diff, number, string, () => Match][])
  test(`${mode}: on ${diff} the open map lets time pass at ${pace} of its speed`, async ({
    page,
  }) => {
    const G: Match = { ...match(), diff };
    await start(page, G);
    expect(Math.abs((await secondsPassed(page)) - SECONDS_MEASURED)).toBeLessThan(2 * CFG.dt);
    await openMap(page);
    await expect(page.locator('#slowed')).toHaveCount(pace < 1 ? 1 : 0);
    expect(Math.abs((await secondsPassed(page)) - SECONDS_MEASURED * pace)).toBeLessThan(
      2 * CFG.dt,
    );
    await page.keyboard.press('m');
    expect(Math.abs((await secondsPassed(page)) - SECONDS_MEASURED)).toBeLessThan(2 * CFG.dt);
  });

test('a pause and the end of a match go over the map', async ({ page }) => {
  const G = quietMatch();
  await start(page, G);
  await openMap(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'hidden', { value: false, configurable: true });
  });
  await expect(page.locator('#mt')).toBeVisible();
  await page.locator('#b1').click();
  await expect(map(page)).toBeVisible();

  const { G: ending } = await snap(page);
  Object.assign(ending, { left: 0.5, hold: 0 });
  const next = await page.context().newPage();
  await start(next, ending);
  await openMap(next);
  await runUndrawn(next, 3, FRAME);
  await run(next, 2);
  await expect(next.locator('#mt')).toBeVisible();
  await expect(map(next)).toHaveCount(0);
});

const ALL_TIPS_BUT_THE_TRUCK = ['attack', 'front', 'clock'];
const putOnStrongpoint = (G: Match, side: Side, strongpoint: number) => {
  const { x, z } = Sim.field('omaha').strongpoints[strongpoint];
  place(G, side, 'inf', x, z);
};
async function startSerang(page: Page, G: Match, tips: string[]) {
  await open(page, 'low', { G, cam: { x: 0, z: 60, h: 40 }, tips });
  await page.locator('#b1').click();
  await run(page, 3);
}
const heightOf = async (page: Page, selector: string) =>
  (await page.locator(selector).boundingBox())!.y;

for (const hasEnemyGarrison of [false, true])
  test(`Serang lands without a sector, ${hasEnemyGarrison ? 'with' : 'without'} an enemy garrison on the beach`, async ({
    page,
  }) => {
    const G = landing();
    if (hasEnemyGarrison) putGarrison(G, BEACH);
    await start(page, G);
    await openMap(page);
    for (const sector of [0, 1, 2, 3, 4])
      await expect(row(page, sector)).toContainText('Milik musuh');
    await expect(page.locator('[data-front-line]')).toHaveCount(1);
    const beach = (await row(page, BEACH).boundingBox())!;
    expect(await heightOf(page, '[data-front-line]')).toBeGreaterThan(beach.y + beach.height / 2);
    await expect(marks(page, 'nest', 0)).toHaveCount(0);
    await expect(marks(page, 'nest', 1)).toHaveCount(2);

    await page.keyboard.press('t');
    await expect(row(page, BEACH)).toHaveAttribute('aria-pressed', 'true');
    await expect(truckKey(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(truckKey(page)).toContainText('Rebut dulu');
    await page.keyboard.press('t');
    await expect(messages(page)).toContainText('Truk hanya melayani sektormu. Rebut dulu Pantai.');
    expect((await truck(page)).sector).toBe(-1);

    await expect(rallyKey(page)).toContainText('Di markas');
    await expect(rallyKey(page)).toHaveAttribute('aria-pressed', 'true');
    await rallyKey(page).click();
    await expect(messages(page)).toContainText('Regu baru tiba di markas.');
    await expect(marks(page, 'i-house', 0).locator('[data-tag="i-flag"]')).toHaveCount(1);
    await row(page, SEA_WALL).click();
    await expect(rallyKey(page)).toContainText('Rebut dulu');
    await expect(rallyKey(page)).toHaveAttribute('aria-disabled', 'true');
  });

test('a sector of Serang falls while the map is open: more time, a new front line and a truck', async ({
  page,
}) => {
  const G = landing();
  for (const strongpoint of [0, 1]) putOnStrongpoint(G, 0, strongpoint);
  await startSerang(page, G, ALL_TIPS_BUT_THE_TRUCK);
  await openMap(page);
  await expect(page.locator('#map-clock')).toContainText('8:00');
  await runUndrawn(page, CFG.capTime, FRAME);
  await run(page, 6);
  await expect(messages(page)).toContainText('Kamu merebut Pantai: +4 menit.');
  await expect(page.locator('#map-clock')).toContainText('12:00');
  await expect(row(page, BEACH)).toContainText('Milikmu');
  await expect(row(page, SEA_WALL)).toContainText(/Buka \d+ dtk/);
  await expect(page.locator('[data-front-line]')).toHaveCount(1);
  expect(await heightOf(page, '[data-front-line]')).toBeLessThan(
    await heightOf(page, `[data-map-sector="${BEACH}"]`),
  );
  await row(page, BEACH).click();
  await truckKey(page).click();
  expect((await truck(page)).sector).toBe(BEACH);
  await expect(page.locator('#guide')).toHaveCount(0);
  await page.keyboard.press('m');
  await run(page, 2);
  await expect(page.locator('#guide')).toContainText('Truk sekarang bisa berangkat');
});

test('a fallen sector of Serang stays mine on the map with an enemy on its strongpoint', async ({
  page,
}) => {
  const G = landing(2);
  putOnStrongpoint(G, 1, 0);
  G.units[0].hp = 9000;
  place(G, 0, 'inf', 25, 85);
  await start(page, G);
  await openMap(page);
  await runUndrawn(page, CFG.capTime + 2, FRAME);
  await run(page, 2);
  for (const sector of [BEACH, SEA_WALL]) await expect(row(page, sector)).toContainText('Milikmu');
  await expect(marks(page, 'strongpoint', 0)).toHaveCount(
    Sim.field('omaha').strongpoints.filter(({ sector }) => sector <= SEA_WALL).length,
  );
  await expect(page.locator('[data-capturing]')).toHaveCount(0);
});

test('a tip of Serang and the goal line are still there after a long look at the map', async ({
  page,
}) => {
  await startSerang(page, landing(), []);
  const tip = page.locator('#guide');
  await expect(tip).toContainText('Rebut kelima sektor sebelum waktu habis');
  await openMap(page);
  await runUndrawn(page, 20, FRAME);
  await page.keyboard.press('m');
  await run(page, 3);
  await expect(tip).toContainText('Rebut kelima sektor sebelum waktu habis');
  await expect(page.locator('#goal')).toHaveText('Beli Infanteri untuk merebut titik.');
  await runUndrawn(page, 10, FRAME);
  await expect(tip).toHaveCount(0);
});

for (const [held, viewport] of [
  ['upright', { width: 393, height: 700 }],
  ['sideways', { width: 852, height: 393 }],
] as const)
  test.describe(`phone ${held}`, () => {
    test.use({ viewport, isMobile: true, hasTouch: true });
    test(`fingers open, order and close, and never reach the field, ${held}`, async ({ page }) => {
      const G = quietMatch();
      place(G, 0, 'inf', 0, 60);
      await open(page, 'low', { G, cam: { x: 0, z: 60, h: 40 } });
      await page.tap('#b1');
      await run(page, 2);
      await page.tap('#cards [data-u]');
      const before = await snap(page);
      await page.tap('#map-open');
      await expect(map(page)).toBeVisible();
      for (const at of [0, 1, 2, 3, 4]) await row(page, at).tap();
      const orders = (await page.locator('#map-orders').boundingBox())!;
      await page.touchscreen.tap(orders.x + 3, orders.y + 3);
      await row(page, SEA_WALL).tap();
      await truckKey(page).tap();
      await page.tap('#map-close');
      await run(page, 2);
      const after = await snap(page);
      expect(after.cam).toEqual(before.cam);
      expect(after.G.units[0].path).toEqual([]);
      expect(after.G.trucks[0].sector).toBe(SEA_WALL);
      await expect(selected(page)).toHaveCount(1);
    });
    test(`one tap on the small map still reaches a sector, ${held}`, async ({ page }) => {
      await open(page, 'low', { G: quietMatch(), cam: { x: 0, z: 60, h: 40 } });
      await page.tap('#b1');
      await run(page, 2);
      await page.tap(`[data-sector="${VILLAGE}"]`);
      await run(page, 2);
      await expect(map(page)).toHaveCount(0);
      await expect(page.locator('#supply')).toBeVisible();
      expect((await snap(page)).cam.z).toBeLessThan(-20);
    });
  });

test('every sector and key fits a finger on every screen, and nothing is cut or covered', async ({
  page,
}) => {
  const G = crowdedMatch();
  G.t = 50;
  G.units[0].hit = 52;
  await start(page, G);
  await openMap(page);
  await row(page, SEA_WALL).click();
  await expect(page.locator('#alert')).toBeVisible();
  for (const [width, height] of SCREENS) {
    await page.setViewportSize({ width, height });
    await run(page, 1);
    const screen = `${width} x ${height}`;
    const report = await map(page).evaluate((sheet) => {
      const inside = (box: DOMRect) =>
        box.left >= 0 &&
        box.top >= 0 &&
        box.right <= window.innerWidth &&
        box.bottom <= window.innerHeight;
      const boxOf = (element: Element) => element.getBoundingClientRect();
      const paper = boxOf(sheet.querySelector('[data-mark]')!.parentElement!);
      const badges = [...sheet.querySelectorAll('[data-mark]')].map(boxOf);
      const clash = (a: DOMRect, b: DOMRect) =>
        a.left < b.right - 0.5 &&
        b.left < a.right - 0.5 &&
        a.top < b.bottom - 0.5 &&
        b.top < a.bottom - 0.5;
      const buttons = [...sheet.querySelectorAll('button')];
      return {
        buttons: buttons.length,
        small: buttons.map(boxOf).map(({ width: w, height: h }) => Math.min(w, h)),
        outside: buttons.filter((button) => !inside(boxOf(button))).map(({ id }) => id),
        cut: [...sheet.querySelectorAll('button, h2, p, b, small')]
          .filter((e) => !e.closest('.sr-only') && e.scrollWidth > e.clientWidth + 1)
          .filter((e) => getComputedStyle(e).display !== 'inline')
          .map((e) => e.textContent),
        tall: [...sheet.querySelectorAll('[data-map-sector], #map-orders')]
          .filter((e) => e.scrollHeight > e.clientHeight + 1)
          .map((e) => e.textContent),
        marksOutside: badges.filter(
          (box) =>
            box.left < paper.left - 1 ||
            box.right > paper.right + 1 ||
            box.top < paper.top - 1 ||
            box.bottom > paper.bottom + 1,
        ).length,
        clashes: badges.flatMap((a, i) => badges.slice(i + 1).filter((b) => clash(a, b))).length,
      };
    });
    expect(report, screen).toMatchObject({
      buttons: 9,
      outside: [],
      cut: [],
      tall: [],
      marksOutside: 0,
      clashes: 0,
    });
    expect(Math.min(...report.small), screen).toBeGreaterThanOrEqual(SMALLEST_TOUCH_TARGET);
    expect(
      await overlaps(page, ['map-sectors', 'map-orders', 'map-close', 'map-clock', 'alert']),
      screen,
    ).toEqual([]);
  }
});

const PICTURES = [
  ['upright', { width: 390, height: 700 }],
  ['sideways', { width: 844, height: 390 }],
  ['laptop', { width: 1280, height: 720 }],
] as const;
for (const [held, viewport] of PICTURES)
  test.describe(`picture ${held}`, () => {
    const isPhone = held !== 'laptop';
    test.use({ viewport, isMobile: isPhone, hasTouch: isPhone });
    test(`picture ${held}`, async ({ page }) => {
      const G = crowdedMatch();
      G.t = 50;
      G.units[0].hit = 50;
      if (isPhone) {
        await open(page, 'low', { G, cam: { x: 0, z: 60, h: 40 } });
        await page.tap('#b1');
        await run(page, 2);
      } else await start(page, G);
      if (isPhone) await page.tap('#cards [data-u]');
      else await page.keyboard.press('1');
      if (isPhone) await page.tap('#map-open');
      else await openMap(page);
      if (isPhone) await row(page, SEA_WALL).tap();
      else await row(page, SEA_WALL).click();
      await run(page, 2);
      expect(await page.screenshot()).toMatchSnapshot(`command-map-${held}.png`);
    });
  });

test.describe('picture of Serang', () => {
  test.use({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
  test('picture of the landing in Serang', async ({ page }) => {
    const G = landing();
    for (const x of [-12, 0, 12]) place(G, 0, 'inf', x, 84);
    putOnStrongpoint(G, 1, 0);
    await open(page, 'low', { G, cam: { x: 0, z: 60, h: 40 } });
    await page.tap('#b1');
    await run(page, 2);
    await page.tap('#map-open');
    await row(page, BEACH).tap();
    await run(page, 2);
    expect(await page.screenshot()).toMatchSnapshot('command-map-serang.png');
  });
});
