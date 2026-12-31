// Baseline screenshots. Update with `bun run baseline:visual --update-snapshots`.
import { expect, test, type Page } from '@playwright/test';
import { CFG, Sim, type FrontMark, type Kind, type Match, type Side } from '../../src/sim.ts';
import {
  FRAME,
  advance,
  facingArmies,
  open,
  depotOf,
  putCrate,
  putDrop,
  putGarrison,
  putTruckOnTheRoad,
  siegeOfHeadquarters,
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
  firefight: { G: state(424242, 18), cam: { x: 0, z: 3, h: 30 } },
  tank: { G: state(101, 297), cam: { x: 0, z: 5, h: 34 } },
  explosion: { G: boom(state(101, 297)), cam: { x: 1, z: 7, h: 26 } },
  beach: { G: state(101, 297), cam: { x: 4, z: 84, h: 24 } },
  'sea-wall': { G: state(101, 297), cam: { x: 0, z: 49, h: 30 } },
};
const EIGHT_SQUADS: Scene = { G: facingArmies(8), cam: { x: 0, z: 6, h: 40 } };
const quietBluff = () => {
  const G = state(75, 40);
  const { trucks } = Sim.newGame(75, 'normal', 0);
  Object.assign(G, { units: [], crates: [], garrisons: [], trucks });
  G.sd.forEach((side) => Object.assign(side, { rally: 0 }));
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
const drops = () => {
  const G = quietBluff();
  putDrop(G, 0, 2, 6.8);
  putDrop(G, 1, 3, 6.8);
  const [x, z] = depotOf(G, 2, 0);
  place(G, 0, 'inf', x - 6, z + 4);
  place(G, 0, 'mg', x + 6, z + 6);
  place(G, 1, 'inf', x + 2, z - 22);
  return { G, cam: { x, z: z - 6, h: 34 } };
};
const raid = () => {
  const G = quietBluff();
  const [x, z] = depotOf(G, 1, 0);
  putGarrison(G, 1, { isLocked: true, razed: 0.4 });
  putGarrison(G, 3);
  place(G, 1, 'inf', x + 1.5, z - 1);
  place(G, 0, 'inf', x - 12, z + 9);
  return { G, cam: { x, z, h: 34 } };
};
const garrisons = () => {
  const G = quietBluff();
  putGarrison(G, 0);
  putGarrison(G, 1, { isLocked: true });
  putCrate(G, 2);
  G.crates[0].built = 0.45;
  putGarrison(G, 3);
  const [crateX, crateZ] = depotOf(G, 2, 0);
  place(G, 0, 'inf', crateX + 2.5, crateZ + 1);
  const [x, z] = depotOf(G, 1, 0);
  place(G, 1, 'mg', x + 11, z - 5);
  place(G, 0, 'inf', x - 14, z + 3);
  Sim.sendTruck(G, 0, 0);
  return { G, cam: { x, z, h: 36 } };
};
const rallyPoint = () => {
  const G = quietBluff();
  putGarrison(G, 1);
  Sim.setRally(G, 0, 1);
  const [x, z] = depotOf(G, 1, 0);
  place(G, 0, 'inf', x - 3.5, z + 4);
  place(G, 0, 'mg', x + 4, z + 5);
  return { G, cam: { x, z, h: 36 } };
};
const raidOnGarrison = () => {
  const G = quietBluff();
  putGarrison(G, 1, { razed: 0.995 });
  putGarrison(G, 0);
  const [x, z] = depotOf(G, 1, 0);
  place(G, 1, 'inf', x, z - 2.5);
  return { G, cam: { x, z, h: 22 } };
};
const HEALTH_AFTER_ONE_GRENADE = 62;
const siege = () => {
  const G = siegeOfHeadquarters();
  const [damaged, destroyed] = Sim.nestsOf(G, 1);
  damaged.hp = HEALTH_AFTER_ONE_GRENADE;
  Object.assign(destroyed, { hp: 0, hit: G.t - 60 });
  place(G, 0, 'inf', 4, -56);
  place(G, 0, 'tank', 12, -53);
  return { G, cam: { x: 0, z: -68, h: 26 } };
};
const stalledSiege = () => {
  const G = siegeOfHeadquarters();
  place(G, 0, 'inf', 3, -52);
  place(G, 0, 'mg', -4, -50);
  place(G, 0, 'tank', 12, -48);
  return { G, cam: { x: 0, z: -66, h: 40 } };
};
const guardedHome = () => {
  const G = siegeOfHeadquarters();
  const [x, z] = depotOf(G, 0, 0);
  putGarrison(G, 0, { isLocked: true });
  Sim.nestsOf(G, 0)[0].hp = HEALTH_AFTER_ONE_GRENADE;
  place(G, 0, 'inf', x - 6, z + 2);
  place(G, 1, 'mg', x, z - 13);
  return { G, cam: { x: 0, z: 68, h: 44 } };
};
const WON: Scene = { G: state(501, 470.1), cam: { x: 0, z: -60, h: 40 } };
const [MINE, ENEMY, NOBODY] = [0, 1, -1];
const timeUp = (front: FrontMark[]): Scene => {
  const G = state(424242, 16);
  Object.assign(G, { t: CFG.matchSeconds - 0.05, left: 0.05, front });
  G.sectors.forEach((sector, i) => Object.assign(sector, { own: front.at(-1)!.own[i] }));
  return { G, cam: { x: 0, z: 3, h: 30 } };
};
const KICKOFF: FrontMark = { t: 0, own: [MINE, MINE, NOBODY, ENEMY, ENEMY] };
const DRAWN = timeUp([KICKOFF]);
const LOST = timeUp([
  KICKOFF,
  { t: 90, own: [MINE, MINE, MINE, ENEMY, ENEMY] },
  { t: 260, own: [MINE, MINE, MINE, MINE, ENEMY] },
  { t: 550, own: [MINE, MINE, MINE, ENEMY, ENEMY] },
  { t: 675, own: [MINE, MINE, ENEMY, ENEMY, ENEMY] },
  { t: 800, own: [MINE, MINE, MINE, ENEMY, ENEMY] },
  { t: 940, own: [MINE, MINE, ENEMY, ENEMY, ENEMY] },
]);
async function finish(page: Page, scene: Scene) {
  expect(await open(page, 'low', scene)).toEqual([]);
  await page.locator('#b1').dispatchEvent('click');
  await run(page, 8);
  await expect(page.locator('#front')).toBeVisible();
}
const PHONES_UPRIGHT = [
  [390, 664],
  [402, 680],
  [430, 740],
];
const PHONES_SIDEWAYS = [
  [667, 331],
  [740, 320],
  [844, 340],
  [874, 350],
  [932, 380],
];
async function fitsEveryPhone(page: Page, phones: number[][]) {
  for (const [width, height] of phones) {
    await page.setViewportSize({ width, height });
    await fitsTheScreen(page);
  }
}
async function fitsTheScreen(page: Page) {
  const size = page.viewportSize()!;
  const { overflowX, overflowY } = await page.locator('#menu').evaluate((menu) => ({
    overflowX: menu.scrollWidth - menu.clientWidth,
    overflowY: menu.scrollHeight - menu.clientHeight,
  }));
  expect([overflowX, overflowY], `${size.width} x ${size.height}`).toEqual([0, 0]);
  for (const id of ['#mt', '#ms', '#front', '#b1', '#b3'])
    await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
}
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
      await play(page, 'mid', { G: state(101, 297), cam: { x: 0, z, h: 44 }, team });
      await shot(page, `${part}-${team}`);
    });

