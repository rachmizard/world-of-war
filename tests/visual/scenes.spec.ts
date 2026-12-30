// Baseline screenshots. Update with `bun run baseline:visual --update-snapshots`.
import { expect, test, type Page } from '@playwright/test';
import { Sim, type Kind, type Match, type Side } from '../../src/sim.ts';
import {
  FRAME,
  advance,
  facingArmies,
  open,
  depotOf,
  putCrate,
  putTruckOnTheRoad,
  run,
  runUndrawn,
  snap,
  state,
  takeBluff,
  type Scene,
  type Tier,
} from './harness.ts';

// Three grenades explode in the first frames: fire, smoke, debris, flash and scorch marks
const boom = (G: Match) => {
  for (const [x, z] of [
    [-6, 6],
    [3, 9],
    [9, 3],
  ])
    G.proj.push({ k: 'gren', s: 0, t: 0.06, T: 1.3, x, z, fx: 0, fz: 20 });
  return G;
};
const SCENE = {
  firefight: { G: state(424242, 16), cam: { x: 0, z: 3, h: 30 } },
  tank: { G: state(75, 282), cam: { x: 0, z: 5, h: 34 } },
  explosion: { G: boom(state(75, 282)), cam: { x: 1, z: 7, h: 26 } },
  beach: { G: state(75, 282), cam: { x: 4, z: 84, h: 24 } },
  'sea-wall': { G: state(75, 282), cam: { x: 0, z: 49, h: 30 } },
};
const EIGHT_SQUADS: Scene = { G: facingArmies(8), cam: { x: 0, z: 6, h: 40 } };
const quietBluff = () => {
  const G = state(75, 40);
  G.units = [];
  takeBluff(G);
  return G;
};
const place = (G: Match, side: Side, kind: Kind, x: number, z: number) => {
  Sim.spawn(G, side, kind);
  Object.assign(G.units.at(-1)!, { x, z, px: x, pz: z });
};
const delivery = () => {
  const G = quietBluff();
  putCrate(G, 1);
  putTruckOnTheRoad(G, 0, 0, 44);
  return { G, cam: { x: 3, z: 44, h: 18 } };
};
const looting = () => {
  const G = quietBluff();
  const [x, z] = depotOf(G, 3, 1);
  putTruckOnTheRoad(G, 1, x + 13, z - 2);
  putCrate(G, 2);
  putCrate(G, 3);
  G.crates[1].looted = 0.4;
  place(G, 0, 'inf', x + 2, z + 1);
  place(G, 0, 'mg', x - 9, z + 9);
  Sim.sendTruck(G, 0, 2);
  return { G, cam: { x, z: z + 4, h: 34 } };
};
const shot = async (page: Page, name: string) =>
  expect(await page.screenshot({ animations: 'disabled' })).toMatchSnapshot(`${name}.png`);
// No HUD or icons, so the 3D scene fills the image
const ONLY3D = '#hud>*{display:none!important}#ov{visibility:hidden}';
const ONLYUI = '#gl,#ov{visibility:hidden}';
async function play(page: Page, gfx: Tier, s: Scene, n = 6, css = '') {
  const err = await open(page, gfx, s);
  if (css) await page.addStyleTag({ content: css });
  await ((await page.evaluate(() => matchMedia('(pointer:coarse)').matches))
    ? page.tap('#b1')
    : page.click('#b1'));
  await run(page, n);
  const d = await snap(page);
  expect(d.G.t).toBeGreaterThan(s.G.t);
  expect(d.G, 'browser sim = Node sim').toEqual(JSON.parse(JSON.stringify(advance(s.G, d.G.t))));
  expect(err).toEqual([]);
}

for (const gfx of ['low', 'mid', 'high'] as const)
  for (const k of Object.keys(SCENE) as (keyof typeof SCENE)[])
    test(`${gfx} ${k}`, async ({ page }) => {
      await play(page, gfx, SCENE[k], 6, ONLY3D);
      await shot(page, `${k}-${gfx}`);
    });
