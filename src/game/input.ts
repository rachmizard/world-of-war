import { Sim } from '../sim.ts';
import type { Pos, Unit } from '../sim.ts';
import { $, app, cam, clamp, hyp } from './core.ts';
import { tone, wake } from './audio.ts';
import { float, view, vis } from './fx.ts';
import { ground, look, ov, scr } from './camera.ts';
import { mine } from './steps.ts';
import { hud } from './hud.ts';

// --- perintah ---
let lt = 0, lid = 0;
function tap(x: number, y: number, right: boolean) {
  if (app.mode !== 'play') return; wake(); const p = ground(x, y); let hit: Unit | null = null, m = 32; for (const u of app.G.units) { if (!vis(u)) continue; const v = view.get(u.id); if (!v) continue; const [bx, by] = scr(v.x, .8, v.z), d = Math.min(v.sx === undefined ? 99 : hyp(v.sx - x, v.sy! - y), hyp(bx - x, by - y)) + (u.s ? 0 : app.sel.has(u.id) ? 6 : 0); if (d < m) { m = d; hit = u; } }
  const a = mine().filter(u => app.sel.has(u.id) && u.st !== 'retreat');
  if (app.aim) { const q = hit?.s ? hit : p, u = a.filter(u => u.k === 'inf' && u.gcd <= 0).sort((i, j) => Sim.D(i, q!) - Sim.D(j, q!))[0]; if (u && q) { Sim.grenade(app.G, u, q.x, q.z); tone([700], .04); } app.aim = false; return hud(true); }
  if (hit && !hit.s && !right) { const now = performance.now(); if (now - lt < 380 && lid === hit.id) app.sel = new Set(mine(hit.k).map(u => u.id)); else app.sel = new Set([hit.id]); lt = now; lid = hit.id; tone([880], .03); return hud(true); }
  if (!a.length || !p) return; if (hit?.s) { a.forEach(u => Sim.attack(app.G, u, hit.id)); float('Serang', hit.x, hit.z); tone([600, 600], .04); return; }
  a.sort((i, j) => i.x - j.x).forEach((u, i) => { const o = (i - (a.length - 1) / 2) * 4.5; Sim.move(app.G, u, clamp(p.x + o, -27, 27), clamp(p.z, -41, 41)); }); tone([520], .03);
}
{ const Q = new Map<number, [number, number]>(); let mv = 0, d0 = 0, g0: Pos | null = null;
  ov.addEventListener('pointerdown', e => { try { ov.setPointerCapture(e.pointerId); } catch {} Q.set(e.pointerId, [e.offsetX, e.offsetY]); if (Q.size === 1) { mv = 0; g0 = ground(e.offsetX, e.offsetY); } d0 = 0; });
  ov.addEventListener('pointermove', e => { const p = Q.get(e.pointerId); if (!p) return; mv += Math.abs(e.offsetX - p[0]) + Math.abs(e.offsetY - p[1]); Q.set(e.pointerId, [e.offsetX, e.offsetY]); if (app.mode !== 'play') return; if (Q.size === 1) { if (mv > 10 && g0) { app.shake = 0; look(); const q = ground(e.offsetX, e.offsetY); if (q) { cam.x += g0.x - q.x; cam.z += g0.z - q.z; look(); } } } else { const [a, b] = [...Q.values()], d = hyp(a[0] - b[0], a[1] - b[1]); if (d0) cam.h *= d0 / d; d0 = d; mv = 99; g0 = null; } });
  const up = (e: PointerEvent) => { if (Q.delete(e.pointerId) && !Q.size && mv <= 10 && e.type === 'pointerup') tap(e.offsetX, e.offsetY, e.button === 2); d0 = 0; }; ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', up); ov.addEventListener('contextmenu', e => e.preventDefault());
  ov.addEventListener('wheel', e => { e.preventDefault(); cam.h *= e.deltaY > 0 ? 1.1 : .91; }, { passive: false }); const mm = (e: PointerEvent) => { if (e.buttons || e.type === 'pointerdown') { cam.x = e.offsetX / $('mini').clientWidth * 60 - 30; cam.z = e.offsetY / $('mini').clientHeight * 88 - 44; } }; $('mini').addEventListener('pointerdown', mm); $('mini').addEventListener('pointermove', mm); }
const keys = new Set(); addEventListener('keydown', e => { if (app.mode !== 'play' || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(); keys.add(k); if (k >= '1' && k <= '6') { const u = mine()[+k - 1]; if (u) { app.sel = new Set([u.id]); hud(true); } } if (k === 'g') $('gr')?.click(); if (k === 'r') $('re')?.click(); if (k === 'q') $('al')?.click(); if (k === 'escape') { app.sel.clear(); app.aim = false; hud(true); } }); addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());

export { keys };