for (const team of ['america', 'germany'] as const)
  test(`supply truck and crate for ${team}`, async ({ page }) => {
    await play(page, 'mid', { ...delivery(), team }, 6, ONLY3D);
    await shot(page, `supply-truck-${team}`);
  });

for (const team of ['america', 'germany'] as const)
  test(`supply drop for ${team}`, async ({ page }) => {
    await play(page, 'low', { ...drops(), team }, 6, ONLY3D);
    await shot(page, `supply-drop-${team}`);
  });
test('supply drop of the enemy in the fog', async ({ page }) => {
  const { G } = drops();
  G.units = [];
  const [x, z] = depotOf(G, 3, 1);
  G.drops[1].landsIn = 4;
  await play(page, 'low', { G, cam: { x, z: z - 6, h: 34 } }, 6);
  await shot(page, 'supply-drop-enemy');
});
for (const team of ['america', 'germany'] as const)
  test(`nests of the enemy headquarters for ${team}`, async ({ page }) => {
    await play(page, 'mid', { ...siege(), team }, 6, ONLY3D);
    await shot(page, `nests-${team}`);
  });
for (const team of ['america', 'germany'] as const)
  test(`garrisons for ${team}`, async ({ page }) => {
    await play(page, 'mid', { ...garrisons(), cam: { x: 2, z: 62, h: 16 }, team }, 6, ONLY3D);
    await shot(page, `garrison-open-${team}`);
  });
