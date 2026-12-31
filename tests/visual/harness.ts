// Shared tools for the visual tests: fake clock, seeded random, and match state injected through window.claude.hot.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import type { APIRequestContext, Page } from '@playwright/test';
import { CFG, Sim, type Garrison, type Kind, type Match, type Side } from '../../src/sim.ts';

export type Tier = 'low' | 'mid' | 'high';
export interface Cam {
  x: number;
  z: number;
  h: number;
}
export type Team = 'america' | 'germany';
// team: the player's team. Without it the game takes the localStorage key wow.team, and without that America
export interface Scene {
  G: Match;
  cam: Cam;
  step?: number;
  tips?: string[];
  learned?: string[];
  team?: Team;
}
export interface Snap {
  G: Match;
  cam: Cam;
  team: Team;
}
interface Face {
  family: string;
  weight: string;
  data: string;
}
export type Graphics = Tier | 'auto';
interface Fake {
  gfx: Graphics;
  hot: object | null;
  faces: Face[];
}
interface Rig {
  gpu: { calls: number; tris: number };
  seed(n: number): void;
  run(n: number, ms: number): Promise<void>;
  runUndrawn(seconds: number, frameMs: number): Promise<void>;
  settle(): Promise<void>;
  snap?: () => Snap;
}
declare global {
  interface Window {
    rig: Rig;
    claude: { hot: { data: object | null; snapshot(f: () => Snap): void } };
  }
}

export const URL_GAME =
  process.env.GAME_URL ||
  pathToFileURL(fileURLToPath(new URL('../../index.html', import.meta.url))).href;
export const FRAME = 47; // ms per frame. Not a multiple of the sim step (50 ms), so rounding never shifts a step
// No GPU, so images are the same on every machine
export const LAUNCH = {
  channel: 'chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
};
const BOT = { think: 1.3, skill: 0.9 };

// State of a bot against AI match at second t
export function state(seed: number, t: number) {
  const G = Sim.newGame(seed, 'normal', 0);
  while (!G.over && G.t < t) {
    Sim.ai(G, 0, BOT);
    Sim.step(G);
    G.ev.length = 0;
  }
  if (G.over) throw new Error(`match ${seed} ended before second ${t}`);
  return G;
}
const ARMY: Kind[] = ['inf', 'mg', 'inf', 'tank', 'inf', 'mg', 'inf', 'tank'];
const SQUADS_PER_RANK = 4;
const METRES_BETWEEN_SQUADS = 10;
const METRES_BETWEEN_RANKS = 8;
const METRES_TO_FRONT_RANK = 8;
export function facingArmies(squadsPerSide: number) {
  const G = Sim.newGame(5, 'normal', true);
  G.units = [];
  for (const side of [0, 1])
    ARMY.slice(0, squadsPerSide).forEach((kind, i) => {
      const x = ((i % SQUADS_PER_RANK) - (SQUADS_PER_RANK - 1) / 2) * METRES_BETWEEN_SQUADS;
      const rank = Math.floor(i / SQUADS_PER_RANK);
      const z = (METRES_TO_FRONT_RANK + rank * METRES_BETWEEN_RANKS) * (side ? -1 : 1);
      Sim.spawn(G, side, kind);
      Object.assign(G.units.at(-1)!, { x, z, px: x, pz: z });
    });
  return G;
}
const nextToTheFront = (G: Match, side: Side) => {
  const owners = G.sectors.map(({ own }) => own);
  return side ? owners.indexOf(side) : owners.lastIndexOf(side);
};
export function putCrate(G: Match, sector: number) {
  const { own } = G.sectors[sector];
  const [x, z] = depotOf(G, sector, own);
  const waitsFor = own < 0 ? 0 : -1;
  G.crates.push({ id: G.ids++, waitsFor, sector, x, z, looted: 0, built: 0, con: false });
}
export function putDrop(G: Match, side: Side, sector: number, landsIn = CFG.drop.fallSeconds) {
  const { sup } = G.sd[side];
  G.sd[side].sup = CFG.drop.cost;
  if (!Sim.callDrop(G, side, sector)) throw new Error(`side ${side} cannot drop into ${sector}`);
  G.sd[side].sup = sup;
  G.ev.length = 0;
  G.drops.at(-1)!.landsIn = landsIn;
}
export function putGarrison(G: Match, sector: number, change: Partial<Garrison> = {}) {
  const { own: s } = G.sectors[sector];
  const [x, z] = depotOf(G, sector, s);
  G.garrisons.push({
    k: 'garrison',
    id: G.ids++,
    s,
    sector,
    x,
    z,
    hp: CFG.garrison.hp,
    razed: 0,
    isLocked: false,
    isDefended: false,
    ...change,
  });
}
export function depotOf(G: Match, sector: number, side: Side) {
  const { x, z } = Sim.field(G.map).sectors[sector].depots[side];
  return [x, z] as const;
}
export function takeBluff(G: Match, own: Side = 0) {
  G.sectors[2] = { own, opensAt: 0 };
  Sim.field(G.map).strongpoints.forEach(({ sector }, i) => {
    if (sector === 2) G.pt[i] = { own, by: -1, p: 0 };
  });
}
const LAST_SECTOR = 4;
export function siegeOfHeadquarters() {
  const G = Sim.newGame(5, 'normal', true);
  G.units = [];
  G.t = 300;
  const { strongpoints } = Sim.field(G.map);
  G.sectors.forEach((sector, i) => Object.assign(sector, { own: i === LAST_SECTOR ? 1 : 0 }));
  G.pt = strongpoints.map(({ sector }) => ({ own: sector === LAST_SECTOR ? 1 : 0, by: -1, p: 0 }));
  G.front.push({ t: 200, own: G.sectors.map(({ own }) => own) });
  return G;
}
export function putTruckOnTheRoad(G: Match, side: Side, x: number, z: number) {
  Sim.sendTruck(G, side, nextToTheFront(G, side));
  Object.assign(G.trucks[side], { x, z, px: x, pz: z, a: side ? 0 : Math.PI });
}
// What must happen in the browser once the player stays idle until second t
export function advance(from: Match, t: number) {
  const G = structuredClone(from);
  while (!G.over && G.t < t - 1e-6) {
    Sim.step(G);
    G.ev.length = 0;
  }
  return G;
}

