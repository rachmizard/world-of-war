import { expect, test, type Page } from '@playwright/test';
import { CFG as C, Sim, type Kind, type Match, type Side } from '../../src/sim.ts';
import {
  FRAME,
  depotOf,
  open,
  overlaps,
  putCrate,
  putTruckOnTheRoad,
  run,
  runUndrawn,
  snap,
  takeBluff,
} from './harness.ts';

const BEACH = 0;
const SEA_WALL = 1;
const VILLAGE = 3;

test.use({ viewport: { width: 640, height: 600 } });

function quietMatch() {
  const G = Sim.newGame(5, 'easy', 1);
  G.units = [];
  return G;
}
function place(G: Match, side: Side, kind: Kind, x: number, z: number) {
  Sim.spawn(G, side, kind);
  const squad = G.units.at(-1)!;
  Object.assign(squad, { x, z, px: x, pz: z });
  return squad.id;
}
async function start(page: Page, G: Match, x = 0, z = 60, h = 40) {
  const errors = await open(page, 'low', { G, cam: { x, z, h } });
  await page.locator('#b1').click();
  await run(page, 2);
  return errors;
}
const sector = (page: Page, i: number) => page.locator(`[data-sector="${i}"]`);
const send = (page: Page) => page.locator('#truck-send');
const recall = (page: Page) => page.locator('#truck-recall');
const messages = (page: Page) => page.locator('#msg');
const truck = async (page: Page) => (await snap(page)).G.trucks[0];
const battleCentre = (page: Page) =>
  page.evaluate(() => {
    const isWide = matchMedia('(min-width: 1200px)').matches;
    const rail = document.getElementById('rail')!.getBoundingClientRect();
    const dock = document.getElementById('dock')!.getBoundingClientRect();
    const canvas = document.getElementById('ov') as HTMLCanvasElement;
    return { x: rail.left / 2, y: (isWide ? dock.top : canvas.clientHeight) / 2 };
  });
const wordsOnBattlefield = (page: Page) =>
  page.evaluate(async () => {
    const words: string[] = [];
    const P = CanvasRenderingContext2D.prototype;
    const { fillText } = P;
    P.fillText = function record(text, ...rest) {
      words.push(text);
      fillText.call(this, text, ...rest);
    };
    await window.rig.run(1, 47);
    P.fillText = fillText;
    return words;
  });

test('mouse sends, redirects and recalls the truck', async ({ page }) => {
  const errors = await start(page, quietMatch());
  await expect(page.locator('#supply')).toHaveCount(0);
  await sector(page, SEA_WALL).click();
  await expect(send(page)).toContainText('Kirim ke sini');
  await send(page).click();
  await expect(messages(page)).toContainText('Truk menuju Tembok laut');
  await expect(page.locator('#supply')).toHaveCount(0);
  await expect(sector(page, SEA_WALL)).toHaveAttribute('aria-label', /tujuan truk/);
  await run(page, 20);
  expect(await truck(page)).toMatchObject({ st: 'out', sector: SEA_WALL, loaded: true });

  await sector(page, BEACH).click();
  await expect(send(page)).toContainText('Alihkan ke sini');
  await send(page).click();
  expect(await truck(page)).toMatchObject({ st: 'out', sector: BEACH });

  await sector(page, BEACH).click();
  await expect(send(page)).toHaveAttribute('aria-pressed', 'true');
  await recall(page).click();
  expect(await truck(page)).toMatchObject({ st: 'back', sector: -1 });
  await expect(messages(page)).toContainText('Truk kembali ke markas');
  expect(errors).toEqual([]);
});

test('keyboard sends, redirects and recalls the truck', async ({ page }) => {
  await start(page, quietMatch(), 0, 50);
  await page.keyboard.press('t');
  await expect(page.locator('#supply')).toHaveAttribute('aria-label', 'Pasokan untuk Tembok laut');
  await expect(send(page)).toBeFocused();
  await page.keyboard.press('t');
  expect(await truck(page)).toMatchObject({ st: 'out', sector: SEA_WALL });
  await run(page, 10);
  await sector(page, BEACH).press('Enter');
  await page.keyboard.press('t');
  expect((await truck(page)).sector).toBe(BEACH);
  await page.keyboard.press('y');
  expect(await truck(page)).toMatchObject({ st: 'back', sector: -1 });
  await page.keyboard.press('t');
  await page.keyboard.press('Escape');
  await expect(page.locator('#supply')).toHaveCount(0);
  await expect(page.locator('#mt')).toBeHidden();
});

