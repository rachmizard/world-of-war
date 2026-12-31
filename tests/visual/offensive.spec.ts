import { expect, test, type Page } from '@playwright/test';
import { CFG, Sim, type Kind, type Match } from '../../src/sim.ts';
import { open, overlaps, run, runUndrawn, snap } from './harness.ts';

const PLAYER = 0;
const ENEMY = 1;
const LAST_SECTOR = 4;
const SCREENS = { upright: [390, 664], sideways: [844, 340], laptop: [1280, 720] } as const;
const { strongpoints } = Sim.field('omaha');

test.use({ viewport: { width: 640, height: 600 } });

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const title = (page: Page) => page.locator('#mt');
const goal = (page: Page) => page.locator('#goal');
const tip = (page: Page) => page.locator('#guide');
const messages = (page: Page) => page.locator('#msg');
const stored = (page: Page, key: string) =>
  page.evaluate((name) => localStorage.getItem(`wow.${name}`), key);

function landing(sectorsTaken = 0) {
  const enemyWaits = true;
  const G = Sim.newGame(5, 'normal', enemyWaits, 'omaha', PLAYER);
  G.units = [];
  G.sectors.forEach((sector, i) => {
    if (i < sectorsTaken) sector.own = PLAYER;
  });
  strongpoints.forEach(({ sector }, i) => {
    if (sector < sectorsTaken) G.pt[i].own = PLAYER;
  });
  if (sectorsTaken) G.front.push({ t: 0, own: G.sectors.map(({ own }) => own) });
  G.left += sectorsTaken * CFG.breakthrough.secondsPerSector;
  return G;
}
function put(G: Match, kind: Kind, strongpoint: number) {
  const { x, z } = strongpoints[strongpoint];
  Sim.spawn(G, PLAYER, kind);
  Object.assign(G.units.at(-1)!, { x, z, px: x, pz: z });
}
async function start(page: Page, G: Match, tips?: string[]) {
  const errors = await open(page, 'low', {
    G,
    cam: { x: 0, z: 60, h: 40 },
    ...(tips && { tips }),
  });
  await page.locator('#b1').dispatchEvent('click');
  await run(page, 3);
  return errors;
}
async function chooseOffensive(page: Page) {
  await button(page, 'Tekan untuk mulai').click();
  await button(page, 'Lawan komputer').click();
  await button(page, /^Serang/).click();
}
async function landFromTheMenu(page: Page) {
  await chooseOffensive(page);
  await button(page, /^Lanjut$/).click();
  await button(page, 'Mulai bertempur').click();
  await run(page, 3);
}

test('Pilih operasi leads to an attack with America, and Persiapan says why', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wow.team', '"germany"'));
  const errors = await open(page, 'low');
  await chooseOffensive(page);
  await expect(button(page, /^Serang/)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('img', { name: /Musuh memegang kelima sektor/ })).toBeVisible();
  await button(page, /^Lanjut$/).click();
  await expect(page.locator('#fixed-team')).toContainText('Amerika');
  await expect(page.locator('#fixed-team')).toContainText('Amerika mendarat dan Jerman bertahan');
  await expect(page.getByRole('group', { name: 'Tim' })).toHaveCount(0);
  await expect(page.locator('#guided')).toHaveCount(0);
  await button(page, 'Mulai bertempur').click();
  await run(page, 3);
  const { G, team } = await snap(page);
  expect([G.attacker, G.hold, team]).toEqual([PLAYER, 0, 'america']);
  expect(G.sectors.map(({ own }) => own)).toEqual([1, 1, 1, 1, 1]);
  await expect(page.locator('#clock')).toContainText(/^(8:00|7:59)/);
  expect(await stored(page, 'battleMode')).toBe('"offensive"');
  expect(errors).toEqual([]);
});

test('the team chosen for Wilayah comes back after a look at Serang', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wow.team', '"germany"'));
  await open(page, 'low');
  await chooseOffensive(page);
  await button(page, /^Wilayah/).click();
  await button(page, /^Lanjut$/).click();
  await expect(button(page, /^Jerman/)).toHaveAttribute('aria-pressed', 'true');
  expect(await stored(page, 'team')).toBe('"germany"');
});

test('the next visit remembers Serang and its team', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('wow.team', '"germany"');
    localStorage.setItem('wow.battleMode', '"offensive"');
  });
  await open(page, 'low');
  await button(page, 'Tekan untuk mulai').click();
  await button(page, 'Lawan komputer').click();
  await expect(button(page, /^Serang/)).toHaveAttribute('aria-pressed', 'true');
  await button(page, /^Lanjut$/).click();
  await expect(page.locator('#fixed-team')).toContainText('Amerika');
});

test('the attack opens with its goal, then explains the clock', async ({ page }) => {
  await start(page, landing(), []);
  await expect(goal(page)).toHaveText('Beli Infanteri untuk merebut titik.');
  await expect(tip(page)).toContainText('Rebut kelima sektor sebelum waktu habis');
  await runUndrawn(page, 12, 47);
  await expect(tip(page)).toHaveCount(0);
  await runUndrawn(page, 50, 47);
  await expect(tip(page)).toContainText('menambah 4 menit');
});

test('the front line is explained at the first capture', async ({ page }) => {
  const G = landing();
  put(G, 'inf', 0);
  await start(page, G, ['attack']);
  await expect(goal(page)).toHaveText('Rebut 2 titik di Pantai.');
  await expect(tip(page)).toContainText('tetap milikmu sampai akhir');
});

