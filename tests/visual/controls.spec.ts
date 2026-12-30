// Every control from the README, checked through match state, not images.
import { expect, test, type Page } from '@playwright/test';
import { CFG as C, Sim, type Match, type Unit } from '../../src/sim.ts';
import { FIRST_MAP } from '../../src/maps.ts';
import {
  FRAME,
  facingArmies,
  open,
  run,
  runUndrawn,
  snap,
  state,
  type Snap,
  type Team,
} from './harness.ts';

const G0 = state(7919, 4);
const mine = (d: Snap) => d.G.units.filter((u) => !u.s);
const on = (page: Page) => page.locator('#cards [aria-pressed=true]').count();
const start = async (page: Page) => {
  const G = structuredClone(G0);
  G.sd[0].sup = 400;
  await open(page, 'low', { G, cam: { x: 0, z: 10, h: 40 } });
  await page.click('#b1');
  await run(page, 2);
};

test.use({ viewport: { width: 640, height: 600 } });
// A quiet field: three blue squads in a row at z 20, one red squad far away at the top. The camera looks at the middle squad, so it is in the middle of the canvas
const centreOfOpenField = (page: Page) =>
  page.evaluate(() => {
    const rail = document.getElementById('rail')!.getBoundingClientRect();
    const canvas = document.getElementById('ov') as HTMLCanvasElement;
    return { x: rail.left / 2, y: canvas.clientHeight / 2 };
  });