test('a refusal gives the reason and the way out', async ({ page }) => {
  await start(page, quietMatch());
  await sector(page, VILLAGE).click();
  await expect(send(page)).toHaveAttribute('aria-disabled', 'true');
  await expect(send(page)).toContainText('Bukan sektormu');
  await send(page).click({ force: true });
  await expect(messages(page)).toContainText('Truk hanya melayani sektormu. Rebut dulu Tebing.');
  expect(await truck(page)).toMatchObject({ st: 'home', sector: -1 });
  await expect(recall(page)).toHaveAttribute('aria-disabled', 'true');
  await recall(page).click({ force: true });
  await expect(messages(page)).toContainText('Pilih sektormu di peta untuk mengirimnya');
});

test('the truck delivers a crate, returns and waits while the crate stands', async ({ page }) => {
  await start(page, quietMatch());
  await sector(page, BEACH).click();
  await send(page).click();
  await runUndrawn(page, 30, FRAME);
  await run(page, 2);
  const { G } = await snap(page);
  expect(G.crates.map((crate) => crate.sector)).toEqual([BEACH]);
  expect(G.trucks[0]).toMatchObject({ st: 'home', sector: BEACH });
  await expect(sector(page, BEACH)).toHaveAttribute('aria-label', /ada petimu, tujuan truk/);
  await sector(page, BEACH).click();
  await expect(send(page)).toContainText('Menunggu');
  await expect(page.locator('#supply')).toContainText('Peti ada, truk menunggu');
});

test('a truck lost to the enemy counts down and comes back', async ({ page }) => {
  const G = quietMatch();
  putTruckOnTheRoad(G, 0, 0, 70);
  G.trucks[0].hp = 1;
  G.proj.push({ k: 'gren', s: 1, t: 0.05, T: 1, x: 0, z: 70, fx: 0, fz: 60 });
  await start(page, G);
  await run(page, 6);
  expect((await truck(page)).st).toBe('lost');
  await expect(page.locator('#msg [data-bad]')).toContainText('Trukmu hancur');
  await expect(page.locator('#truck-countdown')).toHaveText(/^Truk baru 4[45] dtk$/);
  await sector(page, SEA_WALL).click();
  await expect(send(page)).toContainText(/Siap 4[45] dtk/);
  await runUndrawn(page, C.truck.replaceSeconds, FRAME);
  await run(page, 2);
  await expect(page.locator('#truck-countdown')).toHaveCount(0);
  expect((await truck(page)).st).not.toBe('lost');
});

test('an attack on the truck gives a warning, in view and out of view', async ({ page }) => {
  const G = quietMatch();
  putTruckOnTheRoad(G, 0, 0, 60);
  G.t = 50;
  G.trucks[0].hit = 50;
  await start(page, G, 0, 60);
  expect(await wordsOnBattlefield(page)).toContain('Truk diserang!');
  await expect(page.locator('#alert')).toHaveCount(0);
  await sector(page, 4).click();
  await run(page, 4);
  await expect(page.locator('#alert')).toContainText('Truk diserang');
  await page.locator('#alert').click();
  await run(page, 4);
  expect((await snap(page)).cam.z).toBeGreaterThan(50);
});

test('the truck is not a squad: no card, no selection', async ({ page }) => {
  const G = quietMatch();
  putTruckOnTheRoad(G, 0, 0, 60);
  const squad = place(G, 0, 'inf', -12, 60);
  await start(page, G, 0, 60);
  const { x, y } = await battleCentre(page);
  const picked = page.locator('#cards [aria-pressed=true]');
  await page.mouse.click(x, y);
  await page.mouse.dblclick(x, y - 20);
  await expect(picked).toHaveCount(0);
  await page.keyboard.press('q');
  await expect(picked).toHaveCount(1);
  await expect(page.locator('#cards [data-u]')).toHaveCount(1);
  await page.mouse.click(x, y - 12, { button: 'right' });
  const ordered = (await snap(page)).G.units.find(({ id }) => id === squad)!;
  expect(ordered).toMatchObject({ st: 'move', focus: 0 });
});

test('squads attack an enemy truck by order', async ({ page }) => {
  const G = quietMatch();
  takeBluff(G);
  putTruckOnTheRoad(G, 1, 0, -20);
  const squad = place(G, 0, 'inf', 0, -8);
  await start(page, G, 0, -20);
  await run(page, 4);
  await page.keyboard.press('1');
  const { x, y } = await battleCentre(page);
  await page.mouse.click(x, y - 8, { button: 'right' });
  const { G: after } = await snap(page);
  expect(after.units.find(({ id }) => id === squad)!.focus).toBe(after.trucks[1].id);
});