// Font files are kept on disk, so tests are fast and network trouble does not break them
const CACHE = fileURLToPath(new URL('../../node_modules/.cache/visual-tests/', import.meta.url));
async function grab(ctx: APIRequestContext, url: string, headers?: Record<string, string>) {
  const f = CACHE + createHash('sha256').update(url).digest('hex').slice(0, 24);
  if (existsSync(f)) return readFileSync(f);
  let e: unknown;
  for (let i = 0; i < 4; i++) {
    try {
      const r = await ctx.get(url, { headers, timeout: 15000 });
      if (r.ok()) {
        const d = await r.body();
        mkdirSync(CACHE, { recursive: true });
        writeFileSync(`${f}.${process.pid}`, d);
        renameSync(`${f}.${process.pid}`, f);
        return d;
      }
      e = new Error(`HTTP ${r.status()} ${url}`);
    } catch (x) {
      e = x;
    }
    await new Promise((z) => {
      setTimeout(z, 500 * 2 ** i);
    });
  }
  throw e;
}
// Headless Chromium marks some CSS fonts as failed although they downloaded fully, so fonts are registered straight from their data
const FONTS =
  'https://fonts.googleapis.com/css2?family=Saira+Stencil+One&family=Saira+Semi+Condensed:wght@400;500;600;700&display=swap';
const UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
async function fonts(ctx: APIRequestContext): Promise<Face[]> {
  const css = (await grab(ctx, FONTS, { 'user-agent': UA })).toString();
  const latin = css.split('/* ').filter((x) => x.startsWith('latin */'));
  return Promise.all(
    latin.map(async (x) => ({
      family: x.match(/family: '([^']+)'/)![1],
      weight: x.match(/weight: (\d+)/)![1],
      data: (await grab(ctx, x.match(/https:[^)]+/)![0])).toString('base64'),
    })),
  );
}