const field = async (page: Page, foe = { x: 0, z: -34 }) => {
  const G = Sim.newGame(5, 'easy', 1);
  G.units = [];
  for (const [k, x] of [
    ['inf', -9],
    ['mg', 0],
    ['inf', 9],
  ] as const)
    Sim.spawn(G, 0, k, x);
  Sim.spawn(G, 1, 'inf');
  G.units.forEach((u) =>
    Object.assign(u, u.s ? { ...foe, px: foe.x, pz: foe.z } : { z: 20, pz: 20 }),
  );
  await open(page, 'low', { G, cam: { x: 0, z: 20, h: 40 } });
  await page.click('#b1');
  await run(page, 2);
  const mid = await centreOfOpenField(page);
  const unit = async (id: number) => (await snap(page)).G.units.find((u) => u.id === id)!;
  return {
    ids: G.units.filter((u) => !u.s).map((u) => u.id),
    foe: G.units.find((u) => u.s)!.id,
    mid,
    unit,
    end: async (id: number) => (await unit(id)).path.at(-1)!,
    picked: () =>
      page
        .locator('#cards [aria-pressed=true]')
        .evaluateAll((a) => a.map((e) => +(e as HTMLElement).dataset.u!)),
  };
};
const dragMapTo = async (page: Page, x: number, z: number) => {
  const { width, depth } = Sim.field(FIRST_MAP);
  const box = (await page.locator('#mini').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 4);
  await page.mouse.move(
    box.x + (x / width + 0.5) * box.width,
    box.y + (z / depth + 0.5) * box.height,
  );
  await page.mouse.up();
};
const openShop = (page: Page) => page.locator('[data-free][aria-expanded=false]').click();
test('mouse', async ({ page }) => {
  const { ids, foe, mid, unit, end, picked } = await field(page, { x: 0, z: 8 });
  await page.mouse.click(mid.x, mid.y);
  expect(await picked()).toEqual([ids[1]]);
  // Left click on the ground gives no order, right click does
  await page.mouse.click(mid.x, mid.y + 90);
  expect((await unit(ids[1])).st).toBe('idle');
  expect(await picked()).toEqual([ids[1]]);
  await page.mouse.click(mid.x, mid.y + 90, { button: 'right' });
  expect((await unit(ids[1])).st).toBe('move');
  expect((await end(ids[1]))[1]).toBeGreaterThan(21);
  // The box takes the squads inside it, and only those
  const drag = async (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    button: 'left' | 'middle' = 'left',
  ) => {
    await page.mouse.move(x0, y0);
    await page.mouse.down({ button });
    await page.mouse.move(x1, y1, { steps: 4 });
    await page.mouse.up({ button });
  };
  await drag(20, 130, 520, mid.y * 2 - 20);
  expect(await picked()).toEqual(ids);
  await drag(20, 130, 40, 150);
  expect(await picked()).toEqual(ids);
  await drag(mid.x + 40, mid.y + 60, 600, mid.y - 60);
  expect(await picked()).toEqual([ids[2]]);
  // Middle drag moves the camera, and the selection stays
  const c = (await snap(page)).cam;
  await drag(300, 150, 240, 150, 'middle');
  expect((await snap(page)).cam.x).toBeGreaterThan(c.x);
  expect(await picked()).toEqual([ids[2]]);
  // Right click on an enemy attacks it: move the camera until the enemy is in the middle
  await dragMapTo(page, 0, 8);
  await run(page, 6);
  await page.mouse.click(mid.x, mid.y, { button: 'right' });
  expect((await unit(ids[2])).focus).toBe(foe);
});
test('keyboard orders', async ({ page }) => {
  const { ids, mid, unit, end, picked } = await field(page);
  const key = (k: string) => page.keyboard.press(k);
  const aim = (id: string) => page.locator(id).getAttribute('aria-pressed');
  await key('q');
  expect(await picked()).toEqual(ids);
  await expect(page.locator('#go kbd')).toHaveText('E');
  await key('e');
  expect(await aim('#go')).toBe('true');
  await page.mouse.click(mid.x, mid.y - 60);
  expect(await aim('#go')).toBe('false');
  for (const id of ids) expect((await unit(id)).am).toBeTruthy();
  await key('f');
  for (const id of ids) {
    const u = await unit(id);
    expect(u.am).toBeUndefined();
    expect(u.path).toEqual([]);
    expect(u.st).toBe('idle');
  }
  await key('1');
  for (const [k, x] of [
    ['z', -18],
    ['x', 0],
    ['c', 18],
  ] as const) {
    await key(k);
    const [ex, ez] = await end(ids[0]);
    expect(Math.hypot(ex - x, ez)).toBeLessThan(6);
    expect((await unit(ids[0])).am).toBeUndefined();
  }
  await key('e');
  await key('x');
  expect((await unit(ids[0])).am).toEqual([0, 0]);
  await key('g');
  expect(await aim('#gr')).toBe('true');
  await page.mouse.click(mid.x, mid.y - 60);
  const u = await unit(ids[0]);
  expect(u.want).not.toBeNull();
  expect(u.am).toBeUndefined();
  // Right click leaves the aim without an order
  await key('3');
  await key('e');
  await page.mouse.click(mid.x, mid.y - 60, { button: 'right' });
  expect(await aim('#go')).toBe('false');
  expect((await unit(ids[2])).st).toBe('idle');
  await key('r');
  expect((await unit(ids[2])).st).toBe('retreat');
  // Esc: aim, selection, pause, and back to the match
  await key('1');
  await key('e');
  await key('Escape');
  expect(await aim('#go')).toBe('false');
  expect(await picked()).toEqual([ids[0]]);
  await key('Escape');
  expect(await picked()).toEqual([]);
  await key('Escape');
  await expect(page.locator('#mt')).toHaveText('Jeda');
  await page.getByRole('button', { name: 'Cara main', exact: true }).click();
  await expect(page.locator('#keys')).toContainText('Klik kanan');
  await key('Escape');
  await expect(page.locator('#mt')).toHaveText('Jeda');
  await page.click('#b2');
  await expect(page.locator('#mt')).toHaveText('Keluar?');
  await key('Escape');
  await expect(page.locator('#mt')).toHaveText('Jeda');
  await key('Escape');
  await expect(page.locator('#mt')).toBeHidden();
  await key('e');
  await expect(page.locator('#msg')).toContainText('Pilih regu dulu');
});
test('WASD gives no order, and browser shortcuts stay closed', async ({ page }) => {
  const { ids, unit, picked } = await field(page);
  await page.keyboard.press('1');
  await page.keyboard.press('z');
  const { path } = await unit(ids[0]);
  for (const k of 'wasd') await page.keyboard.press(k);
  expect((await unit(ids[0])).path).toEqual(path);
  expect(await picked()).toEqual([ids[0]]);
  await expect(page.locator('#go')).toHaveAttribute('aria-pressed', 'false');
  const stopped = (type: string, init: object) =>
    page.evaluate(
      ([t, i]) => {
        const e =
          t === 'wheel'
            ? new WheelEvent(t, { ...i, bubbles: true, cancelable: true })
            : new KeyboardEvent(t, { ...i, bubbles: true, cancelable: true });
        document.getElementById('dock')!.dispatchEvent(e);
        return e.defaultPrevented;
      },
      [type, init] as const,
    );
  for (const key of 'sdf') expect(await stopped('keydown', { key, ctrlKey: true })).toBe(true);
  expect(await stopped('wheel', { ctrlKey: true, deltaY: 100 })).toBe(true);
});
test('groups and numbers', async ({ page }) => {
  const { ids, picked } = await field(page);
  const key = (k: string) => page.keyboard.press(k);
  for (const [i, id] of ids.entries()) {
    await key(`${i + 1}`);
    expect(await picked()).toEqual([id]);
  }
  await key('q');
  await key('Shift+Digit4');
  await key('1');
  await key('Control+Digit5');
  await key('4');
  expect(await picked()).toEqual(ids);
  await key('5');
  expect(await picked()).toEqual([ids[0]]);
  await expect(page.locator(`#cards [data-u="${ids[0]}"] kbd`)).toHaveText(['1', '4 5']);
  // A second press moves the camera there
  await key('5');
  expect((await snap(page)).cam.x).toBeCloseTo(-9, 0);
});
test('number keys 1 to 8 select eight squads and eight groups', async ({ page }) => {
  const G = facingArmies(8);
  G.sd[0].sup = 600;
  const ids = G.units.filter((u) => !u.s).map((u) => u.id);
  await open(page, 'low', { G, cam: { x: 0, z: 10, h: 40 } });
  await page.click('#b1');
  await run(page, 1);
  const picked = () =>
    page
      .locator('#cards [aria-pressed=true]')
      .evaluateAll((cards) => cards.map((card) => +(card as HTMLElement).dataset.u!));
  await expect(page.locator('[data-free]')).toHaveCount(0);
  await expect(page.locator('#res')).toContainText('Regu penuh');
  await page.click('#res');
  await expect(page.locator('#msg')).toContainText('kalau ada regu yang hilang');
  await expect(page.locator('#buy')).toHaveCount(0);
  for (const [i, id] of ids.entries()) {
    await page.keyboard.press(`${i + 1}`);
    expect(await picked()).toEqual([id]);
  }
  for (const [i, id] of ids.entries()) {
    await page.click(`#cards [data-u="${id}"]`);
    await page.keyboard.press(`Shift+Digit${8 - i}`);
    await page.keyboard.press(`${8 - i}`);
    expect(await picked()).toEqual([id]);
  }
  await page.keyboard.press('9');
  expect(await picked()).toHaveLength(1);
});
test('a lost squad leaves its number free', async ({ page }) => {
  const G = Sim.newGame(5, 'easy', 1);
  G.units = [];
  for (const x of [-9, 0, 9]) Sim.spawn(G, 0, 'inf', x);
  const [a, b, c] = G.units.map((u) => u.id);
  const mark = () => page.locator('#cards [aria-pressed=true]').getAttribute('data-u');
  // A red squad next to the second one, which has almost no health left
  Sim.spawn(G, 1, 'inf');
  Object.assign(G.units[1], { hp: 0.5, z: 0, pz: 0 });
  Object.assign(G.units[3], { x: 0, px: 0, z: -6, pz: -6 });
  await open(page, 'low', { G, cam: { x: 0, z: 10, h: 40 } });
  await page.click('#b1');
  await run(page, 1);
  await page.keyboard.press('2');
  expect(await mark()).toBe(`${b}`);
  await page.evaluate(() => window.rig.run(15, 100));
  await expect(page.locator(`#cards [data-u="${b}"]`)).toHaveCount(0);
  await page.keyboard.press('3');
  expect(await mark()).toBe(`${c}`);
  await page.keyboard.press('1');
  expect(await mark()).toBe(`${a}`);
  // Space goes to the last alert: the place where the squad was lost
  await dragMapTo(page, 20, 70);
  await page.keyboard.press(' ');
  const { cam } = await snap(page);
  expect(Math.hypot(cam.x, cam.z)).toBeLessThan(3);
});
test('camera', async ({ page }) => {
  await field(page);
  const cam = async () => (await snap(page)).cam;
  const c0 = await cam();
  await page.mouse.move(200, 120);
  await page.mouse.wheel(0, 100);
  await expect.poll(async () => (await cam()).h).toBeGreaterThan(c0.h);
  for (const [k, axis, way] of [
    ['ArrowRight', 'x', 1],
    ['ArrowLeft', 'x', -1],
    ['ArrowUp', 'z', -1],
    ['ArrowDown', 'z', 1],
    ['d', 'x', 1],
    ['a', 'x', -1],
    ['w', 'z', -1],
    ['s', 'z', 1],
    ['W', 'z', -1],
  ] as const) {
    const c = await cam();
    await page.keyboard.down(k);
    await run(page, 2);
    await page.keyboard.up(k);
    expect(((await cam())[axis] - c[axis]) * way).toBeGreaterThan(0);
  }
  for (const [x, y, axis, way] of [
    [2, 300, 'x', -1],
    [637, 300, 'x', 1],
    [320, 2, 'z', -1],
    [320, 597, 'z', 1],
  ] as const) {
    const c = await cam();
    await page.mouse.move(x, y);
    await run(page, 2);
    expect(((await cam())[axis] - c[axis]) * way).toBeGreaterThan(0);
  }
  await page.mouse.move(320, 200);
  const c2 = await cam();
  await run(page, 2);
  expect(await cam()).toEqual(c2);
  await dragMapTo(page, 0, -70);
  expect((await cam()).z).toBeCloseTo(-70, -1);
});
test('buttons', async ({ page }) => {
  await start(page);
  const s0 = (await snap(page)).G.sd[0];
  await openShop(page);
  await page.click('#buy [data-k=mg]');
  const d = await snap(page);
  expect(d.G.sd[0].q.length).toBe(s0.q.length + 1);
  expect(d.G.sd[0].q.at(-1)!.k).toBe('mg');
  expect(d.G.sd[0].sup).toBeCloseTo(s0.sup - 130);
  await page.click('#pause');
  await expect(page.locator('#mt')).toHaveText('Jeda');
  const { t } = (await snap(page)).G;
  await run(page, 2);
  expect((await snap(page)).G.t).toBe(t);
  await page.click('#b1');
  await run(page, 2);
  expect((await snap(page)).G.t).toBeGreaterThan(t);
});
// The rule itself, without a browser
test('attack-move rules', () => {
  const play = (k: 'inf' | 'mg' | 'tank', foe: 'inf' | 'tank' | null) => {
    const G = Sim.newGame(3, 'easy', 1);
    G.units = [];
    Sim.spawn(G, 0, k);
    const u = G.units[0];
    Object.assign(u, { x: 16, z: 30 });
    if (foe) {
      Sim.spawn(G, 1, foe);
      Object.assign(G.units[1], { x: 16, z: 2, hp: foe === 'tank' ? 420 : 30 });
    }
    return {
      G,
      u,
      step: (s: number, until = () => false) => {
        for (let i = 0; i < s * 20 && !until(); i++) {
          Sim.step(G);
          G.ev.length = 0;
        }
      },
    };
  };
  {
    const { G, u, step } = play('inf', 'inf');
    Sim.attackMove(G, u, 16, -10);
    step(20, () => u.st === 'idle');
    expect(G.units.length).toBe(2);
    expect(u.z).toBeGreaterThan(2);
    expect(u.am).toEqual([16, -10]);
    step(60, () => !u.am);
    expect(G.units.length).toBe(1);
    expect(u.st).toBe('idle');
    expect(Math.hypot(u.x - 16, u.z + 10)).toBeLessThan(6);
  }
  {
    const { G, u, step } = play('mg', 'inf');
    Sim.attackMove(G, u, 16, -10);
    step(20, () => u.st === 'idle');
    const { z } = u;
    step(30, () => u.set >= 1);
    expect(u.z).toBeCloseTo(z, 1);
    step(60, () => !u.am);
    expect(G.units.length).toBe(1);
  }
  // A machine gun cannot hurt a tank, so it does not stop for one
  {
    const { G, u, step } = play('mg', 'tank');
    Sim.attackMove(G, u, 16, 12);
    step(3);
    expect(G.units[1].vis).toBe(1);
    expect(u.st).toBe('move');
  }
  for (const cancel of [
    (G: Match, u: Unit) => Sim.move(G, u, 0, 30),
    (G: Match, u: Unit) => Sim.attack(G, u, 99),
    (G: Match, u: Unit) => Sim.grenade(G, u, 16, 20),
    (G: Match, u: Unit) => Sim.retreat(G, u),
    (_: Match, u: Unit) => Sim.stop(u),
  ]) {
    const { G, u } = play('inf', null);
    Sim.attackMove(G, u, 16, -10);
    cancel(G, u);
    expect('am' in u).toBe(false);
  }
  const { G, u } = play('inf', null);
  Sim.retreat(G, u);
  expect(Sim.stop(u)).toBe(false);
  expect(Sim.attackMove(G, u, 0, 0)).toBe(false);
  expect(u.st).toBe('retreat');
});