// Germany: field grey and Panzer IV for the player, and the scenery turned around, so its beach camera sits in the north
const GERMANY = {
  tank: { ...SCENE.tank, team: 'germany' },
  beach: { ...SCENE.beach, cam: { x: -4, z: -84, h: 30 }, team: 'germany' },
  'sea-wall': { ...SCENE['sea-wall'], cam: { x: 0, z: -49, h: 30 }, team: 'germany' },
} satisfies Record<string, Scene>;
for (const [gfx, k] of [
  ['mid', 'tank'],
  ['mid', 'beach'],
  ['high', 'beach'],
  ['mid', 'sea-wall'],
] as const)
  test(`${gfx} germany ${k}`, async ({ page }) => {
    await play(page, gfx, GERMANY[k], 6, ONLY3D);
    await shot(page, `${k}-germany-${gfx}`);
  });

for (const team of ['america', 'germany'] as const)
  for (const [part, z] of [
    ['south', 45],
    ['north', -45],
  ] as const)
    test(`${part} of the map for ${team}`, async ({ page }) => {
      await play(page, 'mid', { G: state(75, 282), cam: { x: 0, z, h: 44 }, team });
      await shot(page, `${part}-${team}`);
    });

for (const team of ['america', 'germany'] as const)
  test(`supply truck and crate for ${team}`, async ({ page }) => {
    await play(page, 'mid', { ...delivery(), team }, 6, ONLY3D);
    await shot(page, `supply-truck-${team}`);
  });

const FARTHEST_ZOOM = 78;
const SECTOR_IN_SCENERY = { bluff: 0, village: -36, inland: -68 };
for (const team of ['america', 'germany'] as const)
  for (const [sector, sceneryZ] of Object.entries(SECTOR_IN_SCENERY))
    test(`${sector} sector for ${team}`, async ({ page }) => {
      const z = team === 'germany' ? -sceneryZ : sceneryZ;
      await play(
        page,
        'mid',
        { G: state(5959, 206), cam: { x: 0, z, h: FARTHEST_ZOOM }, team },
        6,
        ONLY3D,
      );
      await shot(page, `sector-${sector}-${team}`);
    });

const MENU_STATIONS: [string, string[]][] = [
  ['title', []],
  ['root', ['#b1']],
  ['setup', ['#b1', '#b1', '#b1']],
  ['aside', ['#b1', '#b2']],
];
const SECONDS_UNTIL_CAMERA_ARRIVES = 3;
for (const team of ['america', 'germany'] as const)
  for (const [station, clicks] of MENU_STATIONS)
    test(`menu scene ${station} for ${team}`, async ({ page }) => {
      await page.addInitScript((worn) => localStorage.setItem('wow.team', `"${worn}"`), team);
      expect(await open(page, 'mid')).toEqual([]);
      await page.addStyleTag({ content: '#hud,#ov,#menu{visibility:hidden!important}' });
      for (const id of clicks) await page.locator(id).dispatchEvent('click');
      await runUndrawn(page, SECONDS_UNTIL_CAMERA_ARRIVES, FRAME);
      await run(page, 2);
      await shot(page, `menu-${station}-${team}`);
    });

