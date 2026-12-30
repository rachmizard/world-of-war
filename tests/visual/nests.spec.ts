import { expect, test, type Page } from '@playwright/test';
import { CFG, Sim, type Kind, type Match } from '../../src/sim.ts';
import { open, run, siegeOfHeadquarters, snap } from './harness.ts';

const ENEMY_HEADQUARTERS = -66;
const OWN_HEADQUARTERS = 72;
const GUARDED_BY_TWO = 'Markas dijaga 2 senapan mesin. Hancurkan dengan tank atau granat.';
const GUARDED_BY_ONE = 'Markas dijaga 1 senapan mesin. Hancurkan dengan tank atau granat.';
const WHERE_SQUADS_STAND = -48;

test.use({ viewport: { width: 640, height: 600 } });

function siege(...kinds: Kind[]) {
  const G = siegeOfHeadquarters();
  kinds.forEach((kind, i) => {
    Sim.spawn(G, 0, kind);
    const x = (i - (kinds.length - 1) / 2) * 8;
    const z = WHERE_SQUADS_STAND;
    Object.assign(G.units.at(-1)!, { x, z, px: x, pz: z });
  });
  return G;
}
async function start(page: Page, G: Match, z = ENEMY_HEADQUARTERS) {
  const errors = await open(page, 'low', { G, cam: { x: 0, z, h: 40 } });
  await page.locator('#b1').dispatchEvent('click');
  await run(page, 3);
  return errors;
}
const goal = (page: Page) => page.locator('#goal');
const messages = (page: Page) => page.locator('#msg');
const pickEveryone = (page: Page) => page.keyboard.press('q');
const PLATE_COLOURS = { own: '#1d5fa8', enemy: '#b0301a' };
async function nestPlates(page: Page) {
  const drawn = await page.evaluate(async () => {
    const plates: { x: number; y: number; colour: string; health: number }[] = [];
    const P = CanvasRenderingContext2D.prototype;
    const { fill, fillRect } = P;
    let latest: { x: number; y: number; colour: string } | null = null;
    P.fill = function record(this: CanvasRenderingContext2D, ...args: unknown[]) {
      const { e, f, a } = this.getTransform();
      if (a === 1) latest = { x: e, y: f, colour: String(this.fillStyle) };
      (fill as (...rest: unknown[]) => void).apply(this, args);
    };
    P.fillRect = function record(x, y, width, height) {
      const isHealthBar = height === 4 && !!latest;
      if (isHealthBar) plates.push({ ...latest!, health: width / 38 });
      fillRect.call(this, x, y, width, height);
    };
    await window.rig.run(1, 47);
    Object.assign(P, { fill, fillRect });
    return plates;
  });
  return drawn;
}
const enemyPlates = async (page: Page) =>
  (await nestPlates(page)).filter(({ colour }) => colour === PLATE_COLOURS.enemy);

test('nests of the enemy are marked with their health, and the goal line counts them', async ({
  page,
}) => {
  const G = siege('inf');
  G.nests.find(({ s }) => s === 1)!.hp = CFG.nest.hp / 4;
  const errors = await start(page, G);
  await expect(goal(page)).toHaveText(GUARDED_BY_TWO);
  const healths = (await enemyPlates(page)).map(({ health }) => health).sort((a, b) => a - b);
  expect(healths).toHaveLength(2);
  expect(healths[0]).toBeCloseTo(0.25, 1);
  expect(healths[1]).toBeCloseTo(1, 1);
  expect(errors).toEqual([]);
});

test('a click on a nest sends a tank, which destroys it, and the goal line follows', async ({
  page,
}) => {
  await start(page, siege('tank'));
  await pickEveryone(page);
  const [plate] = await enemyPlates(page);
  await page.mouse.click(plate.x, plate.y, { button: 'right' });
  await run(page, 1);
  const { focus } = (await snap(page)).G.units[0];
  expect((await snap(page)).G.nests.some(({ id, s }) => id === focus && s === 1)).toBe(true);
  const nestsLeft = async () => Sim.nestsOf((await snap(page)).G, 1).length;
  for (let seconds = 0; seconds < 40 && (await nestsLeft()) === 2; seconds += 2)
    await page.evaluate(() => window.rig.runUndrawn(2, 47));
  await run(page, 2);
  const { G } = await snap(page);
  expect(Sim.nestsOf(G, 1)).toHaveLength(1);
  expect(await enemyPlates(page)).toHaveLength(1);
});

test('the goal line follows the number of nests left', async ({ page }) => {
  const G = siege('inf');
  Sim.nestsOf(G, 1)[0].hp = 0;
  await start(page, G);
  await expect(goal(page)).toHaveText(GUARDED_BY_ONE);
});

test('a machine-gun crew sent to a nest is refused with the way out', async ({ page }) => {
  await start(page, siege('mg'));
  await pickEveryone(page);
  const [plate] = await enemyPlates(page);
  await page.mouse.click(plate.x, plate.y, { button: 'right' });
  await run(page, 1);
  await expect(messages(page)).toContainText('Kirim tank atau infanteri dengan granat.');
  expect((await snap(page)).G.units[0].focus).toBe(0);
});

test('own nests are marked, take no card and cannot be selected', async ({ page }) => {
  await start(page, siege('inf'), OWN_HEADQUARTERS);
  const own = (await nestPlates(page)).filter(({ colour }) => colour === PLATE_COLOURS.own);
  expect(own).toHaveLength(2);
  await page.mouse.click(own[0].x, own[0].y);
  await run(page, 1);
  await expect(page.locator('#cards [aria-pressed=true]')).toHaveCount(0);
  await expect(page.locator('#cards [data-u]')).toHaveCount(1);
});

test('the loss of an own nest is reported with what is left', async ({ page }) => {
  const G = siege('inf');
  const [nest] = Sim.nestsOf(G, 0);
  nest.hp = 1;
  const { x, z } = nest;
  G.proj.push({ k: 'gren', s: 1, t: 0.06, T: 1.3, x, z, fx: x, fz: z - 12 });
  await start(page, G, OWN_HEADQUARTERS);
  await expect(messages(page)).toContainText('Senapan mesin markasmu hancur. Sisa 1.');
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
  test('a tap on a nest makes infantry throw a grenade at it', async ({ page }) => {
    await start(page, siege('inf'));
    await page.tap('#cards [data-u]');
    await run(page, 1);
    const [plate] = await enemyPlates(page);
    await page.touchscreen.tap(plate.x, plate.y);
    await page.evaluate(() => window.rig.runUndrawn(9, 47));
    await run(page, 2);
    const { G } = await snap(page);
    expect(Sim.nestsOf(G, 1).some(({ hp }) => hp <= CFG.nest.hp / 2)).toBe(true);
  });
});