test('menu, guide and settings', async ({ page }) => {
  const err = await open(page, 'low');
  const btn = (name: string) => page.getByRole('button', { name, exact: true });
  const saved = (k: string) => page.evaluate((key) => localStorage.getItem(`wow.${key}`), k);
  await btn('Tekan untuk mulai').click();
  await btn('Pengaturan').click();
  await btn('Sedang').click();
  await run(page, 1);
  await expect(btn('Sedang')).toHaveAttribute('aria-pressed', 'true');
  expect(await saved('gfx')).toBe('"mid"');
  await btn('Ringan').click();
  await btn('Kembali').click();
  await btn('Lawan komputer').click();
  await btn('Lanjut').click();
  await btn('Sulit').click();
  await expect(btn('Sulit')).toHaveAttribute('aria-pressed', 'true');
  expect(await saved('diff')).toBe('"hard"');
  await btn('Mulai bertempur').click();
  await run(page, 2);
  await expect(page.locator('#guide')).toContainText('Klik regu infanterimu.');
  expect((await snap(page)).G.diff).toBe('hard');
  // Each guide step advances once its order is given
  await page.click('#cards [data-u]');
  await run(page, 2);
  await expect(page.locator('#guide')).toContainText('titik yang ditunjuk panah');
  await page.click('#skip');
  await expect(page.locator('#guide')).toBeHidden();
  expect((await snap(page)).G.hold).toBe(0);
  await btn('Batal pilih').click();
  await btn('Pilih semua').click();
  expect(await on(page)).toBe(mine(await snap(page)).length);
  await btn('Batal pilih').click();
  expect(await on(page)).toBe(0);
  await expect(page.locator('#re')).toHaveCount(0);
  await page.click('#snd');
  await expect(page.locator('#snd')).toHaveAttribute('aria-pressed', 'true');
  expect(await saved('mute')).toBe('false');
  // Tapping a card that is already selected moves the camera to its squad
  await page.click('#cards [data-u]');
  await page.click('#cards [data-u]');
  const d = await snap(page);
  const u = mine(d)[0];
  expect(d.cam.x).toBeCloseTo(u.x, 0);
  expect(d.cam.z).toBeCloseTo(Math.min(84, u.z), 0);
  await page.click('#pause');
  await btn('Pengaturan').click();
  const music = page.getByRole('slider', { name: 'Musik' });
  await expect(music).toHaveValue('1');
  await music.fill('0.4');
  expect(await saved('mus')).toBe('0.4');
  await page.getByRole('switch', { name: 'Bisukan semua' }).click();
  expect(await saved('mute')).toBe('true');
  await btn('Kembali').click();
  await btn('Keluar ke menu').click();
  await btn('Batal').click();
  await expect(page.locator('#mt')).toHaveText('Jeda');
  await btn('Keluar ke menu').click();
  await btn('Ya, keluar').click();
  await expect(page.getByRole('heading', { name: 'World of War' })).toBeVisible();
  await expect(page.locator('#dock')).toBeHidden();
  await run(page, 2);
  await expect.poll(() => page.locator('#ov').evaluate((e) => e.clientHeight)).toBe(600);
  await btn('Lawan komputer').click();
  await btn('Lanjut').click();
  await page.getByRole('switch', { name: /panduan/ }).click();
  expect(await saved('guided')).toBe('false');
  await btn('Mulai bertempur').click();
  await run(page, 2);
  await expect(page.locator('#guide')).toBeHidden();
  await expect(page.locator('#dock')).toBeVisible();
  expect(err).toEqual([]);
});
const FROM_KEY_CAP_TO_MARKER = 14;
test('answers to orders', async ({ page }) => {
  // Words over the battlefield are drawn on the canvas, so collect them there
  const G = structuredClone(G0);
  Object.assign(G.sd[0], { sup: 100, q: [] });
  const u = G.units.find((o) => !o.s && o.k === 'inf')!;
  const said = () =>
    page.evaluate(() => {
      const w = window as unknown as { said: string[] };
      const s = w.said;
      w.said = [];
      return s;
    });
  await open(page, 'low', { G, cam: { x: 0, z: 10, h: 40 } });
  await expect(page.locator('#mb')).toContainText('Rebut kelima sektor');
  await page.evaluate(() => {
    const w = window as unknown as { said: string[] };
    const P = CanvasRenderingContext2D.prototype;
    const f = P.fillText;
    w.said = [];
    P.fillText = function fillText(t, ...a) {
      w.said.push(t);
      f.call(this, t, ...a);
    };
  });
  await page.click('#b1');
  await run(page, 1);
  await openShop(page);
  const machineGun = page.locator('#buy [data-k=mg]');
  await expect(machineGun).toContainText(/Kurang \d+/);
  await expect(machineGun).toBeDisabled();
  await machineGun.dispatchEvent('click');
  await expect(page.locator('#msg')).toContainText(
    /Kurang \d+ pasokan untuk Senapan mesin\. Tunggu \d+ detik, atau rebut sektor\./,
  );
  await said();
  await page.mouse.click(200, 120, { button: 'right' });
  await run(page, 1);
  expect(await said()).toContain('Pilih regu dulu');
  await page.click(`#cards [data-u="${u.id}"]`);
  await expect(page.locator('#gr')).toBeEnabled();
  await page.click('#re');
  await expect(page.locator('#gr')).toBeDisabled();
  await page.keyboard.press('g');
  await said();
  await page.mouse.click(200, 120, { button: 'right' });
  await run(page, 1);
  expect(await said()).toContain('Sedang mundur');
  await expect(page.locator('#msg')).toContainText('Tunggu sampai pulih di markas');
  expect((await snap(page)).G.units.find((v) => v.id === u.id)!.want).toBeNull();
});
test('markers are targets', async ({ page }) => {
  const G = Sim.newGame(5, 'easy', 1);
  G.units = [];
  Sim.spawn(G, 0, 'inf');
  await open(page, 'low', { G, cam: { x: 0, z: 14, h: 40 } });
  await page.evaluate(() => {
    const w = window as unknown as { at: Record<string, number[]> };
    const P = CanvasRenderingContext2D.prototype;
    const f = P.fillText;
    w.at = {};
    P.fillText = function fillText(t, ...a) {
      w.at[t] = a as number[];
      f.call(this, t, ...a);
    };
  });
  await page.click('#b1');
  await run(page, 3);
  await page.keyboard.press('1');
  const bluff = Sim.field(G.map).strongpoints.filter(({ sector }) => Sim.isOpen(G, sector));
  expect(bluff).toHaveLength(3);
  for (const [i, p] of bluff.entries()) {
    const [x, y] = await page.evaluate(
      (n) => (window as unknown as { at: Record<string, number[]> }).at[n],
      'ZXC'[i],
    );
    await page.mouse.click(x - FROM_KEY_CAP_TO_MARKER, y + FROM_KEY_CAP_TO_MARKER, {
      button: 'right',
    });
    const e = mine(await snap(page))[0].path.at(-1)!;
    expect(Math.hypot(e[0] - p.x, e[1] - p.z)).toBeLessThan(C.capR);
  }
});
test('a point behind the camera stays off the screen, and the guide arrow points down to it', async ({
  page,
}) => {
  const G = Sim.newGame(5, 'easy', 1);
  const guideStepToFirstPoint = 1;
  await open(page, 'low', { G, cam: { x: 0, z: -84, h: 20 }, step: guideStepToFirstPoint });
  await page.evaluate(() => {
    const w = window as unknown as { keyCaps: string[]; turns: number[] };
    const P = CanvasRenderingContext2D.prototype;
    const { fillText, rotate } = P;
    Object.assign(w, { keyCaps: [], turns: [] });
    P.fillText = function recordText(t, x, y, ...rest) {
      if (y >= 0 && y <= this.canvas.clientHeight) w.keyCaps.push(t);
      fillText.call(this, t, x, y, ...rest);
    };
    P.rotate = function recordTurn(angle) {
      w.turns.push(angle);
      rotate.call(this, angle);
    };
  });
  await page.click('#b1');
  await run(page, 2);
  const { keyCaps, turns } = await page.evaluate(() => {
    const w = window as unknown as { keyCaps: string[]; turns: number[] };
    return { keyCaps: w.keyCaps, turns: w.turns };
  });
  expect(keyCaps.filter((t) => 'ZXC'.includes(t))).toEqual([]);
  expect(turns.length).toBeGreaterThan(0);
  for (const turn of turns) expect(Math.sin(turn)).toBeGreaterThan(0.5);
});
test('refusals and tips', async ({ page }) => {
  // A machine gun has no grenades, a tank cannot capture, and a pinned squad does not move
  const G = Sim.newGame(5, 'easy', 1);
  G.units = [];
  for (const [k, x] of [
    ['mg', -9],
    ['tank', 9],
    ['inf', 0],
  ] as const)
    Sim.spawn(G, 0, k, x);
  Object.assign(G.units[2], { sup: 110, sh: 999 });
  const said = () =>
    page.evaluate(() => {
      const w = window as unknown as { said: string[] };
      const s = w.said;
      w.said = [];
      return s;
    });
  await open(page, 'low', {
    G,
    cam: { x: 0, z: 10, h: 40 },
    tips: ['mg', 'back', 'tank', 'gren', 'go', 'buyt', 'hold', 'ending'],
  });
  await page.evaluate(() => {
    const w = window as unknown as { said: string[] };
    const P = CanvasRenderingContext2D.prototype;
    const f = P.fillText;
    w.said = [];
    P.fillText = function fillText(t, ...a) {
      w.said.push(t);
      f.call(this, t, ...a);
    };
  });
  await page.click('#b1');
  await run(page, 2);
  await expect(page.locator('#guide')).toContainText('tertahan');
  await page.click('#shut');
  await run(page, 1);
  await expect(page.locator('#guide')).toBeHidden();
  await page.keyboard.press('1');
  await page.keyboard.press('g');
  await run(page, 1);
  expect(await said()).toContain('Hanya infanteri yang membawa granat');
  await page.keyboard.press('2');
  await page.keyboard.press('z');
  await run(page, 1);
  expect(await said()).toContain('Tank tidak bisa merebut titik');
  await expect(page.locator('#msg')).toContainText('Kirim infanteri atau senapan mesin');
  await page.keyboard.press('3');
  await page.keyboard.press('z');
  await run(page, 1);
  expect(await said()).toContain('Tertahan. Tekan Mundur');
  // Batal and Esc first drop the aim, then the selection
  await page.click('#go');
  await page.click('#no');
  await expect(page.locator('#go')).toHaveAttribute('aria-pressed', 'false');
  expect(await on(page)).toBe(1);
  await page.click('#no');
  expect(await on(page)).toBe(0);
});
test('result ignores early taps', async ({ page }) => {
  const G = structuredClone(G0);
  G.sectors.forEach((sector) => {
    sector.own = 0;
  });
  await open(page, 'low', { G, cam: { x: 0, z: 10, h: 40 } });
  await page.click('#b1');
  await run(page, 4);
  const tap = async () => {
    const b = (await page.locator('#b1').boundingBox())!;
    await page.mouse.click(b.x + 20, b.y + 20);
  };
  await tap();
  await expect(page.locator('#mt')).toHaveText('Menang');
  await run(page, 24);
  await tap();
  await expect(page.locator('#mt')).toBeHidden();
});
test('messages and queue', async ({ page }) => {
  const G = structuredClone(G0);
  Object.assign(G.sd[0], { sup: 400, q: [] });
  const [firstOfBluff] = Sim.field(G.map).strongpoints.flatMap(({ sector }, i) =>
    sector === 2 ? [i] : [],
  );
  G.pt[firstOfBluff] = { own: -1, by: 0, p: 0.999 };
  G.units
    .filter((u) => !u.s)
    .forEach((u) => Object.assign(u, { x: -18, z: 2, px: -18, pz: 2, path: [], st: 'idle' }));
  await open(page, 'low', { G, cam: { x: 0, z: 10, h: 40 } });
  await page.click('#b1');
  await run(page, 4);
  await expect(page.locator('#msg')).toContainText('Kamu merebut titik di Tebing');
  // A squad being built takes a free place, and a click on it pays it back
  const sup = async () => (await snap(page)).G.sd[0].sup;
  const wait = page.locator('#cards [data-q]');
  await expect(page.locator('#msg [data-bad]')).toHaveCount(0);
  await openShop(page);
  await page.click('#buy [data-k=inf]');
  const s0 = await sup();
  await wait.click();
  await expect(wait).toHaveCount(0);
  expect(await sup()).toBeCloseTo(s0 + 100);
  expect((await snap(page)).G.sd[0].q).toEqual([]);
  await page.click('#buy [data-k=mg]');
  await expect(wait).toContainText('7 detik');
  const fast = (n: number) => page.evaluate((frames) => window.rig.run(frames, 100), n);
  await fast(20);
  expect(
    parseFloat(await wait.locator('i').evaluate((e: HTMLElement) => e.style.height)),
  ).toBeGreaterThan(20);
  await fast(17);
  await expect(page.locator('#msg')).not.toContainText('Kamu merebut titik di Tebing');
});
test('shop and orders share a row that leaves the battlefield its size', async ({ page }) => {
  await start(page);
  const canvas = () => page.locator('#ov').evaluate((e) => [e.clientWidth, e.clientHeight]);
  const size = await canvas();
  await expect(page.locator('#buy')).toHaveCount(0);
  const q = await page.locator('#cards [data-q]').count();
  await page.click('#cards [data-u]');
  await expect(page.locator('#go')).toBeVisible();
  await openShop(page);
  await expect(page.locator('#go')).toHaveCount(0);
  await page.click('#buy [data-k=inf]');
  await expect(page.locator('#cards [data-q]')).toHaveCount(q + 1);
  expect(await on(page)).toBe(1);
  await page.click('#less');
  await expect(page.locator('#go')).toBeVisible();
  await openShop(page);
  await page.click('#cards [data-u] >> nth=1');
  await expect(page.locator('#go')).toBeVisible();
  expect(await canvas()).toEqual(size);
  await page.click('#no');
  await expect(page.locator('#go')).toHaveCount(0);
  await expect(page.locator('#al')).toBeVisible();
  const card = page.locator('#cards [data-u]');
  await card.nth(0).click();
  await card.nth(1).click({ modifiers: ['Shift'] });
  expect(await on(page)).toBe(2);
  await card.nth(0).click({ modifiers: ['Shift'] });
  expect(await on(page)).toBe(1);
});
test('buying by keyboard', async ({ page }) => {
  await start(page);
  const queue = async () => (await snap(page)).G.sd[0].q.map(({ k }) => k);
  const before = await queue();
  await page.keyboard.press('b');
  await expect(page.locator('#buy [data-k=inf]')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  expect(await queue()).toEqual([...before, 'mg']);
  await page.keyboard.press('Escape');
  await expect(page.locator('#buy')).toHaveCount(0);
  await expect(page.locator('#mt')).toBeHidden();
});
test('front line, clock and danger', async ({ page }) => {
  const G = Sim.newGame(5, 'easy', 0);
  G.units = [];
  G.t = 100;
  Sim.spawn(G, 0, 'inf');
  Sim.spawn(G, 1, 'inf');
  const [a, b] = G.units;
  Object.assign(a, { x: -26, px: -26, z: 6, pz: 6 });
  Object.assign(b, { x: -26, px: -26, z: -4, pz: -4 });
  G.left = 119;
  G.sectors[2].own = 1;
  await open(page, 'low', { G, cam: { x: 20, z: 6, h: 30 }, tips: [] });
  await page.click('#b1');
  await run(page, 20);
  await expect(page.locator('#clock b')).toHaveText('1:59');
  const sector = (i: number) => page.locator(`[data-sector="${i}"]`);
  await expect(page.locator('#sectors button')).toHaveCount(5);
  await expect(page.locator('#sectors button').first()).toHaveAttribute('data-sector', '4');
  await expect(sector(0)).toHaveAttribute('aria-label', 'Pantai, milikmu');
  await expect(sector(1)).toHaveAttribute(
    'aria-label',
    'Tembok laut, milikmu, garis depan, 2 dari 2 titik milikmu',
  );
  await expect(sector(2)).toHaveAttribute('aria-label', /^Tebing, milik musuh, garis depan/);
  await expect(page.locator('#msg [data-bad]')).toContainText('Kamu kalah sektor');
  await expect(page.locator('#alert')).toContainText('Regu 1 diserang');
  await page.click('#alert');
  await run(page, 4);
  expect((await snap(page)).cam.x).toBeLessThan(-20);
  await expect(page.locator('#alert')).toHaveCount(0);
});
const SLOPE: Record<Team, { cameraZ: number; squadZ: number }> = {
  america: { cameraZ: 17, squadZ: 23 },
  germany: { cameraZ: -1, squadZ: 6 },
};
const PLACES_ON_SLOPE = [
  [0.42, 0.3],
  [0.6, 0.42],
  [0.6, 0.24],
];
const SECONDS_TO_WALK = 12;
async function sendAlongSlope(
  page: Page,
  team: Team,
  give: { order(x: number, y: number): Promise<void>; pick(x: number, y: number): Promise<void> },
) {
  const { cameraZ, squadZ: z } = SLOPE[team];
  const G = Sim.newGame(5, 'easy', 1);
  G.units = [];
  Sim.spawn(G, 0, 'tank');
  Object.assign(G.units[0], { x: 0, z, px: 0, pz: z });
  await open(page, 'low', { G, cam: { x: 0, z: cameraZ, h: 24 }, team });
  await page.locator('#b1').click();
  await run(page, 2);
  const { width, height } = (await page.locator('#ov').boundingBox())!;
  await page.locator('#cards [data-u]').click();
  for (const [across, down] of PLACES_ON_SLOPE) {
    await give.order(width * across, height * down);
    await runUndrawn(page, SECONDS_TO_WALK, FRAME);
    await run(page, 2);
    expect((await snap(page)).G.units[0].st).toBe('idle');
    await page.locator('#no').click();
    expect(await on(page)).toBe(0);
    await give.pick(width * across, height * down);
    expect(await on(page), `tank under ${across}, ${down}`).toBe(1);
  }
}
for (const team of ['america', 'germany'] as const)
  test(`a tank sent along the bluff slope arrives under the mouse, as ${team}`, ({ page }) =>
    sendAlongSlope(page, team, {
      order: (x, y) => page.mouse.click(x, y, { button: 'right' }),
      pick: (x, y) => page.mouse.click(x, y),
    }));
test('a locked strongpoint says why, and a fallen sector is announced', async ({ page }) => {
  const G = Sim.newGame(5, 'easy', 1);
  const { strongpoints } = Sim.field(G.map);
  const indexes = (sector: number) =>
    strongpoints.flatMap((place, i) => (place.sector === sector ? [i] : []));
  const [village] = indexes(3);
  const [left, middle, right] = indexes(2);
  G.units = [];
  Sim.spawn(G, 0, 'inf');
  const { x, z } = strongpoints[right];
  Object.assign(G.units[0], { x, z, px: x, pz: z });
  for (const i of [left, middle]) G.pt[i].own = 0;
  G.pt[right] = { own: -1, by: 0, p: 0.9 };
  await open(page, 'low', { G, cam: { x: 0, z: strongpoints[village].z, h: 40 } });
  await page.click('#b1');
  await run(page, 2);
  await page.keyboard.press('1');
  const openField = await centreOfOpenField(page);
  await dragMapTo(page, strongpoints[village].x, strongpoints[village].z);
  await run(page, 2);
  await page.mouse.click(openField.x, openField.y, { button: 'right' });
  await expect(page.locator('#msg')).toContainText('Desa Vierville belum bisa direbut');
  await expect(page.locator('#msg')).toContainText('Rebut dulu Tebing');
  await page.keyboard.press('f');
  await page.evaluate(() => window.rig.run(20, 100));
  await expect(page.locator('#msg')).toContainText('Kamu merebut Tebing');
  await expect(page.locator('[data-sector="3"]')).toContainText('Buka');
  await expect(page.locator('#goal')).toContainText('Siapkan regumu. Desa Vierville terbuka');
});
test('window resize', async ({ page }) => {
  await start(page);
  const box = (id: string) =>
    page
      .locator(id)
      .evaluate((e: HTMLCanvasElement) => [e.clientWidth, e.clientHeight, e.width / e.clientWidth]);
  for (const [width, height] of [
    [900, 640],
    [420, 560],
  ]) {
    await page.setViewportSize({ width, height });
    await run(page, 3);
    const [w, h] = await box('#gl');
    expect([w, h]).toEqual((await box('#ov')).slice(0, 2));
    expect(w).toBe(width);
    expect((await box('#gl'))[2]).toBeCloseTo(1, 1);
    // A tap still lands where the player points
    await page.keyboard.press('q');
    await page.click('#cards [data-u]');
    const middle = await centreOfOpenField(page);
    await page.mouse.click(middle.x, middle.y, { button: 'right' });
    const d = await snap(page);
    const u = d.G.units.find((o) => !o.s)!;
    expect(Math.hypot(u.path.at(-1)![0] - d.cam.x, u.path.at(-1)![1] - d.cam.z)).toBeLessThan(6);
  }
});
test('zoom', async ({ page }) => {
  await start(page);
  const middle = await centreOfOpenField(page);
  for (const [dy, h] of [
    [-100, 16],
    [100, 78],
  ]) {
    await page.mouse.move(200, 120);
    for (let i = 0; i < 20; i++) await page.mouse.wheel(0, dy);
    await run(page, 1);
    expect((await snap(page)).cam.h).toBe(h);
    // At both ends of the zoom, a click in the middle still lands on the camera centre
    await page.keyboard.press('q');
    await page.click('#cards [data-u]');
    await page.mouse.click(middle.x, middle.y, { button: 'right' });
    const d = await snap(page);
    const u = mine(d)[0];
    expect(Math.hypot(u.path.at(-1)![0] - d.cam.x, u.path.at(-1)![1] - d.cam.z)).toBeLessThan(6);
  }
});
test('paused HUD', async ({ page }) => {
  await start(page);
  await page.click('#pause');
  await expect(page.getByRole('dialog', { name: 'Jeda' })).toBeFocused();
  await page.locator('#res').evaluate((e: HTMLElement) => e.focus());
  expect(await page.evaluate(() => document.activeElement!.closest('#hud'))).toBeNull();
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement!.closest('#menu'))).toBe(true);
});
test('lost graphics', async ({ page }) => {
  await start(page);
  await page.evaluate(() =>
    (document.getElementById('gl') as HTMLCanvasElement)
      .getContext('webgl2')!
      .getExtension('WEBGL_lose_context')!
      .loseContext(),
  );
  await expect(page.locator('#mt')).toHaveText('Grafis terhenti');
  await expect(page.locator('#b1')).toHaveText('Muat ulang');
  await expect(page.locator('#dock')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('wow.gfx'))).toBe('"low"');
});