test('locked garrison and one under construction', async ({ page }) => {
  await play(page, 'low', { ...garrisons(), cam: { x: 1, z: 36, h: 34 } }, 6, ONLY3D);
  await shot(page, 'garrison-locked-and-half-built');
});
test('a garrison falls to a raid', async ({ page }) => {
  await play(page, 'low', raidOnGarrison(), 12);
  await expect(page.locator('#msg [data-bad]')).toContainText(
    'Garnisunmu di Tembok laut dihancurkan infanteri musuh',
  );
  await shot(page, 'garrison-destroyed');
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
    await finish(page, WON);
    await expect(page.locator('#mt')).toHaveText('Menang');
    await expect(page.locator('#ms')).toHaveText('Kamu menguasai kelima sektor.');
    await expect(page.locator('#turn')).toHaveText(
      'Kamu unggul terus sejak merebut Tebing di 0:48.',
    );
    await shot(page, 'ui-win');
  });
  test('loss', async ({ page }) => {
    await finish(page, LOST);
    await expect(page.locator('#mt')).toHaveText('Kalah');
    await expect(page.locator('#ms')).toHaveText('Waktu habis. Kamu memegang 2 sektor, musuh 3.');
    await expect(page.locator('#turn')).toHaveText(
      'Musuh unggul terus sejak merebut Tebing di 15:40.',
    );
    await shot(page, 'ui-loss');
  });
  test('draw', async ({ page }) => {
    await finish(page, DRAWN);
    await expect(page.locator('#mt')).toHaveText('Seri');
    await expect(page.locator('#ms')).toContainText('sama-sama memegang 2 sektor');
    await expect(page.locator('#turn')).toHaveText('Garis depan tidak pernah bergerak.');
    await shot(page, 'ui-draw');
  });
  test('the result for Germany names the sectors from its own side', async ({ page }) => {
    await finish(page, { ...LOST, team: 'germany' });
    await expect(page.locator('#front')).toContainText('4:20: kamu merebut Tembok laut.');
  });
  test('a screen reader gets the history of the front line as text', async ({ page }) => {
    await finish(page, LOST);
    const moments = page.getByRole('list', { name: 'Garis depan dari waktu ke waktu' });
    await expect(moments.getByRole('listitem')).toHaveText([
      '0:00: pertempuran mulai. Kamu 2 sektor, musuh 2, 1 belum dikuasai.',
      '1:30: kamu merebut Tebing. Kamu 3 sektor, musuh 2.',
      '4:20: kamu merebut Desa Vierville. Kamu 4 sektor, musuh 1.',
      '9:10: musuh merebut Desa Vierville. Kamu 3 sektor, musuh 2.',
      '11:15: musuh merebut Tebing. Kamu 2 sektor, musuh 3.',
      '13:20: kamu merebut Tebing. Kamu 3 sektor, musuh 2.',
      '15:40: musuh merebut Tebing. Kamu 2 sektor, musuh 3.',
      '20:00: pertempuran selesai. Kamu 2 sektor, musuh 3.',
    ]);
  });
  test('play again starts the same mode, difficulty and team', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('wow.battleMode', '"territory"'));
    await finish(page, { ...LOST, team: 'germany' });
    const battleMode = () => page.evaluate(() => localStorage.getItem('wow.battleMode'));
    await run(page, 24);
    await page.click('#b1');
    await run(page, 2);
    const { G, team } = await snap(page);
    expect(G.over).toBeNull();
    expect(G.t).toBeLessThan(1);
    expect([G.diff, G.map, team]).toEqual([LOST.G.diff, LOST.G.map, 'germany']);
    expect(await battleMode()).toBe('"territory"');
    expect(G.front).toEqual([{ t: 0, own: [0, 0, -1, 1, 1] }]);
    await expect(page.locator('#mt')).toBeHidden();
    await expect(page.locator('#clock')).toContainText('tersisa');
  });
});
test.describe('laptop', () => {
  test.use({ viewport: { width: 1280, height: 720 } });
  test('laptop result fits', async ({ page }) => {
    await finish(page, WON);
    await shot(page, 'laptop-result-win');
    await fitsTheScreen(page);
  });
  test('eight squads', async ({ page }) => {
    await play(page, 'low', EIGHT_SQUADS);
    await shot(page, 'laptop-eight-squads');
  });
  test('stalled attack on the headquarters', async ({ page }) => {
    await play(page, 'low', stalledSiege());
    await shot(page, 'laptop-siege');
  });
  test('supply orders and looting', async ({ page }) => {
    await play(page, 'low', looting());
    await page.keyboard.press('t');
    await run(page, 2);
    await shot(page, 'laptop-supply');
  });
});
test.describe('laptop garrisons', () => {
  test.use({ viewport: { width: 1280, height: 720 } });
  test('garrisons', async ({ page }) => {
    await play(page, 'low', garrisons());
    await page.keyboard.press('t');
    await run(page, 2);
    await shot(page, 'laptop-garrisons');
  });
});
const IPHONE = { width: 393, height: 852 };
for (const [held, viewport] of [
  ['upright', { width: IPHONE.width, height: 700 }],
  ['sideways', { width: IPHONE.height, height: IPHONE.width }],
] as const)
  test.describe(`iPhone ${held}`, () => {
    test.use({ viewport, isMobile: true, hasTouch: true });
    test(`rally point ${held}`, async ({ page }) => {
      await play(page, 'low', rallyPoint());
      await page.tap('[data-sector="1"]');
      await run(page, 2);
      await shot(page, `rally-${held}`);
    });
    test(`raid of the enemy ${held}`, async ({ page }) => {
      await play(page, 'low', raid());
      await shot(page, `raid-${held}`);
    });
    test(`rally point at headquarters ${held}`, async ({ page }) => {
      const G = quietBluff();
      putGarrison(G, 0);
      await play(page, 'low', { G, cam: { x: 0, z: 74, h: 40 } });
      await shot(page, `rally-headquarters-${held}`);
    });
  });