test('infantry loots an enemy crate by order, and not while it is contested', async ({ page }) => {
  const G = quietMatch();
  takeBluff(G);
  putCrate(G, VILLAGE);
  const [x, z] = depotOf(G, VILLAGE, 1);
  const enemy = place(G, 1, 'inf', x + 3, z);
  place(G, 0, 'inf', x - 3, z + 1);
  await start(page, G, x, z);
  await run(page, 4);
  expect(await wordsOnBattlefield(page)).toContain('Diperebutkan. Usir musuh dulu');
  await sector(page, VILLAGE).click();
  await expect(page.locator('#supply')).toContainText('Peti sedang diperebutkan');

  const cleared = (await snap(page)).G;
  cleared.units = cleared.units.filter(({ id }) => id !== enemy);
  Object.assign(cleared.units[0], { x: x - 12, px: x - 12, sup: 0, hp: C.U.inf.hp });
  const before = cleared.sd[0].sup;
  const next = await page.context().newPage();
  await start(next, cleared, x, z);
  await next.keyboard.press('1');
  const { x: atX, y: atY } = await battleCentre(next);
  await next.mouse.click(atX, atY - 6, { button: 'right' });
  await runUndrawn(next, 14, FRAME);
  await run(next, 2);
  const { G: looted } = await snap(next);
  expect(looted.crates).toEqual([]);
  expect(looted.sd[0].sup).toBeGreaterThan(before + C.crate.lootSupplies);
});

test('the player is told that the sector fell and the truck turned back', async ({ page }) => {
  const G = quietMatch();
  takeBluff(G);
  putTruckOnTheRoad(G, 0, 0, 50);
  takeBluff(G, 1);
  await start(page, G);
  await expect(messages(page)).toContainText('Tebing jatuh. Truk kembali');
  expect((await truck(page)).st).toBe('back');
});

const SCREENS = [
  [320, 568],
  [360, 640],
  [390, 844],
  [568, 320],
  [667, 375],
  [844, 390],
  [1024, 768],
  [1280, 720],
];
const SMALLEST_TOUCH_TARGET = 43;
test('the supply orders fit a finger, cover nothing and leave the battle visible', async ({
  page,
}) => {
  const G = quietMatch();
  place(G, 0, 'inf', 0, 60);
  await start(page, G);
  await page.keyboard.press('1');
  await sector(page, SEA_WALL).click();
  for (const [width, height] of SCREENS) {
    await page.setViewportSize({ width, height });
    await run(page, 1);
    const screen = `${width} x ${height}`;
    const keys = await page.locator('#supply button').evaluateAll((all) =>
      all.map((key) => {
        const { width: w, height: h } = key.getBoundingClientRect();
        return { side: Math.min(w, h), isCut: key.scrollWidth > key.clientWidth };
      }),
    );
    expect(keys, screen).toHaveLength(3);
    for (const { side, isCut } of keys) {
      expect(side, screen).toBeGreaterThanOrEqual(SMALLEST_TOUCH_TARGET);
      expect(isCut, screen).toBe(false);
    }
    expect(
      await overlaps(page, ['supply', 'goal', 'system', 'rail', 'orders', 'dock']),
      screen,
    ).toEqual([]);
    const isLowestPhone = height === 320;
    if (isLowestPhone) continue;
    const { x, y } = await battleCentre(page);
    const inTheMiddle = await page.evaluate(
      ([left, top]) => document.elementFromPoint(left, top)?.id,
      [x, y],
    );
    expect(inTheMiddle, screen).toBe('ov');
  }
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
  test('touch sends, redirects and recalls the truck', async ({ page }) => {
    await open(page, 'low', { G: quietMatch(), cam: { x: 0, z: 60, h: 40 } });
    await page.tap('#b1');
    await run(page, 2);
    await sector(page, SEA_WALL).tap();
    await expect(page.locator('#supply kbd')).toHaveCount(0);
    await send(page).tap();
    expect(await truck(page)).toMatchObject({ st: 'out', sector: SEA_WALL });
    await sector(page, BEACH).tap();
    await send(page).tap();
    expect(await truck(page)).toMatchObject({ st: 'out', sector: BEACH });
    await sector(page, BEACH).tap();
    await recall(page).tap();
    expect(await truck(page)).toMatchObject({ st: 'back', sector: -1 });
    await sector(page, BEACH).tap();
    await page.locator('#supply-close').tap();
    await expect(page.locator('#supply')).toHaveCount(0);
  });
});