const GREEN_OF_SAND = 115;
const sand = (page: Page) =>
  page.locator('#mini').evaluate(
    (e: HTMLCanvasElement, brightest) =>
      [0.02, 0.96].map((down) => {
        const row = e
          .getContext('2d')!
          .getImageData(0, Math.round(e.height * down), e.width, 2)
          .data.filter((_, i) => i % 4 === 1)
          .sort();
        return row[row.length >> 1] > brightest;
      }),
    GREEN_OF_SAND,
  );
test('setup picks the team and remembers it', async ({ page }) => {
  const err = await open(page, 'low');
  const card = (name: RegExp) => page.locator('#menu').getByRole('button', { name });
  for (let i = 0; i < 3; i++) await page.click('#b1');
  await expect(card(/^Amerika/)).toHaveAttribute('aria-pressed', 'true');
  await card(/^Jerman/).click();
  await expect(card(/^Jerman/)).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => localStorage.getItem('wow.team'))).toBe('"germany"');
  await run(page, 2);
  await page.click('#b1');
  await run(page, 2);
  expect((await snap(page)).team).toBe('germany');
  expect(await sand(page)).toEqual([true, false]);
  expect(err).toEqual([]);
});
test('keyboard alone reaches a match', async ({ page }) => {
  const err = await open(page, 'low');
  const key = (k: string) => page.keyboard.press(k);
  const focused = page.locator(':focus');
  await key('Enter');
  await expect(focused).toHaveText('Lawan komputer');
  await key('ArrowDown');
  await expect(focused).toHaveText('Cara main');
  await key('Enter');
  await expect(page.locator('#mt')).toHaveText('Cara main');
  await key('Escape');
  await key('ArrowUp');
  await expect(focused).toHaveText('Kredit');
  await key('ArrowDown');
  await key('Enter');
  await expect(page.locator('#mt')).toHaveText('Pilih operasi');
  await expect(focused).toHaveText('Lanjut');
  await key('Enter');
  await expect(page.locator('#mt')).toHaveText('Persiapan');
  await expect(focused).toHaveText('Mulai bertempur');
  await key('Escape');
  await expect(page.locator('#mt')).toHaveText('Pilih operasi');
  await key('Escape');
  await expect(focused).toHaveText('Lawan komputer');
  await key('Enter');
  await key('ArrowUp');
  await key('ArrowUp');
  await expect(focused).toContainText('Wilayah');
  await key('Space');
  await key('ArrowDown');
  await key('ArrowDown');
  await key('Enter');
  await expect(focused).toHaveText('Mulai bertempur');
  await key('ArrowDown');
  await key('ArrowDown');
  await expect(focused).toContainText('Jerman');
  await key('Space');
  await key('ArrowDown');
  await key('ArrowDown');
  await key('ArrowDown');
  await expect(focused).toHaveText('Sulit');
  await key('Space');
  await key('ArrowDown');
  await expect(focused).toHaveText('Pakai panduan');
  await key('Space');
  await key('ArrowDown');
  await key('ArrowDown');
  await expect(focused).toHaveText('Mulai bertempur');
  await key('Enter');
  await run(page, 2);
  await expect(page.locator('#dock')).toBeVisible();
  const match = await snap(page);
  expect([match.team, match.G.diff, match.G.hold]).toEqual(['germany', 'hard', 0]);
  expect(err).toEqual([]);
});
const screenTitle = (page: Page) => page.locator('#mt');
const menuButton = (page: Page, name: string | RegExp) =>
  page.locator('#menu').getByRole('button', { name });
