import { Sim } from '../sim.ts';
import type { CaptureBlock, Kind, Pos, Unit } from '../sim.ts';
import { C, KS, MARK, SC, TAU, U, cam, cam3, clamp, field, hyp, mark, sectorName } from './core.ts';
import { app, ui } from './state.ts';
import type { Danger, Queued } from './state.ts';
import { UU, sandEdge } from './materials.ts';
import { tone } from './audio.ts';
import { riseAt } from './world.ts';
import { float, say, vis } from './fx.ts';
import { atHeight, scr, vh, vw } from './camera.ts';
import { STEP, mine } from './steps.ts';
import { status, wayOut } from './overlay.ts';

// --- HUD: data for the components in src/ui, and the orders behind their buttons ---
const picked = () => mine().filter((u) => app.sel.has(u.id));
const throws = (u: Unit) => u.k === 'inf' && u.st !== 'retreat'; // can be told to throw a grenade
const able = () => picked().filter((u) => u.st !== 'retreat');
const KEYS = Array.from({ length: C.popMax }, (_, i) => i + 1);
const group = (n: number) => (app.groups[n] ?? []).filter((id) => Sim.get(app.G, id)); // an empty group counts as not saved
// A squad keeps its card, and so its number key, until it is lost
function seat(a: Unit[]) {
  const s = app.slots.map((id) => (a.some((u) => u.id === id) ? id : 0));
  app.slots = s;
  for (const { id } of a)
    if (!s.includes(id)) {
      const i = s.indexOf(0);
      if (i < 0) s.push(id);
      else s[i] = id;
    }
}
// The squad hit last while it is out of view. It keeps the tag until it is safe or in view, and Space goes there
let hurt = 0;
let hurtT = 0;
function danger(a: Unit[]): Danger | null {
  const { t } = app.G;
  if (t < hurtT) {
    hurt = 0;
    hurtT = 0;
  } // a new match
  const away = (u: Unit) => {
    const [x, y] = scr(u.x, 0, u.z);
    return x < 0 || x > vw || y < 0 || y > vh || u.z > cam3.position.z - 2;
  };
  const u = a
    .filter((o) => o.st !== 'retreat' && t - o.hit < 3 && away(o))
    .sort((i, j) => +(j.id === hurt) - +(i.id === hurt) || j.hit - i.hit)[0];
  if (!u) return null;
  if (u.id !== hurt || t - hurtT > 6) tone([330, 330], 0.05);
  hurt = u.id;
  hurtT = t;
  app.alert = { x: u.x, z: u.z };
  const dx = u.x - cam.x;
  const dz = u.z - cam.z;
  const w = vw / 2;
  const h = vh / 2;
  const n = app.slots.indexOf(u.id) + 1;
  return Math.abs(dx) * h >= Math.abs(dz) * w
    ? { k: u.k, n, edge: dx < 0 ? 'l' : 'r', at: h + (dz / Math.abs(dx)) * w }
    : { k: u.k, n, edge: dz < 0 ? 't' : 'b', at: w + (dx / Math.abs(dz)) * h };
}
const ENDING_SECONDS = 120;
const SECONDS_BETWEEN_WARNINGS = 20;
let warnedAt: number[] = [];
function warnOfCaptures() {
  const { t, pt } = app.G;
  if (warnedAt.some((earlier) => earlier > t)) warnedAt = [];
  pt.forEach((p, i) => {
    const isBeingLost = p.own === 0 && p.by === 1 && p.p > 0;
    if (!isBeingLost || t - (warnedAt[i] ?? -Infinity) < SECONDS_BETWEEN_WARNINGS) return;
    warnedAt[i] = t;
    const place = field.strongpoints[i];
    say(`Musuh mulai merebut titik di ${sectorName(place.sector)}`, place);
    tone([330, 294], 0.04);
  });
}
function warnOfEnding() {
  if (app.tips.has('ending')) return;
  app.tips.add('ending');
  const lead = Sim.held(app.G, 0) - Sim.held(app.G, 1);
  if (lead > 0) say('Sisa 2 menit. Kamu unggul, tahan garis depan.');
  else if (lead < 0) say('Sisa 2 menit. Kamu kalah sektor, rebut lagi.', undefined, true);
  else say('Sisa 2 menit. Sektor masih seri, rebut satu lagi.');
  tone([523, 392], 0.05);
}
const sectorViews = () =>
  app.G.sectors.map(({ own, opensAt }, i) => ({
    own,
    touchesFront: Sim.touchesFront(app.G, i),
    opensIn: Math.max(0, Math.ceil(opensAt - app.G.t)),
    strongpoints: app.G.pt
      .filter((_, j) => field.strongpoints[j].sector === i)
      .map(({ own: holder, by, p }) => ({ own: holder, by, p })),
  }));
