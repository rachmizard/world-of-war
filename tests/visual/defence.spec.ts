import { expect, test, type Page } from '@playwright/test';
import { CFG, Sim, type Match } from '../../src/sim.ts';
import { open, overlaps, run, runUndrawn, snap } from './harness.ts';
import { defence, place } from './match.ts';

const PLAYER = 0;
const ENEMY = 1;
const BEACH = 4;
const SEA_WALL = 3;
const { prepareSeconds, startSeconds } = CFG.breakthrough;
const SCREENS = { upright: [390, 664], sideways: [844, 340], laptop: [1280, 720] } as const;
const { strongpoints, headquarters } = Sim.field('omaha');
const pointsIn = (sector: number) =>
  strongpoints.flatMap((point, i) => (point.sector === sector ? [i] : []));
const ALL_TIPS = ['hold-out', 'prepare', 'truck', 'front', 'clock', 'nests', 'hold', 'go', 'buyt'];

test.use({ viewport: { width: 640, height: 600 } });

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const title = (page: Page) => page.locator('#mt');
const goal = (page: Page) => page.locator('#goal');
const tip = (page: Page) => page.locator('#guide');
const messages = (page: Page) => page.locator('#msg');

async function start(page: Page, G: Match, tips = ALL_TIPS) {
  const errors = await open(page, 'low', {
    G,
    cam: { x: 0, z: -60, h: 40 },
    team: 'germany',
    tips,
  });
  await page.locator('#b1').dispatchEvent('click');
  await run(page, 3);
  return errors;
}
async function chooseDefence(page: Page) {
  await button(page, 'Tekan untuk mulai').click();
  await button(page, 'Lawan komputer').click();
  await button(page, /^Pertahanan/).click();
}
async function defendFromTheMenu(page: Page) {
  await chooseDefence(page);
  await button(page, /^Lanjut$/).click();
  await button(page, 'Mulai bertempur').click();
  await run(page, 3);
}

test('Pilih operasi leads to Pertahanan with Germany, and Persiapan says why', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wow.team', '"america"'));
  const errors = await open(page, 'low');
  await chooseDefence(page);
  await expect(page.getByRole('img', { name: /Musuh mendarat di atas/ })).toBeVisible();
  await button(page, /^Lanjut$/).click();
  await expect(page.locator('#fixed-team')).toContainText('Jerman');
  await expect(page.locator('#fixed-team')).toContainText('Amerika mendarat dan Jerman bertahan');
  await expect(page.getByRole('group', { name: 'Tim' })).toHaveCount(0);
  await expect(page.locator('#guided')).toHaveCount(0);
  await button(page, 'Mulai bertempur').click();
  await run(page, 3);
  const { G, team } = await snap(page);
  expect([G.attacker, G.hold, team]).toEqual([ENEMY, 0, 'germany']);
  expect(G.sectors.map(({ own }) => own)).toEqual([0, 0, 0, 0, 0]);
  expect(G.units.every(({ s }) => s === PLAYER)).toBe(true);
  await expect(page.locator('#clock')).toContainText(/^(1:00|0:59)bersiap/);
  expect(errors).toEqual([]);
});

test('the team chosen for Wilayah comes back after a look at Pertahanan', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wow.team', '"america"'));
  await open(page, 'low');
  await chooseDefence(page);
  await button(page, /^Wilayah/).click();
  await button(page, /^Lanjut$/).click();
  await expect(button(page, /^Amerika/)).toHaveAttribute('aria-pressed', 'true');
});

test('the landing comes from the sea at the top, and the player stays at the bottom', async ({
  page,
}) => {
  await start(page, defence());
  const top = async (sector: number) =>
    (await page.locator(`[data-sector="${sector}"]`).boundingBox())!.y;
  expect(await top(BEACH)).toBeLessThan(await top(SEA_WALL));
  expect(await top(SEA_WALL)).toBeLessThan(await top(PLAYER));
  await expect(page.locator(`[data-sector="${BEACH}"]`)).toHaveAttribute(
    'aria-label',
    /^Pantai, milikmu/,
  );
  await page.keyboard.press('m');
  await run(page, 2);
  const line = (await page.locator('[data-front-line]').boundingBox())!;
  const enemy = (await page.locator('[data-mark="i-house"][data-side="1"]').boundingBox())!;
  const mine = (await page.locator('[data-mark="i-house"][data-side="0"]').boundingBox())!;
  expect(line.y).toBeLessThan(enemy.y);
  expect(enemy.y).toBeLessThan(mine.y);
  expect(headquarters[PLAYER].z).toBeGreaterThan(headquarters[ENEMY].z);
});

test('the opening tells the goal, the preparation and the truck, then the clock starts', async ({
  page,
}) => {
  const G = defence();
  G.hold = 0;
  await start(page, G, ALL_TIPS.slice(3));
  await expect(goal(page)).toHaveText(/^Perkuat Pantai. Musuh mendarat (60|59) detik lagi.$/);
  await expect(tip(page)).toContainText('masih memegang satu sektor saat waktu habis');
  await runUndrawn(page, 10, 47);
  await expect(tip(page)).toContainText('Bersiaplah sebelum musuh mendarat');
  await runUndrawn(page, 10, 47);
  await expect(tip(page)).toContainText('Truk sudah bisa berangkat. Klik Pantai');
  await page.keyboard.press('t');
  await run(page, 2);
  await page.click('#truck-send');
  await run(page, 2);
  expect((await snap(page)).G.trucks[PLAYER].st).toBe('out');
  const left = prepareSeconds - (await snap(page)).G.t;
  await runUndrawn(page, left, 47);
  await run(page, 3);
  await expect(messages(page)).toContainText('Musuh mendarat. Waktu mulai berjalan.');
  await expect(page.locator('#clock')).toContainText(/^(8:00|7:59)tersisa/);
  expect((await snap(page)).G.units.some(({ s }) => s === ENEMY)).toBe(true);
});

