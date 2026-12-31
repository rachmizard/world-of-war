import { expect, test, type Page } from '@playwright/test';
import { Sim } from '../../src/sim.ts';
import {
  FRAME,
  open,
  putCrate,
  putDrop,
  putGarrison,
  putTruckOnTheRoad,
  run,
  runUndrawn,
  snap,
} from './harness.ts';

const VERSION_WITHOUT_FRONT_HISTORY = 5;
const VERSION_WITHOUT_TRUCKS = 6;
const VERSION_WITHOUT_GARRISONS = 7;
const VERSION_WITHOUT_NESTS = 8;
const VERSION_WITHOUT_RALLY_POINT = 9;
const VERSION_WITHOUT_ATTACKER = 10;

test.use({ viewport: { width: 640, height: 600 } });

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const title = (page: Page) => page.locator('#mt');
const storedMatch = (page: Page) => page.evaluate(() => localStorage.getItem('wow.match'));

async function startMatch(page: Page) {
  const errors = await open(page, 'low');
  await button(page, 'Tekan untuk mulai').click();
  await button(page, 'Lawan komputer').click();
  await button(page, /^Lanjut$/).click();
  await page.getByRole('switch', { name: /panduan/ }).click();
  await button(page, 'Mulai bertempur').click();
  await run(page, 10);
  return errors;
}
async function reload(page: Page) {
  await page.reload();
  await page.evaluate(async (milliseconds) => {
    await window.rig.settle();
    await window.rig.run(2, milliseconds);
  }, FRAME);
}
async function reloadToMenu(page: Page) {
  await reload(page);
  await button(page, 'Tekan untuk mulai').click();
}
async function changeStoredMatch(page: Page, change: object) {
  const stored = JSON.parse((await storedMatch(page))!);
  Object.assign(stored.G, change);
  await page.addInitScript((text) => {
    if (sessionStorage.getItem('changed')) return;
    sessionStorage.setItem('changed', 'yes');
    localStorage.setItem('wow.match', text);
  }, JSON.stringify(stored));
}

