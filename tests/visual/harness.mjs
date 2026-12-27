// Alat bersama untuk uji visual: waktu palsu, acak berbenih, dan state match yang disuntik lewat window.claude.hot.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const { Sim } = createRequire(import.meta.url)('../../src/sim.js');
export const URL_GAME = process.env.GAME_URL || pathToFileURL(fileURLToPath(new URL('../../index.html', import.meta.url))).href;
export const FRAME = 47; // ms per frame. Bukan kelipatan langkah sim (50 ms), jadi pembulatan tidak menggeser langkah
// Tanpa GPU supaya gambar sama di tiap mesin
export const LAUNCH = { channel: 'chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] };
const BOT = { think: 1.3, skill: .9 };

// State match bot lawan AI pada detik ke-t
export function state(seed, t) {
  const G = Sim.newGame(seed, 'normal', 0);
  while (!G.over && G.t < t) { Sim.ai(G, 0, BOT); Sim.step(G); G.ev.length = 0; }
  if (G.over) throw new Error(`match ${seed} selesai sebelum detik ${t}`); return G;
}
// Yang harus terjadi di browser setelah pemain diam sampai detik ke-t
export function advance(G, t) { G = structuredClone(G); while (!G.over && G.t < t - 1e-6) { Sim.step(G); G.ev.length = 0; } return G; }

// Berkas CDN (Three.js, font) disimpan di disk supaya uji cepat dan tidak goyah karena jaringan
const CACHE = fileURLToPath(new URL('../../node_modules/.cache/uji-visual/', import.meta.url));
async function grab(ctx, url, headers) {
  const f = CACHE + createHash('sha256').update(url).digest('hex').slice(0, 24); if (existsSync(f)) return readFileSync(f);
  let e; for (let i = 0; i < 4; i++) {
    try { const r = await ctx.get(url, { headers, timeout: 15000 }); if (r.ok()) { const d = await r.body(); mkdirSync(CACHE, { recursive: true }); writeFileSync(`${f}.${process.pid}`, d); renameSync(`${f}.${process.pid}`, f); return d; } e = new Error(`HTTP ${r.status()} ${url}`); } catch (x) { e = x; }
    await new Promise(z => setTimeout(z, 500 * 2 ** i));
  } throw e;
}
const cdn = async route => route.fulfill({ body: await grab(route.request().frame().page().request, route.request().url()), headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' } });
// Chromium headless menandai sebagian font CSS sebagai gagal walau terunduh utuh. Karena itu font didaftarkan langsung dari datanya
const FONTS = 'https://fonts.googleapis.com/css2?family=Saira+Stencil+One&family=Saira+Semi+Condensed:wght@400;500;600;700&display=swap', UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
async function fonts(ctx) {
  const css = (await grab(ctx, FONTS, { 'user-agent': UA })).toString(), latin = css.split('/* ').filter(x => x.startsWith('latin */'));
  return Promise.all(latin.map(async x => ({ family: x.match(/family: '([^']+)'/)[1], weight: x.match(/weight: (\d+)/)[1], data: (await grab(ctx, x.match(/https:[^)]+/)[0])).toString('base64') })));
}

function fake({ gfx, hot, faces }) {
  for (const f of faces) document.fonts.add(new FontFace(f.family, Uint8Array.from(atob(f.data), c => c.charCodeAt(0)), { weight: f.weight }));
  localStorage.setItem('wow.gfx', JSON.stringify(gfx)); localStorage.setItem('wow.mute', 'true'); localStorage.setItem('wow.diff', '"normal"');
  let now = 1000, seq = 0, rs = 1, frame = 0; const queue = new Map(), timers = new Map(), st = setTimeout, ct = clearTimeout, raf = requestAnimationFrame.bind(window);
  const seed = n => { rs = Math.imul(n + 1, 0x9E3779B1) | 0; };
  Math.random = () => { let t = rs = (rs + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  performance.now = () => now;
  window.requestAnimationFrame = f => { queue.set(++seq, f); return seq; }; window.cancelAnimationFrame = id => queue.delete(id);
  // Hanya jeda panjang milik game yang dipalsukan, jeda pendek milik browser dan alat uji tetap asli
  window.setTimeout = (f, ms = 0, ...a) => { if (ms < 1000) return st(f, ms, ...a); const id = -(++seq); timers.set(id, { at: now + ms, f, a }); return id; };
  window.clearTimeout = id => { if (!timers.delete(id)) ct(id); };
  // Hitung pekerjaan GPU. Angka ini tidak bergantung pada kecepatan mesin
  const gpu = { calls: 0, tris: 0 }, P = WebGL2RenderingContext.prototype;
  for (const [k, n, i] of [['drawArrays', 2, -1], ['drawElements', 1, -1], ['drawArraysInstanced', 2, 3], ['drawElementsInstanced', 1, 4]]) { const o = P[k]; P[k] = function (...a) { gpu.calls++; if (a[0] === 4) gpu.tris += a[n] / 3 * (i < 0 ? 1 : a[i]); return o.apply(this, a); }; }
  window.uji = {
    gpu, seed,
    async run(n, ms) { for (let i = 0; i < n; i++) { now += ms; seed(++frame); for (const [id, t] of [...timers]) if (t.at <= now) { timers.delete(id); t.f(...t.a); } const q = [...queue.values()]; queue.clear(); q.forEach(f => f(now)); await new Promise(r => raf(() => raf(r))); } },
  };
  window.claude = { hot: { data: hot, snapshot(f) { window.uji.snap = f; } } };
}

// Muat game sampai siap. hot: {G, cam, step} untuk masuk ke match, atau null untuk menu utama
export async function open(page, gfx, hot = null) {
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(fake, { faces: await fonts(page.request), gfx, hot: hot && { step: -1, tips: ['mg', 'back', 'tank', 'gren', 'buyt'], diff: 'normal', ...hot } });
  await page.route('https://cdnjs.cloudflare.com/**', cdn); await page.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: '' }));
  await page.goto(URL_GAME);
  const bad = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(f => f.status !== 'loaded').map(f => f.family + ' ' + f.weight); });
  if (bad.length) throw new Error('Font gagal dimuat: ' + bad);
  await page.evaluate(ms => uji.run(2, ms), FRAME); return errors;
}
export const run = (page, n) => page.evaluate(([n, ms]) => uji.run(n, ms), [n, FRAME]);
export const snap = page => page.evaluate(() => JSON.parse(JSON.stringify(uji.snap())));