test('only the finished mode and map are listed, with the goal of the mode', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wow.battleMode', '"offensive"'));
  const err = await open(page, 'low');
  await page.click('#b1');
  await page.click('#b1');
  await expect(screenTitle(page)).toHaveText('Pilih operasi');
  const modes = page.getByRole('group', { name: 'Mode' }).getByRole('button');
  await expect(modes).toHaveCount(1);
  await expect(modes).toHaveAttribute('aria-pressed', 'true');
  await expect(modes).toContainText('Wilayah');
  await expect(modes).toContainText('Rebut semua sektor');
  await expect(page.locator('#battlefield')).toContainText('Pantai Omaha');
  await expect(page.locator('#menu').getByRole('img', { name: /^Peta medan/ })).toBeVisible();
  await modes.click();
  expect(await page.evaluate(() => localStorage.getItem('wow.battleMode'))).toBe('"territory"');
  expect(err).toEqual([]);
});
test('Kembali returns one step, and choices survive it and the next visit', async ({ page }) => {
  const err = await open(page, 'low');
  const guide = page.getByRole('switch', { name: 'Pakai panduan' });
  const expectChoices = async () => {
    await expect(menuButton(page, /^Jerman/)).toHaveAttribute('aria-pressed', 'true');
    await expect(menuButton(page, 'Sulit')).toHaveAttribute('aria-pressed', 'true');
    await expect(guide).toHaveAttribute('aria-checked', 'false');
  };
  for (let i = 0; i < 3; i++) await page.click('#b1');
  await menuButton(page, /^Jerman/).click();
  await menuButton(page, 'Sulit').click();
  await guide.click();
  await menuButton(page, 'Kembali').click();
  await expect(screenTitle(page)).toHaveText('Pilih operasi');
  await expect(menuButton(page, /^Wilayah/)).toHaveAttribute('aria-pressed', 'true');
  await menuButton(page, 'Kembali').click();
  await expect(menuButton(page, 'Lawan komputer')).toBeVisible();
  await page.click('#b1');
  await page.click('#b1');
  await expectChoices();
  await page.addInitScript(() => localStorage.setItem('wow.diff', '"hard"'));
  await page.reload();
  for (let i = 0; i < 3; i++) await page.click('#b1');
  await expectChoices();
  expect(err).toEqual([]);
});
const PHONE_SCREENS = [
  [320, 568],
  [360, 560],
  [375, 553],
  [390, 664],
  [430, 740],
  [568, 320],
  [640, 320],
  [667, 331],
  [740, 320],
  [844, 340],
  [932, 380],
];
test('choosing an operation and Persiapan fit every phone without scrolling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('wow.team', '"germany"'));
  const err = await open(page, 'low');
  for (let i = 0; i < 4; i++) await page.click('#b1');
  await run(page, 10);
  await page.click('#pause');
  await run(page, 2);
  await page.reload();
  await page.click('#b1');
  await menuButton(page, 'Lawan komputer').click();
  const expectFit = async () => {
    for (const [width, height] of PHONE_SCREENS) {
      await page.setViewportSize({ width, height });
      const { hidden, small, clashes } = await page.locator('#menu').evaluate((menu) => {
        const boxes = [...menu.querySelectorAll('button')].map((b) => b.getBoundingClientRect());
        const clash = (a: DOMRect, b: DOMRect) =>
          a.left < b.right - 1 &&
          b.left < a.right - 1 &&
          a.top < b.bottom - 1 &&
          b.top < a.bottom - 1;
        return {
          hidden: [
            menu.scrollHeight - menu.clientHeight,
            menu.scrollWidth - menu.clientWidth,
            ...[...menu.querySelectorAll('section *')].map((e) => e.scrollWidth - e.clientWidth),
          ].filter((pixels) => pixels > 1 && pixels),
          small: boxes.filter((b) => Math.min(b.width, b.height) < 43).length,
          clashes: boxes.filter((a, i) => boxes.slice(i + 1).some((b) => clash(a, b))).length,
        };
      });
      expect.soft({ hidden, small, clashes }, `${width} x ${height}`).toEqual({
        hidden: [],
        small: 0,
        clashes: 0,
      });
    }
  };
  await expectFit();
  await menuButton(page, 'Lanjut').click();
  await expect(page.locator('#replaces')).toBeVisible();
  for (const level of ['Mudah', 'Normal', 'Sulit']) {
    await menuButton(page, level).click();
    await expectFit();
  }
  expect(err).toEqual([]);
});
test('a restored match keeps its team', async ({ page }) => {
  const err = await open(page, 'low', { G: G0, cam: { x: 0, z: 10, h: 40 }, team: 'germany' });
  await page.evaluate(() => localStorage.setItem('wow.team', '"america"'));
  await page.click('#b1');
  await run(page, 2);
  expect((await snap(page)).team).toBe('germany');
  expect(await sand(page)).toEqual([true, false]);
  expect(err).toEqual([]);
});
test('America is the default team', async ({ page }) => {
  await start(page);
  expect((await snap(page)).team).toBe('america');
  expect(await sand(page)).toEqual([false, true]);
});