test('a sector that falls adds 4 minutes, and the truck is explained', async ({ page }) => {
  const G = landing();
  for (const i of [0, 1]) put(G, 'inf', i);
  await start(page, G, ['attack', 'front', 'clock']);
  await runUndrawn(page, CFG.capTime, 47);
  await run(page, 6);
  await expect(messages(page)).toContainText('Kamu merebut Pantai: +4 menit.');
  await expect(page.locator('#clock')).toContainText('12:00');
  await expect(tip(page)).toContainText('Truk sekarang bisa berangkat. Klik Pantai');
  await page.keyboard.press('t');
  await run(page, 2);
  await page.click('#truck-send');
  await run(page, 2);
  expect((await snap(page)).G.trucks[PLAYER].sector).toBe(0);
});

test('before the first sector falls, every supply order gives the reason', async ({ page }) => {
  await start(page, landing());
  const refusals = {
    t: 'Truk hanya melayani sektormu. Rebut dulu Pantai.',
    y: 'Truk hanya melayani sektormu. Rebut dulu Pantai.',
    v: 'Garnisun hanya bisa dibangun di sektormu. Rebut dulu Pantai.',
    k: 'Titik kumpul hanya bisa di sektormu. Rebut dulu Pantai.',
  };
  for (const [key, reason] of Object.entries(refusals)) {
    await page.keyboard.press(key);
    await run(page, 2);
    await expect(messages(page)).toContainText(reason);
  }
  await page.click('[data-sector="0"]');
  await run(page, 2);
  await expect(page.locator('#truck-send')).toContainText('Rebut dulu');
  await page.locator('#truck-send').click({ force: true });
  await run(page, 2);
  await expect(messages(page)).toContainText(refusals.t);
  expect((await snap(page)).G.trucks[PLAYER].sector).toBe(-1);
});

test('the nests are explained when the last sector is next', async ({ page }) => {
  const G = landing(LAST_SECTOR);
  put(G, 'inf', 0);
  await start(page, G, ['attack', 'front', 'clock', 'truck']);
  await expect(tip(page)).toContainText('Markas musuh dijaga 2 senapan mesin');
});

test('the last two minutes are announced again after a sector added time', async ({ page }) => {
  const G = landing();
  G.hold = 0;
  G.left = 121.5;
  put(G, 'inf', 0);
  await start(page, G, ['attack', 'front', 'clock', 'truck', 'nests', 'back', 'ending']);
  await expect(messages(page)).not.toContainText('Sisa 2 menit');
  await run(page, 50);
  await expect(messages(page)).toContainText('Rebut Pantai untuk menambah 4 menit.');
  await expect(goal(page)).toHaveText('Rebut 2 titik di Pantai sebelum waktu habis.');
});

test('a lost attack tells how far it came, and Main lagi attacks again', async ({ page }) => {
  const G = landing(2);
  G.front = [
    { t: 0, own: [1, 1, 1, 1, 1] },
    { t: 190, own: [0, 1, 1, 1, 1] },
    { t: 420, own: [0, 0, 1, 1, 1] },
  ];
  Object.assign(G, { t: 960, left: 0.2, hold: 0 });
  await start(page, G);
  await run(page, 8);
  await expect(title(page)).toHaveText('Kalah');
  await expect(page.locator('#ms')).toHaveText('Waktu habis. Kamu merebut 2 dari 5 sektor.');
  await expect(page.locator('#turn')).toHaveText('Seranganmu tertahan di Tebing sejak 7:00.');
  await run(page, 24);
  await button(page, 'Main lagi').click();
  await run(page, 2);
  const again = await snap(page);
  expect([again.G.attacker, again.team]).toEqual([PLAYER, 'america']);
  expect(again.G.t).toBeLessThan(1);
});

test('a won attack tells the time that was left', async ({ page }) => {
  const G = landing(LAST_SECTOR);
  Object.assign(G, { t: 600, left: 312.5 });
  G.sectors[LAST_SECTOR].own = PLAYER;
  await start(page, G);
  await run(page, 4);
  await expect(title(page)).toHaveText('Menang');
  await expect(page.locator('#ms')).toHaveText(
    'Kamu merebut kelima sektor dengan sisa waktu 5:12.',
  );
});

test('a saved attack continues as an attack', async ({ page }) => {
  const errors = await open(page, 'low');
  await landFromTheMenu(page);
  await run(page, 10);
  await page.click('#pause');
  await expect(page.locator('#mb')).toContainText('Rebut kelima sektor sebelum waktu habis');
  await run(page, 2);
  const before = await snap(page);
  await page.addInitScript(() => localStorage.setItem('wow.battleMode', '"territory"'));
  await page.reload();
  await run(page, 2);
  await button(page, 'Tekan untuk mulai').click();
  await button(page, /^Lanjutkan/).click();
  await expect(title(page)).toHaveText('Jeda');
  await expect(page.locator('#mb')).toContainText('Rebut kelima sektor sebelum waktu habis');
  expect((await snap(page)).G).toEqual(before.G);
  await button(page, /^Lanjut$/).click();
  await run(page, 6);
  const { G } = await snap(page);
  expect(G.attacker).toBe(PLAYER);
  expect(G.left).toBeLessThan(before.G.left);
  expect(G.sectors.every(({ own }) => own === ENEMY)).toBe(true);
  expect(errors).toEqual([]);
});

for (const [name, [width, height]] of Object.entries(SCREENS))
  test(`the opening of the attack fits the screen, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, 'low');
    await landFromTheMenu(page);
    await expect(tip(page)).toBeVisible();
    expect(await overlaps(page, ['goal', 'guide', 'system', 'rail', 'dock'])).toEqual([]);
  });