const MENU_SCREENS: [string, string[]][] = [
  ['title', []],
  ['main', ['#b1']],
  ['operation', ['#b1', '#b1']],
  ['setup', ['#b1', '#b1', '#b1']],
  ['manual', ['#b1', '#b2']],
  ['settings', ['#b1', '#b3']],
  ['credits', ['#b1', '#b4']],
];
test.describe('UI', () => {
  test.use({ viewport: { width: 640, height: 600 } });
  for (const [name, clicks] of MENU_SCREENS)
    test(`menu ${name}`, async ({ page }) => {
      expect(await open(page, 'low')).toEqual([]);
      await page.addStyleTag({ content: ONLYUI });
      for (const id of clicks) await page.locator(id).dispatchEvent('click');
      await shot(page, `ui-menu-${name}`);
    });
  test('pause', async ({ page }) => {
    await open(page, 'low', SCENE.firefight);
    await shot(page, 'ui-pause');
  });
  test('guide', async ({ page }) => {
    await open(page, 'low');
    await page.evaluate(() => window.rig.seed(77));
    for (let i = 0; i < 4; i++) await page.click('#b1');
    await run(page, 4);
    await shot(page, 'ui-guide');
  });
  test('grenade aim', async ({ page }) => {
    const G = structuredClone(SCENE.firefight.G);
    G.units.forEach((u) => {
      u.gcd = 0;
    });
    await play(page, 'low', { ...SCENE.firefight, G }, 3);
    await page.click(`#cards [aria-label^="Infanteri"]`);
    await page.click('#gr');
    await run(page, 3);
    await shot(page, 'ui-grenade');
  });
  test('win', async ({ page }) => {
    const G = structuredClone(SCENE.firefight.G);
    G.sectors.forEach((sector) => {
      sector.own = 0;
    });
    await open(page, 'low', { ...SCENE.firefight, G });
    await page.click('#b1');
    await run(page, 4);
    await expect(page.locator('#mt')).toHaveText('Menang');
    await shot(page, 'ui-win');
    await run(page, 24);
    await page.click('#b1');
    await run(page, 2);
    const d = await snap(page);
    expect(d.G.over).toBeNull();
    expect(d.G.t).toBeLessThan(1);
    await expect(page.locator('#mt')).toBeHidden();
  });
  test('loss', async ({ page }) => {
    const G = structuredClone(SCENE.firefight.G);
    G.left = 0.01;
    G.sectors[2].own = 1;
    await open(page, 'low', { ...SCENE.firefight, G });
    await page.click('#b1');
    await run(page, 4);
    await expect(page.locator('#mt')).toHaveText('Kalah');
    await expect(page.locator('#ms')).toHaveText('Waktu habis. Kamu memegang 2 sektor, musuh 3.');
    await shot(page, 'ui-loss');
  });
  test('draw', async ({ page }) => {
    const G = structuredClone(SCENE.firefight.G);
    G.left = 0.01;
    await open(page, 'low', { ...SCENE.firefight, G });
    await page.click('#b1');
    await run(page, 4);
    await expect(page.locator('#mt')).toHaveText('Seri');
    await expect(page.locator('#ms')).toContainText('sama-sama memegang 2 sektor');
    await shot(page, 'ui-draw');
  });
});
test.describe('laptop', () => {
  test.use({ viewport: { width: 1280, height: 720 } });
  test('eight squads', async ({ page }) => {
    await play(page, 'low', EIGHT_SQUADS);
    await shot(page, 'laptop-eight-squads');
  });
  test('supply orders and looting', async ({ page }) => {
    await play(page, 'low', looting());
    await page.keyboard.press('t');
    await run(page, 2);
    await shot(page, 'laptop-supply');
  });
});
test.describe('phone held sideways', () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  test('sideways match', async ({ page }) => {
    await play(page, 'low', SCENE.tank);
    await shot(page, 'sideways-match');
  });
  test('sideways eight squads', async ({ page }) => {
    await play(page, 'low', EIGHT_SQUADS);
    await shot(page, 'sideways-eight-squads');
  });
  test('sideways supply orders', async ({ page }) => {
    await play(page, 'low', delivery());
    await page.tap('[data-sector="1"]');
    await run(page, 2);
    await shot(page, 'sideways-supply');
  });
  test('sideways menu', async ({ page }) => {
    await open(page, 'low');
    await page.addStyleTag({ content: ONLYUI });
    await page.tap('#b1');
    await shot(page, 'sideways-menu');
    await page.tap('#b1');
    await shot(page, 'sideways-operation');
    await page.tap('#b1');
    await shot(page, 'sideways-setup');
  });
});
test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
  test('match', async ({ page }) => {
    await play(page, 'low', SCENE.tank);
    await shot(page, 'phone-match');
  });
  test('eight squads', async ({ page }) => {
    await play(page, 'low', EIGHT_SQUADS);
    await shot(page, 'phone-eight-squads');
  });
  test('supply orders', async ({ page }) => {
    await play(page, 'low', delivery());
    await page.tap('[data-sector="1"]');
    await run(page, 2);
    await shot(page, 'phone-supply');
  });
  test('menu', async ({ page }) => {
    await open(page, 'low');
    await page.addStyleTag({ content: ONLYUI });
    await page.tap('#b1');
    await shot(page, 'phone-menu');
    await page.tap('#b1');
    await shot(page, 'phone-operation');
    await page.tap('#b1');
    await shot(page, 'phone-setup');
  });
});