const SCREENS_WITH_EIGHT_SQUADS = [
  [390, 700],
  [360, 640],
  [568, 320],
  [640, 360],
  [667, 375],
  [750, 340],
  [844, 390],
  [1024, 768],
  [1200, 700],
  [1280, 720],
];
const SMALLEST_TOUCH_TARGET = 43;
const MAIN_SIZES = [
  { name: 'phone upright', width: 390, height: 700, battleShare: 0.65 },
  { name: 'phone sideways', width: 844, height: 390, battleShare: 0.65 },
  { name: 'laptop', width: 1280, height: 720, battleShare: 0.7 },
];
const shareOfScreenWithoutHud = (page: Page) =>
  page.evaluate(() => {
    const parts = '#goal, #system > *, #rail, #dock, #orders > *, #buy > *, #al';
    const boxes = [...document.querySelectorAll(parts)].map((e) => e.getBoundingClientRect());
    const { innerWidth: width, innerHeight: height } = window;
    let free = 0;
    let all = 0;
    for (let x = 1; x < width; x += 3)
      for (let y = 1; y < height; y += 3) {
        all++;
        if (!boxes.some((b) => x >= b.left && x < b.right && y >= b.top && y < b.bottom)) free++;
      }
    return free / all;
  });
const overlaps = (page: Page, ids: string[]) =>
  page.evaluate((names) => {
    const boxes = names.flatMap((id) => {
      const box = document.getElementById(id)?.getBoundingClientRect();
      return box?.width ? [{ id, box }] : [];
    });
    return boxes.flatMap((a, i) =>
      boxes
        .slice(i + 1)
        .filter(
          (b) =>
            a.box.left < b.box.right &&
            b.box.left < a.box.right &&
            a.box.top < b.box.bottom &&
            b.box.top < a.box.bottom,
        )
        .map((b) => `${a.id} on ${b.id}`),
    );
  }, ids);
