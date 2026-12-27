// Semua kontrol dari README, diperiksa lewat state match, bukan gambar.
import { expect, test, type Page } from '@playwright/test';
import { open, run, snap, state, type Snap } from './harness.ts';

const G0 = state(7919, 4), mine = (d: Snap) => d.G.units.filter(u => !u.s), on = (page: Page) => page.locator('#cards [aria-pressed=true]').count();
const start = async (page: Page) => { const G = structuredClone(G0); G.sd[0].sup = 400; await open(page, 'low', { G, cam: { x: 0, z: 10, h: 40 } }); await page.click('#b1'); await run(page, 2); };

test.use({ viewport: { width: 640, height: 600 } });
test('mouse dan keyboard', async ({ page }) => {
  await start(page); const n = mine(await snap(page)).length; let d: Snap;
  await page.keyboard.press('1'); expect(await on(page)).toBe(1);
  await page.keyboard.press('q'); expect(await on(page)).toBe(n);
  await page.keyboard.press('Escape'); expect(await on(page)).toBe(0);
  await page.click('#cards [data-u]'); expect(await on(page)).toBe(1); const id = +(await page.locator('#cards [aria-pressed=true]').getAttribute('data-u'))!, me = async () => (await snap(page)).G.units.find(u => u.id === id)!;
  const before = (await me()).path.at(-1); await page.mouse.click(200, 120); const u = await me(); expect(u.st).toBe('move'); expect(u.path.at(-1)).not.toEqual(before);
  await page.keyboard.press('g'); await expect(page.locator('#gr')).toHaveClass('on'); await page.mouse.click(330, 140); expect((await me()).want).not.toBeNull();
  await page.keyboard.press('r'); expect((await me()).st).toBe('retreat');
  const s0 = (await snap(page)).G.sd[0]; await page.click('#buy [data-k=mg]'); d = await snap(page); expect(d.G.sd[0].q.length).toBe(s0.q.length + 1); expect(d.G.sd[0].q.at(-1)!.k).toBe('mg'); expect(d.G.sd[0].sup).toBeCloseTo(s0.sup - 130);
  const c0 = d.cam; await page.mouse.move(200, 120); await page.mouse.wheel(0, 100); await expect.poll(async () => (await snap(page)).cam.h).toBeGreaterThan(c0.h);
  await page.keyboard.down('d'); await run(page, 2); await page.keyboard.up('d'); d = await snap(page); expect(d.cam.x).toBeGreaterThan(c0.x);
  await page.mouse.move(300, 150); await page.mouse.down(); await page.mouse.move(240, 150, { steps: 4 }); await page.mouse.up(); expect((await snap(page)).cam.x).toBeGreaterThan(d.cam.x);
  await page.click('#mini', { position: { x: 10, y: 10 } }); expect((await snap(page)).cam.z).toBeLessThan(-20);
  await page.click('#pause'); await expect(page.locator('#mt')).toHaveText('Jeda'); const t = (await snap(page)).G.t; await run(page, 2); expect((await snap(page)).G.t).toBe(t);
  await page.click('#b1'); await run(page, 2); expect((await snap(page)).G.t).toBeGreaterThan(t);
});

test.describe('HP', () => {
  test.use({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
  test('sentuh', async ({ page }) => {
    await start(page); await page.tap('#al'); expect(await on(page)).toBe(mine(await snap(page)).length);
    await page.tap('#cards [data-u]'); const id = +(await page.locator('#cards [aria-pressed=true]').getAttribute('data-u'))!, me = async () => (await snap(page)).G.units.find(u => u.id === id)!;
    const before = (await me()).path.at(-1); await page.touchscreen.tap(120, 260); expect((await me()).path.at(-1)).not.toEqual(before);
    await page.tap('#re'); expect((await me()).st).toBe('retreat');
  });
});
