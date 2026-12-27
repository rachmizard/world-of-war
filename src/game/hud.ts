import { Sim } from '../sim.ts';
import type { Kind, Unit } from '../sim.ts';
import { C, KS, SC, TAU, U, cam } from './core.ts';
import { app, ui } from './state.ts';
import { tone } from './audio.ts';
import { vis } from './fx.ts';
import { ground, vh, vw } from './camera.ts';
import { STEP, mine } from './steps.ts';

// --- HUD: data for the components in src/ui, and the orders behind their buttons ---
const picked = () => mine().filter(u => app.sel.has(u.id));
const throws = (u: Unit) => u.k === 'inf' && u.st !== 'retreat'; // can be told to throw a grenade
// Copy match state to the store. Called about 7 times a second and after every order
function hud() {
  if (!app.G || app.mode === 'menu') return; const sd = app.G.sd[0], a = mine(), s = picked(), inf = s.filter(throws), q = sd.q[0];
  ui.setState({ hud: {
    tick: [...app.G.tick], own: app.G.pt.map(p => p.own), sup: Math.floor(sd.sup), inc: C.income + app.G.pt.filter(p => !p.own).length * C.perPoint,
    cards: a.slice(0, C.popMax).map(u => ({ id: u.id, k: u.k, hp: u.hp / U[u.k].hp, on: app.sel.has(u.id) })),
    buy: KS.map(k => { const why = Sim.can(app.G, 0, k); return { k, n: sd.q.filter(z => z.k === k).length, why, prog: q?.k === k ? 1 - q.t / U[k].build : null, pulse: STEP[app.step]?.el === k && !why }; }),
    units: a.length, sel: s.length, aim: app.aim, gren: inf.length ? Math.max(0, Math.min(...inf.map(u => u.gcd))) : null,
  } });
}
function drawMini(cv: HTMLCanvasElement) {
  const m = cv.getContext('2d')!, X = (x: number) => (x + 30) * 2, Z = (z: number) => (z + 44) * 2; m.fillStyle = '#566a35'; m.fillRect(0, 0, 120, 176); m.fillStyle = '#d2ba80'; m.fillRect(0, 158, 120, 18); m.fillStyle = '#3c4629'; C.obst.forEach(o => m.fillRect(X(o.x - o.w), Z(o.z - o.d), o.w * 4, o.d * 4)); C.points.forEach((p, i) => { m.fillStyle = app.G.pt[i].own < 0 ? '#e8e5d6' : SC[app.G.pt[i].own]; m.globalAlpha = .45; m.beginPath(); m.arc(X(p.x), Z(p.z), 12, 0, TAU); m.fill(); m.globalAlpha = 1; }); for (const u of app.G.units) if (vis(u)) { m.fillStyle = '#141a0e'; m.beginPath(); m.arc(X(u.x), Z(u.z), u.k === 'tank' ? 7 : 5.5, 0, TAU); m.fill(); m.fillStyle = app.sel.has(u.id) ? '#ffcf3a' : u.s ? '#ff7a5c' : '#8fcaff'; m.beginPath(); m.arc(X(u.x), Z(u.z), u.k === 'tank' ? 5.5 : 4, 0, TAU); m.fill(); }
  const c = [[0, 0], [vw, 0], [vw, vh], [0, vh]].map(([x, y]) => ground(x, y)); if (c.every(Boolean)) { m.strokeStyle = '#fff'; m.lineWidth = 2; m.beginPath(); c.forEach(p => m.lineTo(X(p!.x), Z(p!.z))); m.closePath(); m.stroke(); }
}
// Tapping a card that is already selected moves the camera to its squad
function pick(id: number) { const u = Sim.get(app.G, id); if (!u) return; if (app.sel.size === 1 && app.sel.has(id)) { cam.x = u.x; cam.z = u.z; } app.sel = new Set([id]); app.aim = false; tone([880], .03); hud(); }
function buy(k: Kind) { if (Sim.buy(app.G, 0, k)) { tone([440, 554], .05); hud(); } }
function aimGren() { if (picked().some(u => throws(u) && u.gcd <= 0)) { app.aim = !app.aim; hud(); } }
function retreat() { const a = picked(); if (!a.length) return; a.forEach(u => Sim.retreat(app.G, u)); app.aim = false; tone([330, 262], .05); hud(); }
function pickAll() { app.sel = new Set(mine().map(u => u.id)); hud(); }
function unpick() { app.sel.clear(); app.aim = false; hud(); }

export { aimGren, buy, drawMini, hud, pick, pickAll, retreat, unpick };