test('a reload continues the same match, paused', async ({ page }) => {
  const errors = await startMatch(page);
  await page.keyboard.press('q');
  await page.keyboard.press('Shift+Digit4');
  await page.keyboard.press('x');
  await page.keyboard.down('d');
  await run(page, 6);
  await page.keyboard.up('d');
  await page.mouse.move(320, 200);
  await run(page, 20);
  const before = await snap(page);
  await reloadToMenu(page);
  await expect(page.locator('#continue')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('Jeda');
  expect(await snap(page)).toEqual(before);
  await run(page, 4);
  expect((await snap(page)).G.t).toBe(before.G.t);
  await button(page, /^Lanjut$/).click();
  await page.keyboard.press('4');
  await expect(page.locator('#cards [aria-pressed=true]')).toHaveCount(
    before.G.units.filter((unit) => !unit.s).length,
  );
  await run(page, 4);
  expect((await snap(page)).G.t).toBeGreaterThan(before.G.t);
  expect(errors).toEqual([]);
});

test('a running match is saved without leaving the page', async ({ page }) => {
  await startMatch(page);
  expect(await storedMatch(page)).toBeNull();
  await page.evaluate(() => window.rig.run(50, 100));
  expect(JSON.parse((await storedMatch(page))!).G.t).toBeGreaterThan(4);
});

test('leaving keeps the match until the player discards it', async ({ page }) => {
  await startMatch(page);
  const leave = async () => {
    await run(page, 2);
    await button(page, 'Keluar ke menu').click();
    await expect(page.getByText('Pertempuran ini tersimpan')).toBeVisible();
  };
  await page.click('#pause');
  await leave();
  await button(page, 'Ya, keluar').click();
  await button(page, /^Lanjutkan/).click();
  await expect(title(page)).toHaveText('Jeda');
  await leave();
  await button(page, 'Hapus dan keluar').click();
  await expect(button(page, 'Lawan komputer')).toBeVisible();
  await expect(page.locator('#continue')).toHaveCount(0);
  await reloadToMenu(page);
  await expect(button(page, 'Lawan komputer')).toBeVisible();
  await expect(page.locator('#continue')).toHaveCount(0);
});

test('a new match replaces the saved one after a warning', async ({ page }) => {
  await startMatch(page);
  await reloadToMenu(page);
  await button(page, 'Lawan komputer').click();
  await button(page, /^Lanjut$/).click();
  await expect(page.locator('#replaces')).toBeVisible();
  await button(page, 'Mulai bertempur').click();
  expect(await storedMatch(page)).toBeNull();
  expect((await snap(page)).G.t).toBeLessThan(0.5);
});

test('nests, garrisons, the rally point, a crate and a truck on the road survive a reload together', async ({
  page,
}) => {
  const errors = await startMatch(page);
  await page.click('#pause');
  await run(page, 2);
  const { G } = await snap(page);
  putGarrison(G, 0);
  Sim.setRally(G, 0, 0);
  putCrate(G, 1);
  putTruckOnTheRoad(G, 0, 2, 40);
  const [damaged] = Sim.nestsOf(G, 0);
  const [destroyed] = Sim.nestsOf(G, 1);
  damaged.hp = 50;
  Object.assign(destroyed, { hp: 0, hit: 0 });
  const { nests, garrisons, crates, trucks, ids, sd } = G;
  await changeStoredMatch(page, { nests, garrisons, crates, trucks, ids, sd });
  await reloadToMenu(page);
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('Jeda');
  expect((await snap(page)).G).toMatchObject({ v: 12, nests, garrisons, crates, trucks });
  await button(page, /^Lanjut$/).click();
  await run(page, 4);
  const { G: after } = await snap(page);
  expect(after.t).toBeGreaterThan(G.t);
  expect(Sim.nestsOf(after, 0).map(({ hp }) => hp)).toContain(50);
  expect(Sim.nestsOf(after, 1)).toHaveLength(1);
  expect(after.garrisons).toHaveLength(1);
  expect(Sim.arrivalPoint(after, 0)?.sector).toBe(0);
  expect(errors).toEqual([]);
});

test('a supply drop in the air survives a reload and lands', async ({ page }) => {
  const errors = await startMatch(page);
  await page.click('#pause');
  await run(page, 2);
  const { G } = await snap(page);
  putDrop(G, 0, 1, 6);
  const { drops, ids, sd } = G;
  await changeStoredMatch(page, { drops, ids, sd });
  await reloadToMenu(page);
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('Jeda');
  const { G: restored } = await snap(page);
  expect(restored).toMatchObject({ v: 12, drops });
  expect(restored.sd[0].dropReadyAt).toBe(sd[0].dropReadyAt);
  await button(page, /^Lanjut$/).click();
  await runUndrawn(page, 7, FRAME);
  await run(page, 2);
  const { G: after } = await snap(page);
  expect(after.drops).toEqual([]);
  const { id } = drops[0];
  expect(after.crates.find((crate) => crate.id === id)).toMatchObject({ sector: 1 });
  expect(errors).toEqual([]);
});

test('the history of the front line survives a reload', async ({ page }) => {
  await startMatch(page);
  await page.click('#pause');
  await run(page, 2);
  const lostSectors = [0, 1, 1, 1, 1].map((own) => ({ own, opensAt: 0 }));
  await changeStoredMatch(page, {
    t: 700,
    left: 0.3,
    sectors: lostSectors,
    front: [
      { t: 0, own: [0, 0, -1, 1, 1] },
      { t: 75, own: [0, 0, 1, 1, 1] },
      { t: 300, own: [0, 1, 1, 1, 1] },
    ],
  });
  await reloadToMenu(page);
  await button(page, /^Lanjutkan/).click();
  await button(page, /^Lanjut$/).click();
  await run(page, 12);
  await expect(title(page)).toHaveText('Kalah');
  await expect(page.locator('#front')).toContainText(
    '5:00: musuh merebut Tembok laut. Kamu 1 sektor, musuh 4.',
  );
});

test('a finished match leaves no save', async ({ page }) => {
  await startMatch(page);
  await page.click('#pause');
  await run(page, 2);
  await changeStoredMatch(page, {
    sectors: Array.from({ length: 5 }, () => ({ own: 0, opensAt: 0 })),
  });
  await reloadToMenu(page);
  await button(page, /^Lanjutkan/).click();
  await button(page, /^Lanjut$/).click();
  await run(page, 4);
  await expect(title(page)).toHaveText('Menang');
  expect(await storedMatch(page)).toBeNull();
  await reloadToMenu(page);
  await expect(button(page, 'Lawan komputer')).toBeVisible();
  await expect(page.locator('#continue')).toHaveCount(0);
});

for (const v of [
  VERSION_WITHOUT_FRONT_HISTORY,
  VERSION_WITHOUT_TRUCKS,
  VERSION_WITHOUT_GARRISONS,
  VERSION_WITHOUT_NESTS,
  VERSION_WITHOUT_RALLY_POINT,
  VERSION_WITHOUT_ATTACKER,
])
  test(`a save from version ${v} is dropped with a message`, async ({ page }) => {
    const errors = await startMatch(page);
    await page.click('#pause');
    await run(page, 2);
    await changeStoredMatch(page, { v });
    await reloadToMenu(page);
    await expect(page.locator('#dropped')).toContainText('versi ini');
    expect(await storedMatch(page)).toBeNull();
    await expect(page.locator('#continue')).toHaveCount(0);
    await reloadToMenu(page);
    await expect(button(page, 'Lawan komputer')).toBeVisible();
    await expect(page.locator('#dropped')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

test('a damaged save is dropped instead of stopping the game', async ({ page }) => {
  const errors = await startMatch(page);
  await page.click('#pause');
  await run(page, 2);
  await changeStoredMatch(page, { sd: null });
  await reloadToMenu(page);
  await button(page, /^Lanjutkan/).click();
  await run(page, 2);
  await expect(page.locator('#dropped')).toBeVisible();
  await expect(button(page, 'Lawan komputer')).toBeVisible();
  expect(await storedMatch(page)).toBeNull();
  expect(errors).toEqual([]);
});

test('the game runs when storage is blocked', async ({ page }) => {
  const errors = await open(page, 'low');
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  await reloadToMenu(page);
  await expect(page.locator('#continue')).toHaveCount(0);
  await button(page, 'Lawan komputer').click();
  await button(page, /^Lanjut$/).click();
  await button(page, 'Mulai bertempur').click();
  await run(page, 4);
  await page.click('#pause');
  await run(page, 2);
  await button(page, 'Keluar ke menu').click();
  await expect(page.getByText('Pertempuran ini tidak disimpan.')).toBeVisible();
  await expect(page.locator('#discard')).toHaveCount(0);
  await button(page, 'Ya, keluar').click();
  await expect(button(page, 'Lawan komputer')).toBeVisible();
  expect(errors).toEqual([]);
});
