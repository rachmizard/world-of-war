// Tangkapan layar patokan. Perbarui dengan `bun run baseline:visual --update-snapshots`.
import { expect, test, type Page } from '@playwright/test';
import type { Match } from '../../src/sim.ts';
import { advance, open, run, snap, state, type Scene, type Tier } from './harness.ts';

// Tiga granat meledak di frame awal: api, asap, puing, kilat, dan bekas gosong
const boom = (G: Match) => { for (const [x, z] of [[-6, 6], [3, 9], [9, 3]]) G.proj.push({ k: 'gren', s: 0, t: .06, T: 1.3, x, z, fx: 0, fz: 20 }); return G; };
const SCENE = {
  tembakan: { G: state(424242, 16), cam: { x: 0, z: 3, h: 30 } },   // senapan mesin, cover, granat
  tank: { G: state(424242, 345), cam: { x: 0, z: 5, h: 34 } },      // dua tank, asap, bangkai
  ledakan: { G: boom(state(424242, 345)), cam: { x: 1, z: 7, h: 26 } },
  pantai: { G: state(424242, 345), cam: { x: 4, z: 38, h: 24 } },   // air, pantulan, markas
};
const shot = async (page: Page, name: string) => expect(await page.screenshot()).toMatchSnapshot(name + '.png');
// Tanpa HUD dan ikon, supaya adegan 3D memenuhi gambar
const ONLY3D = '#hud>*{display:none!important}#ov{visibility:hidden}', ONLYUI = '#gl,#ov{visibility:hidden}';
async function play(page: Page, gfx: Tier, s: Scene, n = 6, css = '') {
  const err = await open(page, gfx, s); if (css) await page.addStyleTag({ content: css }); await page.click('#b1'); await run(page, n);
  const d = await snap(page); expect(d.G.t).toBeGreaterThan(s.G.t); expect(d.G, 'sim di browser = sim di Node').toEqual(JSON.parse(JSON.stringify(advance(s.G, d.G.t)))); expect(err).toEqual([]);
}

for (const gfx of ['low', 'mid', 'high'] as const) for (const k of Object.keys(SCENE) as (keyof typeof SCENE)[]) test(`${gfx} ${k}`, async ({ page }) => { await play(page, gfx, SCENE[k], 6, ONLY3D); await shot(page, `${k}-${gfx}`); });

test.describe('UI', () => {
test.use({ viewport: { width: 640, height: 600 } });
test('menu utama', async ({ page }) => {
  // Latar 3D di menu memakai match acak, jadi hanya UI yang dibandingkan
  expect(await open(page, 'low')).toEqual([]); await page.addStyleTag({ content: ONLYUI }); await shot(page, 'ui-menu');
});
test('jeda', async ({ page }) => { await open(page, 'low', SCENE.tembakan); await shot(page, 'ui-jeda'); });
test('panduan', async ({ page }) => { await open(page, 'low'); await page.evaluate(() => window.uji.seed(77)); await page.click('#b1'); await run(page, 4); await shot(page, 'ui-panduan'); });
test('bidik granat', async ({ page }) => {
  const G = structuredClone(SCENE.tembakan.G); G.units.forEach(u => u.gcd = 0);
  await play(page, 'low', { ...SCENE.tembakan, G }, 3); await page.click(`#cards [aria-label="Infanteri"]`); await page.click('#gr'); await run(page, 3); await shot(page, 'ui-granat');
});
test('menang', async ({ page }) => {
  const G = structuredClone(SCENE.tembakan.G); G.tick = [120, .01]; G.pt.forEach(p => Object.assign(p, { own: 0, by: -1, p: 0 }));
  await open(page, 'low', { ...SCENE.tembakan, G }); await page.click('#b1'); await run(page, 4); await expect(page.locator('#mt')).toHaveText('Menang'); await shot(page, 'ui-menang');
  await page.click('#b1'); await run(page, 2); const d = await snap(page); expect(d.G.over).toBeNull(); expect(d.G.t).toBeLessThan(1); await expect(page.locator('#mt')).toBeHidden();
});
});
test.describe('HP', () => {
  test.use({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
  test('match', async ({ page }) => { await play(page, 'low', SCENE.tank, 4); await shot(page, 'hp-match'); });
  test('menu', async ({ page }) => { await open(page, 'low'); await page.addStyleTag({ content: ONLYUI }); await shot(page, 'hp-menu'); });
});