function fake({ gfx, hot, faces }: Fake) {
  for (const f of faces)
    document.fonts.add(
      new FontFace(
        f.family,
        Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0)),
        { weight: f.weight },
      ),
    );
  localStorage.setItem('wow.gfx', JSON.stringify(gfx));
  localStorage.setItem('wow.mute', 'true');
  localStorage.setItem('wow.diff', '"normal"');
  let now = 1000;
  let seq = 0;
  let rs = 1;
  let frame = 0;
  const queue = new Map<number, FrameRequestCallback>();
  const timers = new Map<number, { at: number; f: () => void }>();
  const st = setTimeout;
  const ct = clearTimeout;
  const raf = requestAnimationFrame.bind(window);
  const seed = (n: number) => {
    rs = Math.imul(n + 1, 0x9e3779b1) | 0;
  };
  Math.random = () => {
    rs = (rs + 0x6d2b79f5) | 0;
    let t = rs;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  performance.now = () => now;
  window.requestAnimationFrame = (f) => {
    queue.set(++seq, f);
    return seq;
  };
  window.cancelAnimationFrame = (id) => queue.delete(id);
  const SHORTEST_GAME_TIMEOUT_MS = 1000;
  window.setTimeout = ((f: (...a: unknown[]) => void, ms = 0, ...a: unknown[]) => {
    if (ms < SHORTEST_GAME_TIMEOUT_MS) return st(f, ms, ...a);
    const id = -++seq;
    timers.set(id, { at: now + ms, f: () => f(...a) });
    return id;
  }) as typeof setTimeout;
  window.clearTimeout = (id) => {
    if (!timers.delete(id as number)) ct(id);
  };
  const gpu = { calls: 0, tris: 0 };
  const picture = { drawn: true };
  const P = WebGL2RenderingContext.prototype as unknown as Record<string, (...a: number[]) => void>;
  for (const [k, n, i] of [
    ['drawArrays', 2, -1],
    ['drawElements', 1, -1],
    ['drawArraysInstanced', 2, 3],
    ['drawElementsInstanced', 1, 4],
  ] as const) {
    const o = P[k];
    P[k] = function counted(...a: number[]) {
      gpu.calls++;
      if (!picture.drawn) return undefined;
      if (a[0] === 4) gpu.tris += (a[n] / 3) * (i < 0 ? 1 : a[i]);
      return o.apply(this, a);
    };
  }
  const gameFrame = (ms: number) => {
    now += ms;
    seed(++frame);
    for (const [id, t] of [...timers])
      if (t.at <= now) {
        timers.delete(id);
        t.f();
      }
    const q = [...queue.values()];
    queue.clear();
    for (const f of q) f(now);
  };
  const FRAMES_PER_BROWSER_FRAME = 100;
  const upload = P.bufferSubData;
  P.bufferSubData = function uploadWhenDrawn(...a: number[]) {
    if (picture.drawn) upload.apply(this, a);
  };
  window.rig = {
    gpu,
    seed,
    async settle() {
      for (let i = 0; i < 6; i++)
        await new Promise((r) => {
          raf(r);
        });
    },
    async run(n: number, ms: number) {
      for (let i = 0; i < n; i++) {
        gameFrame(ms);
        await new Promise((r) => {
          raf(() => raf(r));
        });
      }
    },
    async runUndrawn(seconds: number, frameMs: number) {
      picture.drawn = false;
      const frames = Math.round((seconds * 1000) / frameMs);
      for (let i = 1; i <= frames; i++) {
        gameFrame(frameMs);
        if (i % FRAMES_PER_BROWSER_FRAME === 0 || i === frames)
          await new Promise((r) => {
            raf(r);
          });
      }
      picture.drawn = true;
    },
  };
  window.claude = {
    hot: {
      data: hot,
      snapshot(f) {
        window.rig.snap = f;
      },
    },
  };
}

export const MAIN_MENU = null;
export async function open(page: Page, gfx: Graphics, hot: Scene | null = MAIN_MENU) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.addInitScript(fake, {
    faces: await fonts(page.request),
    gfx,
    hot: hot && {
      step: -1,
      tips: ['mg', 'back', 'tank', 'gren', 'go', 'buyt', 'hold', 'ending', 'pin'],
      diff: 'normal',
      ...hot,
    },
  });
  await page.route('https://fonts.googleapis.com/**', (r) =>
    r.fulfill({ contentType: 'text/css', body: '' }),
  );
  await page.goto(URL_GAME);
  const bad = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter((f) => f.status !== 'loaded')
      .map((f) => `${f.family} ${f.weight}`);
  });
  if (bad.length) throw new Error(`Fonts failed to load: ${bad}`);
  await page.evaluate(async (ms) => {
    await window.rig.settle();
    await window.rig.run(2, ms);
  }, FRAME);
  return errors;
}
export const run = (page: Page, n: number) =>
  page.evaluate(([frames, ms]) => window.rig.run(frames, ms), [n, FRAME]);
export const runUndrawn = (page: Page, seconds: number, frameMs: number) =>
  page.evaluate(([time, ms]) => window.rig.runUndrawn(time, ms), [seconds, frameMs]);
export const snap = (page: Page): Promise<Snap> =>
  page.evaluate(() => JSON.parse(JSON.stringify(window.rig.snap!())));
export const overlaps = (page: Page, ids: string[]) =>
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
