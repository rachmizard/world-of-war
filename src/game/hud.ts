import { Sim } from '../sim.ts';
import type { Kind, Pos, Unit } from '../sim.ts';
import { C, KS, SC, TAU, U, cam, clamp } from './core.ts';
import { app, ui } from './state.ts';
import { tone } from './audio.ts';
import { float, say, vis } from './fx.ts';
import { ground, vh, vw } from './camera.ts';
import { STEP, mine } from './steps.ts';

// --- HUD: data for the components in src/ui, and the orders behind their buttons ---
const picked = () => mine().filter(u => app.sel.has(u.id));
const throws = (u: Unit) => u.k === 'inf' && u.st !== 'retreat'; // can be told to throw a grenade
const able = () => picked().filter(u => u.st !== 'retreat'), KEYS = [1, 2, 3, 4, 5, 6];
const group = (n: number) => (app.groups[n] ?? []).filter(id => Sim.get(app.G, id)); // an empty group counts as not saved
// A squad keeps its card, and so its number key, until it is lost
function seat(a: Unit[]) { const s = app.slots = app.slots.map(id => a.some(u => u.id === id) ? id : 0); for (const { id } of a) if (!s.includes(id)) { const i = s.indexOf(0); if (i < 0) s.push(id); else s[i] = id; } }
// Copy match state to the store. Called about 7 times a second and after every order
function hud() {
  if (!app.G || app.mode === 'menu') return; const sd = app.G.sd[0], a = mine(), s = picked(), inf = s.filter(throws), q = sd.q[0], g = KEYS.map(group); seat(a);
  if (app.aim && !(app.aim === 'gren' ? inf : able()).length) app.aim = '';
  ui.setState({ hud: {
    tick: [...app.G.tick], own: app.G.pt.map(p => p.own), sup: Math.floor(sd.sup), inc: C.income + app.G.pt.filter(p => !p.own).length * C.perPoint,
    cards: Array.from({ length: C.popMax }, (_, i) => { const u = a.find(u => u.id === app.slots[i]); return u ? { id: u.id, k: u.k, hp: u.hp / U[u.k].hp, on: app.sel.has(u.id), keys: KEYS.filter((n, j) => g[j].length ? g[j].includes(u.id) : j === i).join(' ') } : null; }),
    buy: KS.map(k => { const why = Sim.can(app.G, 0, k); return { k, n: sd.q.filter(z => z.k === k).length, why, prog: q?.k === k ? 1 - q.t / U[k].build : null, pulse: STEP[app.step]?.el === k && !why }; }),
    units: a.length, sel: s.length, able: able().length, aim: app.aim, gren: inf.length ? Math.max(0, Math.min(...inf.map(u => u.gcd))) : null,
  } });
}
function drawMini(cv: HTMLCanvasElement) {
  const m = cv.getContext('2d')!, X = (x: number) => (x + 30) * 2, Z = (z: number) => (z + 44) * 2; m.fillStyle = '#566a35'; m.fillRect(0, 0, 120, 176); m.fillStyle = '#d2ba80'; m.fillRect(0, 158, 120, 18); m.fillStyle = '#3c4629'; C.obst.forEach(o => m.fillRect(X(o.x - o.w), Z(o.z - o.d), o.w * 4, o.d * 4)); C.points.forEach((p, i) => { m.fillStyle = app.G.pt[i].own < 0 ? '#e8e5d6' : SC[app.G.pt[i].own]; m.globalAlpha = .45; m.beginPath(); m.arc(X(p.x), Z(p.z), 12, 0, TAU); m.fill(); m.globalAlpha = 1; }); for (const u of app.G.units) if (vis(u)) { m.fillStyle = '#141a0e'; m.beginPath(); m.arc(X(u.x), Z(u.z), u.k === 'tank' ? 7 : 5.5, 0, TAU); m.fill(); m.fillStyle = app.sel.has(u.id) ? '#ffcf3a' : u.s ? '#ff7a5c' : '#8fcaff'; m.beginPath(); m.arc(X(u.x), Z(u.z), u.k === 'tank' ? 5.5 : 4, 0, TAU); m.fill(); }
  const c = [[0, 0], [vw, 0], [vw, vh], [0, vh]].map(([x, y]) => ground(x, y)); if (c.every(Boolean)) { m.strokeStyle = '#fff'; m.lineWidth = 2; m.beginPath(); c.forEach(p => m.lineTo(X(p!.x), Z(p!.z))); m.closePath(); m.stroke(); }
}
// Tapping a card that is already selected moves the camera to its squad
function pick(id: number) { const u = Sim.get(app.G, id); if (!u) return; if (app.sel.size === 1 && app.sel.has(id)) { cam.x = u.x; cam.z = u.z; } app.sel = new Set([id]); app.aim = ''; tone([880], .03); hud(); }
function buy(k: Kind) { if (Sim.buy(app.G, 0, k)) { tone([440, 554], .05); hud(); } }
// Nobody can take the order: say why, at the squad or at the place pointed to
function refuse(p?: Pos) { const u = picked()[0]; if (u) float('Sedang mundur', u.x, u.z); else if (p) float('Pilih regu dulu', p.x, p.z); else say('Pilih regu dulu'); tone([262], .04); }
// Send the selection to a place, or at an enemy
function order(p: Pos, foe?: Unit | null, go = false) {
  const a = able(); app.aim = ''; if (!a.length) refuse(p);
  else if (foe) { a.forEach(u => Sim.attack(app.G, u, foe.id)); float('Serang', foe.x, foe.z); tone([600, 600], .04); }
  else { a.sort((i, j) => i.x - j.x).forEach((u, i) => (go ? Sim.attackMove : Sim.move)(app.G, u, clamp(p.x + (i - (a.length - 1) / 2) * 4.5, -27, 27), clamp(p.z, -41, 41))); if (go) float('Serbu', p.x, p.z); tone(go ? [520, 600] : [520], .03); }
  hud();
}
function toss(p: Pos) { const u = picked().filter(u => throws(u) && u.gcd <= 0).sort((i, j) => Sim.D(i, p) - Sim.D(j, p))[0]; if (u) { Sim.grenade(app.G, u, p.x, p.z); tone([700], .04); } app.aim = ''; hud(); }
function aimGren() { if (!picked().length) return refuse(); if (picked().some(u => throws(u) && u.gcd <= 0)) { app.aim = app.aim === 'gren' ? '' : 'gren'; hud(); } }
function aimGo() { if (!able().length) return refuse(); app.aim = app.aim === 'go' ? '' : 'go'; hud(); }
function stop() { const a = able(); if (!a.length) return refuse(); a.forEach(u => Sim.stop(u)); app.aim = ''; tone([392], .04); hud(); }
function retreat() { const a = picked(); if (!a.length) return refuse(); a.forEach(u => Sim.retreat(app.G, u)); app.aim = ''; tone([330, 262], .05); hud(); }
function pickAll() { app.sel = new Set(mine().map(u => u.id)); hud(); }
function unpick() { app.sel.clear(); app.aim = ''; hud(); }
function save(n: number) { if (!app.sel.size) return refuse(); app.groups[n] = [...app.sel]; say('Grup ' + n + ' disimpan'); tone([880], .03); hud(); }
// The group under a number key, or the card with that number. A second press moves the camera there
function recall(n: number) {
  const g = group(n), a = g.length ? g : [app.slots[n - 1]].filter(Boolean); if (!a.length) return; if (a.length === app.sel.size && a.every(id => app.sel.has(id))) { const m = picked(); cam.x = m.reduce((s, u) => s + u.x, 0) / m.length; cam.z = m.reduce((s, u) => s + u.z, 0) / m.length; }
  app.sel = new Set(a); app.aim = ''; tone([880], .03); hud();
}
function lastAlert() { if (app.alert) { cam.x = app.alert.x; cam.z = app.alert.z; } else say('Belum ada kabar'); }

export { aimGo, aimGren, buy, drawMini, hud, lastAlert, order, pick, pickAll, recall, retreat, save, stop, toss, unpick };