// Copy match state to the store. Called about 7 times a second and after every order
function hud() {
  if (!app.G || app.mode === 'menu') return;
  const { G } = app;
  const sd = G.sd[0];
  const a = mine();
  const s = picked();
  const inf = s.filter(throws);
  const g = KEYS.map(group);
  seat(a);
  if (app.aim && !(app.aim === 'gren' ? inf : able()).length) app.aim = '';
  const isEnding = G.left <= ENDING_SECONDS;
  if (app.mode === 'play') {
    warnOfCaptures();
    if (isEnding) warnOfEnding();
  }
  // Squads being built wait in the free places, in the order they will arrive
  let n = 0;
  let left = 0;
  const wait = (): Queued | null => {
    const o = sd.q[n];
    if (!o) return null;
    left += Math.max(0, o.t);
    return { q: n++, k: o.k, left: Math.ceil(left), prog: 1 - Math.max(0, o.t) / U[o.k].build };
  };
  ui.setState({
    hud: {
      secondsLeft: Math.ceil(G.left),
      isEnding,
      sectors: sectorViews(),
      sup: Math.floor(sd.sup),
      inc: C.income + Sim.held(G, 0) * C.perSector,
      cards: Array.from({ length: C.popMax }, (_, i) => {
        const u = a.find((o) => o.id === app.slots[i]);
        return u
          ? {
              id: u.id,
              k: u.k,
              hp: u.hp / U[u.k].hp,
              on: app.sel.has(u.id),
              st: status(u),
              keys: KEYS.filter((_key, j) => (g[j].length ? g[j].includes(u.id) : j === i)).join(
                ' ',
              ),
            }
          : wait();
      }),
      buy: KS.map((k) => {
        const why = Sim.can(G, 0, k);
        return { k, why, pulse: STEP[app.step]?.el === k && !why };
      }),
      units: a.length,
      sel: s.length,
      able: able().length,
      aim: app.aim,
      gren: inf.length ? Math.max(0, Math.min(...inf.map((u) => u.gcd))) : null,
      danger: app.mode === 'play' ? danger(a) : null,
    },
  });
}
const MINI = MARK.map((d) => new Path2D(d));
const MINI_PIXELS_PER_METRE = 2;
const MINI_BEACH_PIXELS = (field.halfDepth - sandEdge) * MINI_PIXELS_PER_METRE;
const miniSize = {
  width: field.width * MINI_PIXELS_PER_METRE,
  height: field.depth * MINI_PIXELS_PER_METRE,
};
function drawMini(cv: HTMLCanvasElement) {
  const m = cv.getContext('2d')!;
  const X = (x: number) => (x + field.halfWidth) * MINI_PIXELS_PER_METRE;
  const Z = (z: number) => (z + field.halfDepth) * MINI_PIXELS_PER_METRE;
  m.fillStyle = '#566a35';
  m.fillRect(0, 0, miniSize.width, miniSize.height);
  m.fillStyle = '#d2ba80';
  const beachTop = UU.uTurn.value > 0 ? miniSize.height - MINI_BEACH_PIXELS : 0;
  m.fillRect(0, beachTop, miniSize.width, MINI_BEACH_PIXELS);
  m.fillStyle = '#3c4629';
  field.obstacles.forEach((o) => m.fillRect(X(o.x - o.w), Z(o.z - o.d), o.w * 4, o.d * 4));
  const shape = (own: number, x: number, z: number, r: number) => {
    m.save();
    m.translate(X(x) - r, Z(z) - r);
    m.scale(r / 16, r / 16);
    m.fill(MINI[mark(own)]);
    m.restore();
  };
  m.fillStyle = '#fff';
  app.G.sectors.slice(1).forEach(({ own }, i) => {
    if (own !== app.G.sectors[i].own)
      m.fillRect(0, Z(field.sectors[i].north) - 2, miniSize.width, 4);
  });
  field.strongpoints.forEach((p, i) => {
    const { own } = app.G.pt[i];
    const open = Sim.isOpen(app.G, p.sector);
    m.fillStyle = own < 0 ? '#e8e5d6' : SC[own];
    m.globalAlpha = open ? 0.8 : 0.45;
    shape(own, p.x, p.z, open ? 15 : 9);
    m.globalAlpha = 1;
  });
  for (const u of app.G.units)
    if (vis(u)) {
      const r = (u.k === 'tank' ? 7 : 5.5) * (u.s ? 1.25 : 1.35);
      m.fillStyle = '#141a0e';
      shape(u.s, u.x, u.z, r + 2);
      const sideColour = u.s ? '#ff7a5c' : '#8fcaff';
      m.fillStyle = app.sel.has(u.id) ? '#ffcf3a' : sideColour;
      shape(u.s, u.x, u.z, r);
    }
  if (ui.getState().hud?.danger && app.alert) {
    m.strokeStyle = '#fff';
    m.lineWidth = 3;
    m.beginPath();
    m.arc(X(app.alert.x), Z(app.alert.z), 12, 0, TAU);
    m.stroke();
  }
  const c = [
    [0, 0],
    [vw, 0],
    [vw, vh],
    [0, vh],
  ].map(([x, y]) => atHeight(x, y, riseAt(cam.z)));
  if (c.every(Boolean)) {
    m.strokeStyle = '#fff';
    m.lineWidth = 2;
    m.beginPath();
    c.forEach((p) => m.lineTo(X(p!.x), Z(p!.z)));
    m.closePath();
    m.stroke();
  }
}
// Tapping a card that is already selected moves the camera to its squad. more: add the squad to the selection, or take it out
function pick(id: number, more = false) {
  const u = Sim.get(app.G, id);
  if (!u) return;
  if (more) {
    const s = new Set(app.sel);
    if (!s.delete(id)) s.add(id);
    app.sel = s;
    app.aim = '';
    tone([880], 0.03);
    hud();
    return;
  }
  if (app.sel.size === 1 && app.sel.has(id)) {
    cam.x = u.x;
    cam.z = u.z;
  }
  app.sel = new Set([id]);
  app.aim = '';
  tone([880], 0.03);
  hud();
}
function buy(k: Kind) {
  if (Sim.buy(app.G, 0, k)) {
    tone([440, 554], 0.05);
    hud();
  }
}
// The queue may have moved since the card was drawn, so check that it is still the same kind
function cancel(i: number, k: Kind) {
  if (app.G.sd[0].q[i]?.k === k && Sim.cancel(app.G, 0, i)) {
    tone([440, 330], 0.05);
    hud();
  }
}
// Nobody can take the order: say why, at the squad or at the place pointed to
const ORDER_MARGIN = 3;
function refuse(p?: Pos) {
  const u = picked()[0];
  if (u) float('Sedang mundur', u.x, u.z);
  else if (p) float('Pilih regu dulu', p.x, p.z);
  else say('Pilih regu dulu');
  tone([262], 0.04);
}
function refuseCapture(strongpoint: number, block: CaptureBlock) {
  const place = field.strongpoints[strongpoint];
  float('Terkunci', place.x, place.z);
  say(`${sectorName(place.sector)} belum bisa direbut. ${wayOut(block)}.`);
}
function order(p: Pos, foe?: Unit | null, go = false) {
  const a = able();
  app.aim = '';
  if (!a.length) refuse(p);
  else if (foe) {
    a.forEach((u) => Sim.attack(app.G, u, foe.id));
    float('Serang', foe.x, foe.z);
    tone([600, 600], 0.04);
  } else {
    a.sort((i, j) => i.x - j.x).forEach((u, i) =>
      (go ? Sim.attackMove : Sim.move)(
        app.G,
        u,
        clamp(
          p.x + (i - (a.length - 1) / 2) * 4.5,
          -field.halfWidth + ORDER_MARGIN,
          field.halfWidth - ORDER_MARGIN,
        ),
        clamp(p.z, -field.halfDepth + ORDER_MARGIN, field.halfDepth - ORDER_MARGIN),
      ),
    );
    const target = field.strongpoints.findIndex((o) => hyp(o.x - p.x, o.z - p.z) < C.capR);
    const block = target < 0 ? null : Sim.captureBlock(app.G, 0, target);
    const onlyTanks = a.every((u) => u.k === 'tank');
    const stuck = a.every((u) => u.sup >= C.pin);
    if (stuck) float('Tertahan. Tekan Mundur', a[0].x, a[0].z);
    else if (block) refuseCapture(target, block);
    else if (target >= 0 && onlyTanks) float('Tank tidak bisa merebut titik', p.x, p.z);
    else if (go) float('Serbu', p.x, p.z);
    tone(go ? [520, 600] : [520], 0.03);
  }
  hud();
}
function toss(p: Pos) {
  const u = picked()
    .filter((o) => throws(o) && o.gcd <= 0)
    .sort((i, j) => Sim.D(i, p) - Sim.D(j, p))[0];
  if (u) {
    Sim.grenade(app.G, u, p.x, p.z);
    tone([700], 0.04);
  }
  app.aim = '';
  hud();
}
function aimGren() {
  if (!able().length) {
    refuse();
    return;
  }
  const a = picked().filter(throws);
  const u = able()[0];
  const left = Math.min(...a.map((o) => o.gcd));
  if (left > 0) {
    float(
      a.length
        ? `Granat siap ${Math.ceil(left)} detik lagi`
        : 'Hanya infanteri yang membawa granat',
      u.x,
      u.z,
    );
    tone([262], 0.04);
    return;
  }
  app.aim = app.aim === 'gren' ? '' : 'gren';
  hud();
}
function aimGo() {
  if (!able().length) {
    refuse();
    return;
  }
  app.aim = app.aim === 'go' ? '' : 'go';
  hud();
}
function stop() {
  const a = able();
  if (!a.length) {
    refuse();
    return;
  }
  a.forEach((u) => Sim.stop(u));
  app.aim = '';
  tone([392], 0.04);
  hud();
}
function retreat() {
  const a = picked();
  if (!a.length) {
    refuse();
    return;
  }
  a.forEach((u) => Sim.retreat(app.G, u));
  app.aim = '';
  tone([330, 262], 0.05);
  hud();
}
function pickAll() {
  app.sel = new Set(mine().map((u) => u.id));
  hud();
}
function unpick() {
  app.sel.clear();
  app.aim = '';
  hud();
}
// Esc and the button Batal: first the aim, then the selection
function back() {
  if (app.aim) {
    app.aim = '';
    hud();
  } else unpick();
}
function save(n: number) {
  if (!app.sel.size) {
    refuse();
    return;
  }
  app.groups[n] = [...app.sel];
  say(`Grup ${n} disimpan`);
  tone([880], 0.03);
  hud();
}
// The group under a number key, or the card with that number. A second press moves the camera there
function recall(n: number) {
  const g = group(n);
  const a = g.length ? g : [app.slots[n - 1]].filter(Boolean);
  if (!a.length) return;
  if (a.length === app.sel.size && a.every((id) => app.sel.has(id))) {
    const m = picked();
    cam.x = m.reduce((s, u) => s + u.x, 0) / m.length;
    cam.z = m.reduce((s, u) => s + u.z, 0) / m.length;
  }
  app.sel = new Set(a);
  app.aim = '';
  tone([880], 0.03);
  hud();
}
function lastAlert() {
  if (app.alert) {
    cam.x = app.alert.x;
    cam.z = app.alert.z;
  } else say('Belum ada kabar');
}

export {
  aimGo,
  aimGren,
  back,
  buy,
  cancel,
  drawMini,
  miniSize,
  hud,
  lastAlert,
  order,
  pick,
  pickAll,
  recall,
  retreat,
  save,
  stop,
  toss,
  unpick,
};