test('a fallen sector is a reason to fall back, not a lost match', async ({ page }) => {
  const G = defence();
  G.units = [];
  G.sectors[BEACH].opensAt = 0;
  for (const i of pointsIn(BEACH)) {
    place(G, ENEMY, 'inf', strongpoints[i].x, strongpoints[i].z);
    Object.assign(G.pt[i], { by: ENEMY, p: 0.98 });
  }
  place(G, PLAYER, 'tank', 0, -56);
  place(G, PLAYER, 'inf', 0, 40);
  await start(page, G, ['hold-out', 'prepare', 'truck', 'clock', 'back', 'pin', 'mg', 'tank']);
  await expect(goal(page)).toHaveText('Pantai hampir jatuh. Mundur ke Tembok laut.');
  await run(page, 8);
  await expect(messages(page)).toContainText(
    'Musuh merebut Pantai: +4 menit. Mundur, lalu tahan Tembok laut.',
  );
  await expect(goal(page)).toHaveText(/^Mundur ke Tembok laut. Musuh menyerang \d+ detik lagi.$/);
  await expect(tip(page)).toContainText('mundur, lalu tahan sektor berikutnya');
});

test('the nests are explained when only the last sector is left', async ({ page }) => {
  const G = defence(4);
  place(G, PLAYER, 'inf', 0, 60);
  await start(page, G, ['hold-out', 'front', 'clock']);
  await expect(tip(page)).toContainText('Ini sektor terakhirmu. 2 senapan mesin menjaga markasmu');
  await expect(goal(page)).toHaveText('Tahan Jalan pedalaman. Ini sektor terakhirmu.');
});

test('the last two minutes are good news for the defender', async ({ page }) => {
  const G = defence(1);
  Object.assign(G, { left: 119, hold: 0 });
  place(G, PLAYER, 'inf', 0, -30);
  await start(page, G);
  await expect(messages(page)).toContainText('Sisa 2 menit. Tahan Tembok laut, lalu kamu menang.');
  await expect(goal(page)).toHaveText('Tahan Tembok laut sampai waktu habis, lalu kamu menang.');
});

test('a won Pertahanan tells what was held, and Main lagi starts it again', async ({ page }) => {
  const G = defence(2);
  G.front = [
    { t: 0, own: [0, 0, 0, 0, 0] },
    { t: 250, own: [0, 0, 0, 0, 1] },
    { t: 480, own: [0, 0, 0, 1, 1] },
  ];
  Object.assign(G, { t: 1080, left: 0.2, hold: 0 });
  await start(page, G);
  await run(page, 8);
  await expect(title(page)).toHaveText('Menang');
  await expect(page.locator('#ms')).toHaveText('Waktu habis. Kamu masih memegang 3 dari 5 sektor.');
  await expect(page.locator('#turn')).toHaveText('Serangan musuh tertahan di Tebing sejak 7:00.');
  await expect(page.locator('#front [data-own="1"]')).toHaveCount(2);
  await run(page, 24);
  await button(page, 'Main lagi').click();
  await run(page, 2);
  const again = await snap(page);
  expect([again.G.attacker, again.team]).toEqual([ENEMY, 'germany']);
  expect(Sim.preparationLeft(again.G)).toBeGreaterThan(prepareSeconds - 2);
});

test('a lost Pertahanan tells the time that was left', async ({ page }) => {
  const G = defence(4);
  G.sectors[0].own = ENEMY;
  Object.assign(G, { t: 600, left: 312.5 });
  await start(page, G);
  await run(page, 4);
  await expect(title(page)).toHaveText('Kalah');
  await expect(page.locator('#ms')).toHaveText(
    'Musuh merebut kelima sektor saat waktu masih tersisa 5:12.',
  );
});

test('a saved preparation continues where it was', async ({ page }) => {
  const errors = await open(page, 'low');
  await defendFromTheMenu(page);
  await runUndrawn(page, 10, 47);
  await page.click('#pause');
  await expect(page.locator('#mb')).toContainText('Tahan satu sektor sampai waktu habis');
  await run(page, 2);
  const before = await snap(page);
  await page.addInitScript(() => localStorage.setItem('wow.battleMode', '"territory"'));
  await page.reload();
  await run(page, 2);
  await button(page, 'Tekan untuk mulai').click();
  await button(page, /^Lanjutkan/).click();
  await expect(page.locator('#mb')).toContainText('Tahan satu sektor sampai waktu habis');
  const restored = await snap(page);
  expect(restored.G).toEqual(before.G);
  expect(restored.team).toBe('germany');
  await button(page, /^Lanjut$/).click();
  await run(page, 6);
  const { G } = await snap(page);
  expect(G.left).toBe(startSeconds);
  expect(Sim.preparationLeft(G)).toBeLessThan(Sim.preparationLeft(before.G));
  expect(Sim.preparationLeft(G)).toBeGreaterThan(40);
  expect(errors).toEqual([]);
});

for (const [name, [width, height]] of Object.entries(SCREENS))
  test(`the preparation fits the screen, ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page, 'low');
    await defendFromTheMenu(page);
    await expect(tip(page)).toBeVisible();
    expect(await overlaps(page, ['goal', 'guide', 'system', 'rail', 'dock'])).toEqual([]);
    const clock = (await page.locator('#clock').boundingBox())!;
    const icon = (await page.locator('#clock + span').boundingBox())!;
    expect(clock.x + clock.width).toBeLessThanOrEqual(icon.x);
  });
