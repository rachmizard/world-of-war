import { expect, test, type Page } from '@playwright/test';
import { CFG, Sim, type Match } from '../../src/sim.ts';
import {
  FRAME,
  depotOf,
  open,
  overlaps,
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

const BEACH = 0;
const SEA_WALL = 1;
const BLUFF = 2;
const HEADQUARTERS = { x: 0, z: 78 };
const LOCKING_METRES = 13;
const SMALLEST_TOUCH_TARGET = 43;
const SCREENS = [
  [320, 568],
  [360, 640],
  [375, 667],
  [393, 660],
  [393, 852],
  [568, 320],
  [667, 375],
  [750, 342],
  [852, 393],
  [1024, 768],
  [1280, 720],
];

test.use({ viewport: { width: 640, height: 600 } });

const rallyKey = (page: Page) => page.locator('#rally');
const flagOn = (page: Page, i: number) => sector(page, i).locator('[data-rally]');
const flagAtHeadquarters = (page: Page) => page.locator('#res [data-rally]');
async function rallySector(page: Page) {
  const { G } = await snap(page);
  return Sim.rallyPoint(G, 0)?.sector;
}
function garrisonMatch(at = SEA_WALL) {
  const G = quietMatch();
  putGarrison(G, at);
  const [x, z] = depotOf(G, at, 0);
  return { G, x, z };
}
function rallyMatch() {
  const { G, x, z } = garrisonMatch();
  Sim.setRally(G, 0, SEA_WALL);
  return { G, x, z };
}
async function startTouch(page: Page, G: Match, x: number, z: number) {
  const errors = await open(page, 'low', { G, cam: { x, z, h: 40 } });
  await page.tap('#b1');
  await run(page, 2);
  return errors;
}
async function middle(page: Page) {
  const { x, y } = await battleCentre(page);
  return [x, y - 6] as const;
}
const FINGERS = [
  ['upright', { width: 393, height: 700 }],
  ['sideways', { width: 852, height: 393 }],
] as const;

for (const [held, viewport] of FINGERS)
  test.describe(`phone ${held}`, () => {
    test.use({ viewport, isMobile: true, hasTouch: true });
    test(`one tap on a garrison makes it the rally point, ${held}`, async ({ page }) => {
      const { G, x, z } = garrisonMatch();
      const errors = await startTouch(page, G, x, z);
      await expect(flagAtHeadquarters(page)).toBeVisible();
      expect(await wordsOnBattlefield(page)).not.toContain('Titik kumpul');
      await page.touchscreen.tap(...(await middle(page)));
      await run(page, 2);
      expect(await rallySector(page)).toBe(SEA_WALL);
      await expect(messages(page)).toContainText('Regu baru tiba di garnisun Tembok laut.');
      await expect(flagOn(page, SEA_WALL)).toBeVisible();
      await expect(flagAtHeadquarters(page)).toHaveCount(0);
      await expect(sector(page, SEA_WALL)).toHaveAttribute('aria-label', /titik kumpul/);
      expect(await wordsOnBattlefield(page)).toContain('Titik kumpul');
      expect(errors).toEqual([]);
    });
    test(`one tap on headquarters makes it the rally point again, ${held}`, async ({ page }) => {
      const { G } = rallyMatch();
      await startTouch(page, G, 0, 83);
      const seen = await snap(page);
      const [x, y] = await middle(page);
      const metresAbove = seen.cam.z - 83;
      expect(Math.abs(metresAbove)).toBeLessThan(8);
      await expect(flagAtHeadquarters(page)).toHaveCount(0);
      const badge = await headquartersBadge(page);
      expect(Math.hypot(badge.x - x, badge.y - y)).toBeLessThan(200);
      await page.touchscreen.tap(badge.x, badge.y);
      await run(page, 2);
      expect(await rallySector(page)).toBeUndefined();
      await expect(messages(page)).toContainText('Regu baru tiba di markas.');
      await expect(flagAtHeadquarters(page)).toBeVisible();
      expect(await wordsOnBattlefield(page)).toContain('Titik kumpul');
    });
    test(`with a squad selected a tap on the own garrison still means move, ${held}`, async ({
      page,
    }) => {
      const { G, x, z } = garrisonMatch();
      const id = place(G, 0, 'inf', x - 12, z + 4);
      await startTouch(page, G, x, z);
      await page.tap(`#cards [data-u="${id}"]`);
      await page.touchscreen.tap(...(await middle(page)));
      await run(page, 1);
      expect(await rallySector(page)).toBeUndefined();
      expect((await snap(page)).G.units[0].st).toBe('move');
      await sector(page, SEA_WALL).tap();
      await rallyKey(page).tap();
      expect(await rallySector(page)).toBe(SEA_WALL);
      await expect(page.locator(`#cards [data-u="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
    });
  });

async function headquartersBadge(page: Page) {
  const badges = await page.evaluate(async () => {
    const found: { x: number; y: number }[] = [];
    const P = CanvasRenderingContext2D.prototype;
    const { fill } = P;
    const badgeScale = 27 / 32;
    P.fill = function record(this: CanvasRenderingContext2D, ...args: unknown[]) {
      const { a, d, e, f } = this.getTransform();
      const density = this.canvas.width / this.canvas.clientWidth;
      if (Math.abs(a / density - badgeScale) < 0.001 && a === d)
        found.push({ x: e / density + 13.5, y: f / density + 13.5 });
      (fill as (...rest: unknown[]) => void).apply(this, args);
    };
    await window.rig.run(1, 47);
    P.fill = fill;
    return found;
  });
  const [drawnFirst] = badges;
  return drawnFirst;
}

test('a click, the panel and K choose the rally point, and choosing it again goes back', async ({
  page,
}) => {
  const { G, x, z } = garrisonMatch();
  await start(page, G, x, z);
  await page.mouse.click(...(await middle(page)));
  expect(await rallySector(page)).toBe(SEA_WALL);

  await sector(page, SEA_WALL).click();
  await expect(page.locator('#supply')).toContainText('Regu baru tiba di sini');
  await expect(rallyKey(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(rallyKey(page)).toContainText('Dipakai');
  await rallyKey(page).click();
  expect(await rallySector(page)).toBeUndefined();
  await expect(messages(page)).toContainText('Regu baru tiba di markas.');
  await expect(page.locator('#supply')).toHaveCount(0);

  await sector(page, SEA_WALL).click();
  await expect(rallyKey(page)).toContainText('Pasang');
  await page.keyboard.press('k');
  expect(await rallySector(page)).toBe(SEA_WALL);
  await page.keyboard.press('k');
  expect(await rallySector(page)).toBeUndefined();
});

test('a right click on the own garrison is an order, and leaves the rally point alone', async ({
  page,
}) => {
  const { G, x, z } = garrisonMatch();
  place(G, 0, 'inf', x - 12, z + 4);
  await start(page, G, x, z);
  await page.keyboard.press('1');
  await page.mouse.click(...(await middle(page)), { button: 'right' });
  await run(page, 1);
  expect((await snap(page)).G.units[0].st).toBe('move');
  expect(await rallySector(page)).toBeUndefined();
});

test('every refusal gives the reason and the way out', async ({ page }) => {
  const { G, x, z } = garrisonMatch();
  place(G, 1, 'mg', x, z - LOCKING_METRES);
  await start(page, G, x, z);
  await run(page, 2);
  const reason = 'Garnisun di Tembok laut terkunci. Usir musuh di dekatnya.';
  await sector(page, SEA_WALL).click();
  await expect(rallyKey(page)).toHaveAttribute('aria-disabled', 'true');
  await expect(rallyKey(page)).toContainText('Terkunci');
  await rallyKey(page).click({ force: true });
  await expect(messages(page)).toContainText(reason);
  await sector(page, BLUFF).click();
  await page.keyboard.press('k');
  await expect(messages(page)).toContainText('Titik kumpul hanya bisa di sektormu.');
  expect(await rallySector(page)).toBeUndefined();
});

test('without a garrison K says how to get one', async ({ page }) => {
  await start(page, quietMatch());
  await page.keyboard.press('k');
  await expect(messages(page)).toContainText('Belum ada garnisun. Kirim truk ke sektormu');
});

test('new squads arrive at the rally point, and the message says where', async ({ page }) => {
  const { G, x, z } = rallyMatch();
  G.sd[0].sup = 400;
  Sim.buy(G, 0, 'inf');
  await start(page, G, x, z);
  await runUndrawn(page, CFG.U.inf.build, FRAME);
  await run(page, 2);
  await expect(messages(page)).toContainText('Infanteri siap di garnisun Tembok laut');
  const { G: after } = await snap(page);
  expect(after.units).toHaveLength(1);
  expect(Sim.D(after.units[0], { x, z })).toBeLessThan(8);
});

test('when the rally point locks the player is told, and a squad on order arrives at headquarters', async ({
  page,
}) => {
  const { G, x, z } = rallyMatch();
  G.sd[0].sup = 100;
  Sim.buy(G, 0, 'inf');
  place(G, 1, 'mg', x, z - LOCKING_METRES);
  await start(page, G, HEADQUARTERS.x, HEADQUARTERS.z);
  await run(page, 3);
  await expect(page.locator('#msg [data-bad]')).toHaveText(
    'Garnisun di Tembok laut terkunci. Regu baru tiba di markas.',
  );
  await expect(flagOn(page, SEA_WALL)).toHaveCount(0);
  await expect(flagAtHeadquarters(page)).toBeVisible();
  await expect(sector(page, SEA_WALL)).toHaveAttribute('aria-label', /titik kumpul tertutup/);
  expect(await wordsOnBattlefield(page)).toContain('Regu baru tiba di sini');
  await runUndrawn(page, CFG.U.inf.build, FRAME);
  await run(page, 2);
  await expect(messages(page)).toContainText(
    'Infanteri siap di markas. Garnisun Tembok laut terkunci.',
  );
  const { G: after } = await snap(page);
  expect(after.units.filter(({ s }) => !s)).toHaveLength(1);
  expect(after.sd[0].q).toHaveLength(0);
  expect(await rallySector(page)).toBe(SEA_WALL);
  await sector(page, SEA_WALL).click();
  await expect(page.locator('#supply')).toContainText('Titik kumpul terkunci. Usir musuh');
});

test('when the rally point opens again it is used again', async ({ page }) => {
  const { G, x, z } = rallyMatch();
  G.garrisons[0].isLocked = true;
  await start(page, G, x, z);
  await run(page, 2);
  await expect(messages(page)).toContainText(
    'Garnisun di Tembok laut terbuka lagi. Regu baru tiba di sana.',
  );
  await expect(flagOn(page, SEA_WALL)).toBeVisible();
});

test('when the rally point is destroyed the player is told where squads arrive', async ({
  page,
}) => {
  const { G, x, z } = rallyMatch();
  G.garrisons[0].razed = 0.99;
  place(G, 1, 'inf', x + 2, z);
  await start(page, G, x, z);
  await run(page, 6);
  await expect(page.locator('#msg [data-bad]').last()).toHaveText(
    'Garnisunmu di Tembok laut dihancurkan infanteri musuh. Regu baru tiba di markas.',
  );
  await expect(flagAtHeadquarters(page)).toBeVisible();
  expect(await rallySector(page)).toBeUndefined();
});

test('Mundur names the place, and a locked garrison sends the squad on', async ({ page }) => {
  const { G, x, z } = garrisonMatch();
  putGarrison(G, BEACH);
  place(G, 0, 'inf', x + 8, z - 24);
  const enemy = place(G, 1, 'mg', 24, z - 14);
  await start(page, G, x, z);
  await page.keyboard.press('1');
  await page.keyboard.press('r');
  await expect(messages(page)).toContainText('Mundur ke garnisun Tembok laut.');
  const { G: later } = await snap(page);
  Object.assign(
    later.units.find(({ id }) => id === enemy)!,
    { x: x + 4, z: z - LOCKING_METRES },
  );
  const next = await page.context().newPage();
  await start(next, later, x, z);
  await run(next, 3);
  await expect(messages(next)).toContainText(
    'Garnisun tujuan tertutup. Regu 1 mundur ke garnisun Pantai.',
  );
});

test('the bluff can be the rally point of a squad that retreats from the village', async ({
  page,
}) => {
  const G = quietMatch();
  takeBluff(G);
  putGarrison(G, BLUFF);
  const [x, z] = depotOf(G, BLUFF, 0);
  const id = place(G, 0, 'inf', x + 4, z - 12);
  G.units[0].hp = 40;
  await start(page, G, x, z);
  await page.keyboard.press('1');
  await page.keyboard.press('r');
  await runUndrawn(page, 8, FRAME);
  await run(page, 2);
  const { G: after } = await snap(page);
  const squad = after.units.find((u) => u.id === id)!;
  expect(squad.st).toBe('idle');
  expect(Sim.D(squad, { x, z })).toBeLessThan(CFG.recover.reach);
  expect(squad.hp).toBeGreaterThan(60);
});

test('the rally button fits a finger on every screen and covers nothing', async ({ page }) => {
  const { G, x, z } = rallyMatch();
  place(G, 0, 'inf', 0, 60);
  await start(page, G, x, z);
  await page.keyboard.press('1');
  await sector(page, SEA_WALL).click();
  for (const [width, height] of SCREENS) {
    await page.setViewportSize({ width, height });
    await run(page, 1);
    const screen = `${width} x ${height}`;
    const keys = await page.locator('#supply button, #res, [data-sector="1"]').evaluateAll((all) =>
      all.map((key) => {
        const { width: w, height: h } = key.getBoundingClientRect();
        return { side: Math.min(w, h), isCut: key.scrollWidth > key.clientWidth };
      }),
    );
    expect(keys, screen).toHaveLength(6);
    for (const { side, isCut } of keys) {
      expect(side, screen).toBeGreaterThanOrEqual(SMALLEST_TOUCH_TARGET);
      expect(isCut, screen).toBe(false);
    }
    const panels = ['supply', 'goal', 'system', 'rail', 'orders', 'dock'];
    expect(await overlaps(page, panels), screen).toEqual([]);
  }
});
