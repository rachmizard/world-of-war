import { Sim } from '../sim.ts';
import type { Diff, Match } from '../sim.ts';
import { $, AUTO, C, app, cam, store } from './core.ts';
import type { Tier } from './core.ts';
import { fogPaint } from './world.ts';
import { draw, qn, setQ } from './pipeline.ts';
import { events, world } from './fx.ts';
import { look, ov, size } from './camera.ts';
import { overlay } from './overlay.ts';
import { hud } from './hud.ts';
import { guide, showGuide, tipsRun } from './tutorial.ts';
import { keys } from './input.ts';
import { demo, gbt, menu, play } from './menu.ts';

// --- putaran utama ---
let ht = 0, ft = 0;
function frame(dt: number, now: number) {
  if (app.mode === 'play' || app.mode === 'menu') { app.acc += dt; let n = 0; while (app.acc >= C.dt && n++ < 5) { if (app.mode === 'menu') Sim.ai(app.G, 0, C.diff.normal); Sim.step(app.G); app.acc -= C.dt; events(); } if (n > 5) app.acc = 0; if (app.mode === 'menu') { cam.x = Math.sin(now / 9000) * 11; cam.z = 4 + Math.cos(now / 13000) * 7; if (app.G.over) demo(); } else { guide(); tipsRun(); for (const id of app.sel) if (!Sim.get(app.G, id)) app.sel.delete(id); if (app.G.over) menu('over'); } }
  if (app.mode === 'play') { const s = cam.h * dt * .9, on = (...k: string[]) => k.some(q => keys.has(q)); if (on('a', 'arrowleft')) cam.x -= s; if (on('d', 'arrowright')) cam.x += s; if (on('w', 'arrowup')) cam.z -= s; if (on('s', 'arrowdown')) cam.z += s; }
  app.shake = Math.max(0, app.shake - dt * 2.5); look(); world(app.mode === 'pause' ? 0 : dt, Math.min(1, app.acc / C.dt), now); if ((ft -= dt) < 0) { ft = .2; fogPaint(); } draw(now); overlay(now, dt); if ((ht -= dt) < 0) { ht = .15; if (app.mode === 'play') hud(); }
}
// Otomatis: turunkan tingkat kalau patah-patah. Dihitung dalam detik, jadi HP yang berat cepat turun
function loop(now: number) { const raw = (now - app.last) / 1000, dt = Math.min(.1, raw || 0); app.last = now; frame(dt, now); app.raf = requestAnimationFrame(loop); if (!(raw > 0 && raw < 1.5)) return; if ((app.warm += raw) < .8) return; app.slow += (raw - app.slow) * Math.min(.5, raw * 1.6); if ((ft2 -= raw) < 0) { ft2 = .7; app.fps = Math.round(1 / app.slow); if (!$('menu').hidden) gbt(); }
  if (app.gset === 'auto' && app.warm > 3 && app.slow > .036) { if (qn !== 'low') { const k = qn === 'high' && app.slow < .07 ? 'mid' : 'low'; store.set('auto', k); setQ(k); size(); app.warm = 0; app.slow = 1 / 50; } else if (app.qual > .65) { app.qual -= .17; size(); app.warm = 0; app.slow = 1 / 50; } } }
let ft2 = 0;
const roV = new ResizeObserver(size); roV.observe(ov); const roD = new ResizeObserver(() => document.body.style.setProperty('--dk', $('dock').offsetHeight + 'px')); roD.observe($('dock')); setQ(app.gset === 'auto' ? store.get<Tier>('auto') || AUTO : app.gset); size();
// Penyimpanan state milik Claude Artifacts. Uji visual juga memakainya untuk menyuntik match
interface Save { G: Match; step: number; tips: string[]; cam: typeof cam; diff: Diff }
const hot = (window as { claude?: { hot?: { data?: Partial<Save>; snapshot?(f: () => Partial<Save>): void; ready?(f: (d?: Partial<Save>) => void): void } } }).claude?.hot; hot?.snapshot?.(() => app.mode === 'menu' ? {} : { G: app.G, step: app.step, tips: [...app.tips], cam, diff: app.diff });
function start(d?: Partial<Save>) { if (d?.G?.v === 1 && !d.G.over) { app.G = d.G; app.step = d.step ?? -1; app.tips = new Set(d.tips); Object.assign(cam, d.cam); app.diff = d.diff || app.diff; play(); if (app.step >= 0) showGuide(); menu('pause'); } else { demo(); menu('main'); } app.raf = requestAnimationFrame(loop); }
if (hot?.ready) hot.ready(start); else start(hot?.data);
