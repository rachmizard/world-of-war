// Every control from the README, checked through match state, not images.
import { expect, test, type Page } from '@playwright/test';
import { open, run, snap, state, type Snap } from './harness.ts';

const G0 = state(7919, 4), mine = (d: Snap) => d.G.units.filter(u => !u.s), on = (page: Page) => page.locator('#cards [aria-pressed=true]').count();
const start = async (page: Page) => { const G = structuredClone(G0); G.sd[0].sup = 400; await open(page, 'low', { G, cam: { x: 0, z: 10, h: 40 } }); await page.click('#b1'); await run(page, 2); };

test.use({ viewport: { width: 640, height: 600 } });
test('mouse and keyboard', async ({ page }) => {
  await start(page); const n = mine(await snap(page)).length; let d: Snap;
  await page.keyboard.press('1'); expect(await on(page)).toBe(1);
  await page.keyboard.press('q'); expect(await on(page)).toBe(n);
  await page.keyboard.press('Escape'); expect(await on(page)).toBe(0);
  await page.click('#cards [data-u]'); expect(await on(page)).toBe(1); const id = +(await page.locator('#cards [aria-pressed=true]').getAttribute('data-u'))!, me = async () => (await snap(page)).G.units.find(u => u.id === id)!;
  const before = (await me()).path.at(-1); await page.mouse.click(200, 120); const u = await me(); expect(u.st).toBe('move'); expect(u.path.at(-1)).not.toEqual(before);
  await page.keyboard.press('g'); await expect(page.locator('#gr')).toHaveAttribute('aria-pressed', 'true'); await page.mouse.click(330, 140); expect((await me()).want).not.toBeNull();
  await page.keyboard.press('r'); expect((await me()).st).toBe('retreat');
  const s0 = (await snap(page)).G.sd[0]; await page.click('#buy [data-k=mg]'); d = await snap(page); expect(d.G.sd[0].q.length).toBe(s0.q.length + 1); expect(d.G.sd[0].q.at(-1)!.k).toBe('mg'); expect(d.G.sd[0].sup).toBeCloseTo(s0.sup - 130);
  const c0 = d.cam; await page.mouse.move(200, 120); await page.mouse.wheel(0, 100); await expect.poll(async () => (await snap(page)).cam.h).toBeGreaterThan(c0.h);
  await page.keyboard.down('d'); await run(page, 2); await page.keyboard.up('d'); d = await snap(page); expect(d.cam.x).toBeGreaterThan(c0.x);
  await page.mouse.move(300, 150); await page.mouse.down(); await page.mouse.move(240, 150, { steps: 4 }); await page.mouse.up(); expect((await snap(page)).cam.x).toBeGreaterThan(d.cam.x);
  await page.click('#mini', { position: { x: 10, y: 10 } }); expect((await snap(page)).cam.z).toBeLessThan(-20);
  await page.click('#pause'); await expect(page.locator('#mt')).toHaveText('Jeda'); const t = (await snap(page)).G.t; await run(page, 2); expect((await snap(page)).G.t).toBe(t);
  await page.click('#b1'); await run(page, 2); expect((await snap(page)).G.t).toBeGreaterThan(t);
});