const waitUntilPapersLie = (page: Page) =>
  page.evaluate(async () => {
    const papers = [...document.querySelectorAll('.animate-deal')];
    const motions = papers.flatMap((paper) => paper.getAnimations({ subtree: true }));
    await Promise.all(motions.map((motion) => motion.finished));
    await window.rig.settle();
  });
test.describe('phone held sideways', () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  test('sideways garrisons', async ({ page }) => {
    await play(page, 'low', garrisons());
    await page.tap('[data-sector="1"]');
    await run(page, 2);
    await shot(page, 'sideways-garrisons');
  });
  for (const [name, scene] of Object.entries({ win: WON, loss: LOST, draw: DRAWN }))
    test(`sideways result ${name} fits`, async ({ page }) => {
      await finish(page, scene);
      await shot(page, `sideways-result-${name}`);
      await fitsTheScreen(page);
      await fitsEveryPhone(page, PHONES_SIDEWAYS);
    });
  test('sideways match', async ({ page }) => {
    await play(page, 'low', SCENE.tank);
    await shot(page, 'sideways-match');
  });
  test('sideways eight squads', async ({ page }) => {
    await play(page, 'low', EIGHT_SQUADS);
    await shot(page, 'sideways-eight-squads');
  });
  test('sideways stalled attack on the headquarters', async ({ page }) => {
    await play(page, 'low', stalledSiege());
    await shot(page, 'sideways-siege');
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
    await waitUntilPapersLie(page);
    await shot(page, 'sideways-operation');
    await page.tap('#b1');
    await waitUntilPapersLie(page);
    await shot(page, 'sideways-setup');
  });
});
test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
  test('garrisons', async ({ page }) => {
    await play(page, 'low', garrisons());
    await shot(page, 'phone-garrisons');
    await page.tap('[data-sector="1"]');
    await run(page, 2);
    await shot(page, 'phone-garrison-orders');
  });
  for (const [name, scene] of Object.entries({ win: WON, loss: LOST, draw: DRAWN }))
    test(`phone result ${name} fits`, async ({ page }) => {
      await finish(page, scene);
      await shot(page, `phone-result-${name}`);
      await fitsTheScreen(page);
      await fitsEveryPhone(page, PHONES_UPRIGHT);
    });
  test('match', async ({ page }) => {
    await play(page, 'low', SCENE.tank);
    await shot(page, 'phone-match');
  });
  test('eight squads', async ({ page }) => {
    await play(page, 'low', EIGHT_SQUADS);
    await shot(page, 'phone-eight-squads');
  });
  test('stalled attack on the headquarters', async ({ page }) => {
    await play(page, 'low', stalledSiege());
    await shot(page, 'phone-siege');
  });
  test('a locked garrison beside the own nests', async ({ page }) => {
    await play(page, 'low', guardedHome());
    await shot(page, 'phone-guarded-home');
  });
  test('supply drop', async ({ page }) => {
    await play(page, 'low', drops());
    await page.tap('[data-sector="2"]');
    await run(page, 2);
    await shot(page, 'phone-supply-drop');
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