test('eight cards fit a finger on every screen, and no part of the HUD covers another', async ({
  page,
}) => {
  const G = facingArmies(8);
  G.units[0].sup = 110;
  await open(page, 'low', { G, cam: { x: 0, z: 10, h: 40 } });
  await page.click('#b1');
  await page.keyboard.press('2');
  for (const [width, height] of SCREENS_WITH_EIGHT_SQUADS) {
    await page.setViewportSize({ width, height });
    await run(page, 1);
    const cards = await page.locator('#cards [data-u]').evaluateAll((all) =>
      all.map((card) => {
        const { width: w, height: h, right } = card.getBoundingClientRect();
        const status = card.querySelector('span')!;
        const words = document.createRange();
        words.selectNodeContents(status);
        const cut = words.getBoundingClientRect().width > status.clientWidth;
        return { w, h, right, cut };
      }),
    );
    const screen = `${width} x ${height}`;
    expect(cards, screen).toHaveLength(8);
    for (const { w, h, right, cut } of cards) {
      expect(Math.min(w, h), screen).toBeGreaterThanOrEqual(SMALLEST_TOUCH_TARGET);
      expect(right, screen).toBeLessThanOrEqual(width);
      expect(cut, screen).toBe(false);
    }
    const targets = await page
      .locator('#sectors button, #orders button, #system button, #res')
      .evaluateAll((all) =>
        all.map((e) => {
          const { width: w, height: h } = e.getBoundingClientRect();
          return Math.min(w, h);
        }),
      );
    expect(Math.min(...targets), screen).toBeGreaterThanOrEqual(SMALLEST_TOUCH_TARGET);
    expect(await overlaps(page, ['goal', 'system', 'rail', 'orders', 'dock']), screen).toEqual([]);
  }
});
for (const { name, width, height, battleShare } of MAIN_SIZES)
  test(`the match HUD works on a ${name}, also with reduced motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    const G = Sim.newGame(5, 'easy', 1);
    G.units = [];
    Sim.spawn(G, 0, 'inf');
    Sim.spawn(G, 0, 'inf');
    G.sd[0].sup = 400;
    const { strongpoints, sectors } = Sim.field(G.map);
    const bluff = strongpoints.flatMap((place, i) => (place.sector === 2 ? [i] : []));
    G.pt[bluff[0]] = { own: 0, by: 1, p: 0.6 };
    G.pt[bluff[1]] = { own: -1, by: 0, p: 0.4 };
    await open(page, 'low', { G, cam: { x: 0, z: 60, h: 40 } });
    await page.locator('#b1').click();
    await run(page, 1);
    expect(await shareOfScreenWithoutHud(page)).toBeGreaterThan(battleShare);

    const points = page.locator('[data-sector="2"] [data-owner]');
    expect(await points.evaluateAll((all) => all.map((e) => e.getAttribute('data-owner')))).toEqual(
      ['milikmu', 'belum dikuasai', 'belum dikuasai'],
    );
    const outlines = await points
      .locator('path')
      .evaluateAll((all) => all.map((e) => e.getAttribute('d')));
    expect(outlines[0]).not.toBe(outlines[1]);
    expect(outlines[2]).toBe(outlines[1]);
    await expect(points.nth(0).locator('[data-capturing=enemy] i')).toBeVisible();
    await expect(points.nth(1).locator('[data-capturing=mine] i')).toBeVisible();
    await expect(page.locator('#goal')).toHaveText('Pertahankan titik di Tebing.');

    const camera = async () => (await snap(page)).cam;
    for (const [i, { south, north }] of sectors.entries()) {
      const band = page.locator(`[data-sector="${i}"]`);
      if (i % 2) await band.press('Enter');
      else await band.click();
      await run(page, 1);
      const reachable = Math.max(-84, Math.min(84, (south + north) / 2));
      expect((await camera()).z, `sector ${i}`).toBeCloseTo(reachable, 0);
    }
    await dragMapTo(page, 0, 40);
    expect((await camera()).z).toBeCloseTo(40, -1);

    await page.locator('#al').click();
    expect(await on(page)).toBe(2);
    await openShop(page);
    await page.locator('#buy [data-k=inf]').click();
    await expect(page.locator('#cards [data-q]')).toHaveCount(1);

    const supply = page.locator('#supply');
    await expect(supply).toBeHidden();
    await supply.evaluate((e) => e.removeAttribute('hidden'));
    expect(await overlaps(page, ['supply', 'goal', 'system', 'rail', 'orders', 'dock'])).toEqual(
      [],
    );
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
test('a squad behind the map keeps its plate beside the map', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const G = Sim.newGame(5, 'easy', 1);
  G.units = [];
  Sim.spawn(G, 0, 'inf');
  Object.assign(G.units[0], { x: 14, z: 2, px: 14, pz: 2 });
  await open(page, 'low', { G, cam: { x: 0, z: 10, h: 40 } });
  await page.click('#b1');
  await run(page, 2);
  const besideMap = (await page.locator('#rail').boundingBox())!.x - 20;
  const plates = await page.evaluate(async () => {
    const w = window as unknown as { places: [string, number, number][] };
    const P = CanvasRenderingContext2D.prototype;
    const f = P.fillText;
    w.places = [];
    P.fillText = function recordPlace(t, x, y, ...rest) {
      w.places.push([t, x, y]);
      f.call(this, t, x, y, ...rest);
    };
    await window.rig.run(1, 47);
    return w.places.filter(([text]) => text === '1');
  });
  expect(plates.length).toBeGreaterThan(0);
  const [, x, y] = plates[0];
  expect(x).toBeLessThan(besideMap);
  await page.mouse.click(x + 8, y);
  expect(await on(page)).toBe(1);
});

test.describe('phone held sideways', () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  test('reach', async ({ page }) => {
    await open(page, 'low');
    await page.tap('#b1');
    for (const id of ['#b1', '#b4']) await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
    await page.tap('#b1');
    for (const id of ['#b1', '#b2']) await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
    await page.tap('#b1');
    for (const id of ['#b1', '#b2']) await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
    await page.tap('#b1');
    await run(page, 2);
    await page.tap('#al');
    await page.tap('#snd');
    await expect(page.locator('#snd')).toHaveAttribute('aria-pressed', 'true');
    expect(
      await page.locator('#dock').evaluate((e: HTMLElement) => e.offsetHeight),
    ).toBeLessThanOrEqual(78);
    await page.tap('#pause');
    await expect(page.locator('#mt')).toHaveText('Jeda');
    await expect(page.locator('#b2')).toBeInViewport({ ratio: 1 });
  });
});
test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
  test('touch', async ({ page }) => {
    await start(page);
    await page.tap('#al');
    expect(await on(page)).toBe(mine(await snap(page)).length);
    await page.tap('#cards [data-u]');
    const id = +(await page.locator('#cards [aria-pressed=true]').getAttribute('data-u'))!;
    const me = async () => (await snap(page)).G.units.find((u) => u.id === id)!;
    const before = (await me()).path.at(-1);
    await page.touchscreen.tap(120, 260);
    expect((await me()).path.at(-1)).not.toEqual(before);
    await expect(page.locator('#go kbd')).toHaveCount(0);
    await page.tap('#go');
    await page.touchscreen.tap(200, 200);
    expect((await me()).am).toBeTruthy();
    await page.tap('#st');
    expect((await me()).st).toBe('idle');
    expect((await me()).am).toBeUndefined();
    await page.tap('#re');
    expect((await me()).st).toBe('retreat');
    // Holding a card adds the squad, holding it again takes it out, and Batal clears the rest
    await page.tap('#no');
    expect(await on(page)).toBe(0);
    const card = page.locator('#cards [data-u]');
    const hold = async (i: number) => {
      for (const t of ['pointerdown', 'pointerup', 'click']) {
        await card.nth(i).dispatchEvent(t, { pointerType: 'touch', bubbles: true });
        if (t === 'pointerdown') await page.waitForTimeout(450);
      }
    };
    await card.nth(0).tap();
    await hold(1);
    expect(await on(page)).toBe(2);
    await hold(1);
    expect(await on(page)).toBe(1);
    await expect(page.locator('#cards kbd')).toHaveCount(0);
  });
  for (const team of ['america', 'germany'] as const)
    test(`a tank sent along the bluff slope arrives under the finger, as ${team}`, ({ page }) => {
      const tap = (x: number, y: number) => page.touchscreen.tap(x, y);
      return sendAlongSlope(page, team, { order: tap, pick: tap });
    });
  test('no browser zoom', async ({ page }) => {
    await start(page);
    const cdp = await page.context().newCDPSession(page);
    const zoom = () => page.evaluate(() => visualViewport!.scale);
    const touch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      touchPoints: { x: number; y: number }[],
    ) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    // Pinch and double tap on the field, the points, a gap in the dock, a card, and the pause menu
    const pinch = async (x: number, y: number) => {
      await touch('touchStart', [
        { x: x - 10, y },
        { x: x + 10, y },
      ]);
      for (let d = 20; d <= 100; d += 10)
        await touch('touchMove', [
          { x: x - d, y },
          { x: x + d, y },
        ]);
      await touch('touchEnd', []);
      for (let i = 0; i < 2; i++) await page.touchscreen.tap(x, y);
      expect(await zoom()).toBe(1);
    };
    const dock = (await page.locator('#dock').boundingBox())!;
    const card = (await page.locator('#cards [data-u]').first().boundingBox())!;
    for (const [x, y] of [
      [195, 300],
      [195, 24],
      [195, dock.y + 3],
      [card.x + 20, card.y + 20],
    ])
      await pinch(Math.max(110, x), y);
    await page.tap('#pause');
    await pinch(195, 60);
    await expect(page.locator('#mt')).toHaveText('Jeda');
  });
  // The menu is taller than this window, and must still scroll with a finger
  test('menu scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 420 });
    await open(page, 'low');
    for (let i = 0; i < 3; i++) await page.tap('#b1');
    const cdp = await page.context().newCDPSession(page);
    const top = () => page.locator('#menu').evaluate((e) => e.scrollTop);
    expect(await top()).toBe(0);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: y === undefined ? [] : [{ x: 195, y }],
      });
    await touch('touchStart', 330);
    for (let y = 320; y >= 130; y -= 10) await touch('touchMove', y);
    await touch('touchEnd');
    await expect.poll(top).toBeGreaterThan(50);
  });
});