test('menu, guide and settings', async ({ page }) => {
  const err = await open(page, 'low'), btn = (name: string) => page.getByRole('button', { name, exact: true }), saved = (k: string) => page.evaluate(k => localStorage.getItem('wow.' + k), k);
  await btn('Sulit').click(); await expect(btn('Sulit')).toHaveAttribute('aria-pressed', 'true'); expect(await saved('diff')).toBe('"hard"');
  await btn('Sedang').click(); await run(page, 1); await expect(btn('Sedang')).toHaveAttribute('aria-pressed', 'true'); expect(await saved('gfx')).toBe('"mid"'); await btn('Ringan').click();
  await btn('Mulai dengan panduan').click(); await run(page, 2); await expect(page.locator('#guide')).toContainText('Ketuk regu infanterimu.'); expect((await snap(page)).G.diff).toBe('hard');
  // Each guide step advances once its order is given
  await page.click('#cards [data-u]'); await run(page, 2); await expect(page.locator('#guide')).toContainText('titik A');
  await page.click('#skip'); await expect(page.locator('#guide')).toBeHidden(); expect((await snap(page)).G.hold).toBe(0);
  await btn('Pilih semua').click(); expect(await on(page)).toBe(mine(await snap(page)).length); await btn('Batal pilih').click(); expect(await on(page)).toBe(0); await expect(page.locator('#re')).toHaveCount(0);
  await page.click('#snd'); await expect(page.locator('#snd')).toHaveAttribute('aria-pressed', 'true'); expect(await saved('mute')).toBe('false');
  // Tapping a card that is already selected moves the camera to its squad
  await page.click('#cards [data-u]'); await page.click('#cards [data-u]'); const d = await snap(page), u = mine(d)[0]; expect(d.cam.x).toBeCloseTo(u.x, 0); expect(d.cam.z).toBeCloseTo(Math.min(38, u.z), 0);
  await page.click('#pause'); await expect(page.locator('#dif')).toBeHidden(); await btn('Keluar dari match').click(); await btn('Batal').click(); await expect(page.locator('#mt')).toHaveText('Jeda'); await btn('Keluar dari match').click(); await btn('Ya, keluar').click(); await expect(page.locator('#mt')).toHaveText('World of War'); await expect(page.locator('#dock')).toBeHidden(); await run(page, 2);
  await expect.poll(() => page.locator('#ov').evaluate(e => e.clientHeight)).toBe(600);
  await btn('Langsung main tanpa panduan').click(); await run(page, 2); await expect(page.locator('#guide')).toBeHidden(); await expect(page.locator('#dock')).toBeVisible(); expect(err).toEqual([]);
});
test('answers to orders', async ({ page }) => {
  // Words over the battlefield are drawn on the canvas, so collect them there
  const G = structuredClone(G0); Object.assign(G.sd[0], { sup: 100, q: [] }); const u = G.units.find(u => !u.s && u.k === 'inf')!, said = () => page.evaluate(() => { const w = window as unknown as { said: string[] }, s = w.said; w.said = []; return s; });
  await open(page, 'low', { G, cam: { x: 0, z: 10, h: 40 } }); await expect(page.locator('#mb')).toContainText('sampai poin merah habis');
  await page.evaluate(() => { const w = window as unknown as { said: string[] }, P = CanvasRenderingContext2D.prototype, f = P.fillText; w.said = []; P.fillText = function (t, ...a) { w.said.push(t); f.call(this, t, ...a); }; });
  await page.click('#b1'); await run(page, 1); await expect(page.locator('#buy [data-k=mg]')).toContainText(/Kurang \d+/); await said();
  await page.mouse.click(200, 120); await run(page, 1); expect(await said()).toContain('Pilih regu dulu');
  await page.click(`#cards [data-u="${u.id}"]`); await expect(page.locator('#gr')).toBeVisible(); await page.click('#re'); await expect(page.locator('#gr')).toBeHidden(); await page.keyboard.press('g'); await said();
  await page.mouse.click(200, 120); await run(page, 1); expect(await said()).toContain('Sedang mundur'); expect((await snap(page)).G.units.find(v => v.id === u.id)!.want).toBeNull();
});
test('result ignores early taps', async ({ page }) => {
  const G = structuredClone(G0); G.tick = [120, .01]; G.pt.forEach(p => Object.assign(p, { own: 0, by: -1, p: 0 }));
  await open(page, 'low', { G, cam: { x: 0, z: 10, h: 40 } }); await page.click('#b1'); await run(page, 4);
  const tap = async () => { const b = (await page.locator('#b1').boundingBox())!; await page.mouse.click(b.x + 20, b.y + 20); };
  await tap(); await expect(page.locator('#mt')).toHaveText('Menang'); await run(page, 24); await tap(); await expect(page.locator('#mt')).toBeHidden();
});
test('messages and queue', async ({ page }) => {
  const G = structuredClone(G0); Object.assign(G.sd[0], { sup: 400, q: [] }); G.pt[0] = { own: -1, by: 0, p: .999 }; G.units.filter(u => !u.s).forEach(u => Object.assign(u, { x: -18, z: 2, px: -18, pz: 2, path: [], st: 'idle' }));
  await open(page, 'low', { G, cam: { x: 0, z: 10, h: 40 } }); await page.click('#b1'); await run(page, 4); await expect(page.locator('#msg')).toContainText('Titik A milikmu');
  await page.click('#buy [data-k=mg]'); await expect(page.locator('#buy [data-k=mg]')).toContainText('Datang…'); const fast = (n: number) => page.evaluate(n => window.rig.run(n, 100), n); await fast(20);
  expect(parseFloat(await page.locator('#buy [data-k=mg] i').evaluate((e: HTMLElement) => e.style.width))).toBeGreaterThan(20);
  await fast(17); await expect(page.locator('#msg')).not.toContainText('Titik A milikmu');
});
test('window resize', async ({ page }) => {
  await start(page); const box = (id: string) => page.locator(id).evaluate((e: HTMLCanvasElement) => [e.clientWidth, e.clientHeight, e.width / e.clientWidth]);
  for (const [width, height] of [[900, 640], [420, 560]]) {
    await page.setViewportSize({ width, height }); await run(page, 3); const [w, h] = await box('#gl'); expect([w, h]).toEqual((await box('#ov')).slice(0, 2)); expect(w).toBe(width); expect((await box('#gl'))[2]).toBeCloseTo(1, 1);
    // A tap still lands where the player points
    await page.keyboard.press('Escape'); await page.click('#cards [data-u]'); await page.mouse.click(width / 2, h / 2); const d = await snap(page), u = d.G.units.find(u => !u.s)!; expect(Math.hypot(u.path.at(-1)![0] - d.cam.x, u.path.at(-1)![1] - d.cam.z)).toBeLessThan(6);
  }
});
test('zoom', async ({ page }) => {
  await start(page); const { width, height } = await page.locator('#ov').evaluate((e: HTMLCanvasElement) => ({ width: e.clientWidth, height: e.clientHeight }));
  for (const [dy, h] of [[-100, 16], [100, 78]]) {
    await page.mouse.move(200, 120); for (let i = 0; i < 20; i++) await page.mouse.wheel(0, dy); await run(page, 1); expect((await snap(page)).cam.h).toBe(h);
    // At both ends of the zoom, a click in the middle still lands on the camera centre
    await page.keyboard.press('Escape'); await page.click('#cards [data-u]'); await page.mouse.click(width / 2, height / 2); const d = await snap(page), u = mine(d)[0]; expect(Math.hypot(u.path.at(-1)![0] - d.cam.x, u.path.at(-1)![1] - d.cam.z)).toBeLessThan(6);
  }
});
test('paused HUD', async ({ page }) => {
  await start(page); await page.click('#pause'); await expect(page.getByRole('dialog', { name: 'Jeda' })).toBeFocused();
  await page.locator('#buy [data-k=mg]').evaluate((e: HTMLElement) => e.focus()); expect(await page.evaluate(() => document.activeElement!.closest('#hud'))).toBeNull();
  await page.keyboard.press('Tab'); expect(await page.evaluate(() => !!document.activeElement!.closest('#menu'))).toBe(true);
});
test('lost graphics', async ({ page }) => {
  await start(page); await page.evaluate(() => (document.getElementById('gl') as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  await expect(page.locator('#mt')).toHaveText('Grafis berhenti'); await expect(page.locator('#b1')).toHaveText('Muat ulang'); await expect(page.locator('#dock')).toBeHidden(); expect(await page.evaluate(() => localStorage.getItem('wow.gfx'))).toBe('"low"');
});

test.describe('phone held sideways', () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  test('reach', async ({ page }) => {
    await open(page, 'low'); for (const id of ['#b1', '#b2']) await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
    await page.tap('#b1'); await run(page, 2); await page.tap('#al'); await page.tap('#snd'); await expect(page.locator('#snd')).toHaveAttribute('aria-pressed', 'true');
    expect(await page.locator('#dock').evaluate((e: HTMLElement) => e.offsetHeight)).toBeLessThanOrEqual(78); await page.tap('#pause'); await expect(page.locator('#mt')).toHaveText('Jeda'); await expect(page.locator('#b2')).toBeInViewport({ ratio: 1 });
  });
});
test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
  test('touch', async ({ page }) => {
    await start(page); await page.tap('#al'); expect(await on(page)).toBe(mine(await snap(page)).length);
    await page.tap('#cards [data-u]'); const id = +(await page.locator('#cards [aria-pressed=true]').getAttribute('data-u'))!, me = async () => (await snap(page)).G.units.find(u => u.id === id)!;
    const before = (await me()).path.at(-1); await page.touchscreen.tap(120, 260); expect((await me()).path.at(-1)).not.toEqual(before);
    await page.tap('#re'); expect((await me()).st).toBe('retreat');
  });
});
