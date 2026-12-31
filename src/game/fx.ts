import * as T from 'three';
import { Sim } from '../sim.ts';
import type { GarrisonLoss, Kind, Nest, Pos, Proj, Side, Truck, Unit } from '../sim.ts';
import {
  C,
  MINUTES_PER_SECTOR,
  SC,
  TAU,
  U,
  cam,
  clamp,
  field,
  hyp,
  lerp,
  landingSector,
  sectorName,
  wrap,
} from './core.ts';
import { app, ui } from './state.ts';
import type { MessageIcon } from './state.ts';
import { PN, UU, WY, pA, pGeo, stamp } from './materials.ts';
import {
  MOST_CORPSES,
  burningBunkers,
  debI,
  flags,
  foot,
  hAt,
  isInView,
  nadeI,
  tankG,
  traI,
} from './world.ts';
import {
  decay,
  dismiss,
  gun,
  gunC,
  kill,
  march,
  muster,
  near,
  pose,
  recruit,
  triC,
  tripod,
} from './soldier.ts';
import type { Corpse, Role, Soldier } from './soldier.ts';
import { build, drive, shove, smoulder, tracks, wreck } from './tank.ts';
import type { Tank } from './tank.ts';
import { aircraftAt, drawDrops, isUnderParachute, layParachute } from './drop.ts';
import { drawSupply, follow, truckWrecks, wreckTruck } from './truck.ts';
import { drawGarrisons, garrisonRubble, leaveRubble } from './garrison.ts';
import { drawNests, takeCrew } from './nest.ts';
import { burn, burst, engine, explode, fallen, fly, play, rifle, tone } from './audio.ts';

// --- effects ---
const crewRole = (place: number, deployed: number): Role => {
  if (place === 0) return deployed > 0.5 ? 'crew' : 'gun';
  return place === 1 && deployed < 0.5 ? 'tri' : 'rifle';
};
const CLODS = ['#4c4640', '#8a765c', '#8a765c'];
interface Part {
  k: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  life: number;
  s0: number;
  s1: number;
  c: T.Color;
  a: number;
  r: number;
  w: number;
  n: number;
}
interface Chunk {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  s: number;
  t: number;
  r: number;
  w: number;
}
interface Tracer {
  x: number;
  y: number;
  z: number;
  X: number;
  Y: number;
  Z: number;
  t: number;
  d: number;
  w: number;
}
// What one squad looks like: men for soldiers, tank for the tank model (g is its group), sx/sy icon position on screen, tx/tz last track mark.
// Machine gun: ga heading, dep 0 carried to 1 deployed, gk seconds since the last shot, gx/gy/gz muzzle, gm and tm where gun and tripod were last carried
interface UnitView {
  fade: number;
  sx?: number;
  sy?: number;
  x: number;
  z: number;
  men?: Soldier[];
  g?: T.Group;
  tank?: Tank;
  tx: number;
  tz: number;
  ga: number;
  dep: number;
  gk: number;
  gx: number;
  gy: number;
  gz: number;
  gm: T.Matrix4;
  tm: T.Matrix4;
}
const parts: Part[] = [];
const debris: Chunk[] = [];
const tracers: Tracer[] = [];
const corpses: Corpse[] = [];
const wrecks: { g: T.Group; tank: Tank; x: number; z: number; t: number }[] = [];
const view = new Map<number, UnitView>();
const tint: Record<string, T.Color> = {};
const FL = [0, 1].map(() => ({ x: 0, y: 0, z: 0, i: 0 }));
const Rn = Math.random;
const j2 = () => Rn() - 0.5;
// kinds: 0 smoke, 1 fire, 2 flash
const part = (
  k: number,
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  vz: number,
  life: number,
  s0: number,
  s1: number,
  c: string,
  a = 1,
  dl = 0,
) => {
  if (parts.length < PN - 4)
    parts.push({
      k,
      x,
      y,
      z,
      vx,
      vy,
      vz,
      t: -dl,
      life,
      s0,
      s1,
      c: (tint[c] ??= new T.Color(c).convertSRGBToLinear()),
      a,
      r: Rn() * 6.3,
      w: j2() * 1.2,
      n: Rn() * 9,
    });
};
const chunk = (x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number) => {
  if (debris.length < 155) debris.push({ x, y, z, vx, vy, vz, s, t: 0, r: Rn() * 6, w: j2() * 16 });
};
const glow = (x: number, y: number, z: number, i: number) => {
  const f = FL[0].i < FL[1].i ? FL[0] : FL[1];
  if (i > f.i) Object.assign(f, { x, y, z, i });
};
function boom(x: number, z: number, r: number) {
  const big = r > 2.5;
  const n = big ? 1 : 0.5;
  const y = hAt(x, z);
  const wet = y < WY - 0.1;
  glow(x, y + 1.6, z, big ? 34 : 13);
  part(2, x, y + 1, z, 0, 0, 0, 0.16, 4.4 * n, 5.5 * n, '#ffc27a', 1);
  for (let i = 0; i < 13 * n; i++)
    part(
      1,
      x + j2() * r * 0.7,
      y + 0.5 + Rn() * 0.6,
      z + j2() * r * 0.7,
      j2() * 5,
      2 + Rn() * 4.5,
      j2() * 5,
      0.3 + Rn() * 0.3,
      0.5 * n + 0.2,
      1.5 * n,
      i % 3 ? '#ff7a22' : '#ffb347',
      0.9,
    );
  for (let i = 0; i < 12 * n; i++)
    part(
      0,
      x + j2() * r * 0.8,
      y + 0.5,
      z + j2() * r * 0.8,
      j2() * 3.2,
      1.6 + Rn() * 2.6,
      j2() * 3.2,
      1.9 + Rn() * 2,
      1.1 * n + 0.2,
      4.2 * n,
      wet ? '#aab4b0' : CLODS[i % 3],
      0.8,
      0.05,
    );
  for (let i = 0; i < 7 * n; i++) {
    const a = Rn() * TAU;
    part(
      0,
      x + Math.cos(a) * r * 0.6,
      y + 0.25,
      z + Math.sin(a) * r * 0.6,
      Math.cos(a) * 5,
      0.5,
      Math.sin(a) * 5,
      1.4,
      0.7,
      2.8 * n + 0.3,
      '#a08a66',
      0.6,
    );
  }
  for (let i = 0; i < 18 * n; i++)
    chunk(x + j2(), y + 0.3, z + j2(), j2() * 13, 5 + Rn() * 9, j2() * 13, 0.05 + Rn() * 0.13);
  for (let i = 0; i < 10 * n; i++)
    part(
      2,
      x,
      y + 0.6,
      z,
      j2() * 15,
      5 + Rn() * 9,
      j2() * 15,
      0.5 + Rn() * 0.5,
      0.13,
      0.04,
      '#ffa040',
      1,
    );
  if (big) stamp(0, x, z, r * 1.2, r * 1.2, Rn() * 6);
  app.shake = Math.min(1, app.shake + 0.4 * n * clamp(1.2 - hyp(x - cam.x, z - cam.z) / 40, 0, 1));
  explode(x, z, big);
  for (const v of view.values())
    for (const m of v.men || [])
      m.dk = Math.max(m.dk, clamp(1.25 - hyp(m.x - x, m.z - z) / (r * 3), 0, 1)); // men nearby duck
}
const vis = (u: Unit) => !!(!u.s || u.vis || app.mode === 'menu' || app.G.over);
// Who fires or throws next: someone up and not still working the bolt
const shooter = (men?: Soldier[]) => {
  if (!men?.length) return undefined;
  const f = men.filter((m) => m.ft > 0.75 && m.th > 0.75 && m.pr < 0.5);
  const l = f.length ? f : men;
  return l[(Rn() * l.length) | 0];
};
const nearest = (men: Soldier[], b: Pos) =>
  men.reduce(
    (k, m, i) => (hyp(m.x - b.x, m.z - b.z) < hyp(men[k].x - b.x, men[k].z - b.z) ? i : k),
    0,
  );
// What killed a man: a blast close by, otherwise the last shot at his squad
const blastAt = (x: number, z: number) => {
  for (const e of app.G.ev) if (e.k === 'boom' && hyp(e.x - x, e.z - z) < e.r + 1) return e;
  return null;
};
const shotAt = (id: number): Pos | null => {
  for (const e of app.G.ev) if (e.k === 'shot' && e.to === id) return e;
  return null;
};
const seen = new WeakSet<Proj>();
function events() {
  for (const e of app.G.ev) {
    if (e.k === 'shot') {
      const a = view.get(e.id!);
      const U0 = Sim.get(app.G, e.id!);
      if (U0 && !vis(U0)) continue;
      const { x } = e;
      const { z } = e;
      let h = e.h || 1.5;
      const X = e.X + j2() * 2;
      const Z = e.Z + j2() * 2;
      const d = Math.atan2(X - x, Z - z);
      const n = e.w === 'inf' ? 2 : 1;
      const cn = e.w === 'cannon';
      for (let i = 0; i < n; i++) {
        const m = e.w === 'inf' ? shooter(a?.men) : undefined;
        let fx = x;
        let fz = z;
        let fy: number;
        if (m) {
          m.ft = 0;
          fx = m.mx;
          fy = m.my;
          fz = m.mz;
        } else if (a?.men) {
          a.gk = 0;
          fx = a.gx;
          fy = a.gy;
          fz = a.gz;
        } else {
          const o = cn ? 4.3 : 1.8;
          if (cn || (U0 && U0.k === 'tank')) h = 2.1;
          fx += Math.sin(d) * o;
          fz += Math.cos(d) * o;
          fy = foot(fx, fz) + h;
          if (cn && a?.tank) {
            a.tank.shot = 0;
            shove(a.tank, a.tank.ta, 1);
          }
        }
        if (tracers.length < 88)
          tracers.push({
            x: fx,
            y: fy,
            z: fz,
            X,
            Y: foot(X, Z) + 0.9,
            Z,
            t: 0,
            d: hyp(X - fx, Z - fz) / (cn ? 130 : 85),
            w: cn ? 2.6 : 1,
          });
        part(2, fx, fy, fz, 0, 0, 0, 0.07, cn ? 2.6 : 0.75, cn ? 3 : 0.5, '#ffd08a', 1);
        glow(fx, fy, fz, cn ? 16 : 2.4);
        if (!cn && Rn() < 0.4)
          part(
            0,
            fx,
            fy,
            fz,
            Math.sin(d) * 1.5,
            0.5,
            Math.cos(d) * 1.5,
            0.6,
            0.12,
            0.5,
            '#a8a49a',
            0.3,
          );
        if (cn)
          for (let v = 0; v < 9; v++)
            part(
              v < 3 ? 1 : 0,
              fx,
              fy,
              fz,
              Math.sin(d) * (3 + Rn() * 6) + j2() * 2,
              0.4 + Rn(),
              Math.cos(d) * (3 + Rn() * 6) + j2() * 2,
              v < 3 ? 0.16 : 1 + Rn() * 0.6,
              0.35,
              v < 3 ? 0.8 : 1.5,
              v < 3 ? '#ff9a3a' : '#a39c8c',
              0.55,
            );
      }
      if (!cn && Rn() < 0.5) {
        const y = foot(X, Z);
        part(0, X, y + 0.15, Z, j2(), 1.8, j2(), 0.5, 0.14, 0.55, '#8d7753', 0.5);
        if (Rn() < 0.3) chunk(X, y + 0.1, Z, j2() * 3, 3, j2() * 3, 0.04);
      }
      if (cn) {
        play('cannon', x, z, 0.8);
        app.shake = Math.min(1, app.shake + 0.15);
        for (let v = 0; v < 6; v++)
          part(
            0,
            x + j2() * 3,
            hAt(x, z) + 0.3,
            z + j2() * 3,
            j2() * 2,
            0.4,
            j2() * 2,
            1,
            0.4,
            1.5,
            '#8d7753',
            0.3,
          );
      } else {
        if (e.w === 'mg')
          burst(e.s, x, z, `mg${e.id ?? `base${e.s}`}`, U0?.k === 'mg' ? 0.2 : 0.25);
        else rifle(e.s, x, z);
        if (app.mode !== 'menu' && hyp(X - cam.x, Z - cam.z) < 16)
          play('whiz', X, Z, 0.22, { gap: 1.2 + ((e.id ?? 0) % 3) });
      }
    } else if (e.k === 'boom') {
      boom(e.x, e.z, e.r);
      if (e.hit !== undefined) play('clang', e.x, e.z, 0.3, { rate: 0.6 });
      if (e.hit !== undefined)
        for (const v of view.values())
          if (v.tank && hyp(v.x - e.x, v.z - e.z) < 1) shove(v.tank, Rn() * TAU, 0.8);
      if (e.hit === 2) float('Kena belakang!', e.x, e.z);
      else if (e.hit === 1) float('Kena samping', e.x, e.z);
    } else if (e.k === 'throw') {
      const p = app.G.proj.findLast((o) => o.T - o.t < C.dt * 1.5 && !seen.has(o));
      if (p) {
        seen.add(p);
        for (const u of app.G.units)
          if (u.k === 'inf' && u.s === e.s && hyp(u.x - p.fx, u.z - p.fz) < 0.6) {
            const m = shooter(view.get(u.id)?.men);
            if (m) m.th = 0;
            break;
          }
      }
    } else if (e.k === 'die') {
      const v = view.get(e.id);
      const b = blastAt(e.x, e.z);
      const by = b || shotAt(e.id);
      for (let i = 0; i < e.n && v?.men?.length; i++) {
        const m = v.men.splice(b ? nearest(v.men, b) : (Rn() * v.men.length) | 0, 1)[0];
        corpses.push(
          kill(
            m,
            e.s,
            by,
            b ? clamp(1.35 - hyp(m.x - b.x, m.z - b.z) / (b.r * 1.6), 0.25, 1) : 0,
            true,
          ),
        );
      }
      while (corpses.length > MOST_CORPSES) corpses.shift();
      fallen(e.x, e.z);
    } else if (e.k === 'gone' && e.u === 'tank') {
      const v = view.get(e.id);
      boom(e.x, e.z, 3.4);
      play('blast', e.x, e.z, 0.7);
      if (v?.tank) {
        wreck(v.tank);
        wrecks.push({ g: v.tank.g, tank: v.tank, x: e.x, z: e.z, t: 0 });
        view.delete(e.id);
      }
    } else if (e.k === 'truckLost') {
      boom(e.x, e.z, 3);
      play('blast', e.x, e.z, 0.6);
      wreckTruck(e.s, e.x, e.z, e.a);
      announceLostTruck(e.s, e);
    } else if (e.k === 'nestLost') {
      boom(e.x, e.z, 3);
      play('blast', e.x, e.z, 0.6);
      buryCrew(e.s, e);
      announceLostNest(e.s, e);
    } else if (e.k === 'crate') {
      if (e.isByAir) {
        layParachute(e.s, e);
        play('landing', e.x, e.z, 0.4);
        announceDropLanding(e.s, e.i, e);
      } else if (!e.s)
        say(
          `Peti tiba di ${sectorName(e.i)}. Bangun garnisun dengan infanteri.`,
          e,
          false,
          'crate',
        );
      settleDust(e);
    } else if (e.k === 'dropCalled') {
      announceDrop(e.s, e.i, e);
    } else if (e.k === 'looted') {
      announceLoot(e.s, e.i, e);
    } else if (e.k === 'built') {
      announceGarrison(e.s, e.i, e);
      settleDust(e);
    } else if (e.k === 'garrisonLost') {
      boom(e.x, e.z, 2.6);
      play('blast', e.x, e.z, 0.5);
      leaveRubble(e.s, e);
      announceLostGarrison(e.s, e.i, e, e.why);
    } else if ((e.k === 'locked' || e.k === 'unlocked') && !e.s) {
      announceLock(e.k === 'locked', e.i, e);
    } else if (e.k === 'rerouted' && !e.s) {
      announceReroute(e.i);
    } else if (e.k === 'truckTurned' && !e.s) {
      say(`${sectorName(e.i)} jatuh. Truk kembali, pilih sektor lain.`, e, false, 'truck');
      tone([392, 330]);
    } else if (e.k === 'truckReady' && !e.s) {
      say('Truk pengganti siap di markas', field.headquarters[0], false, 'truck');
      tone([523]);
    } else if (e.k === 'cap' && app.mode !== 'menu') {
      announceStrongpoint(e.s, e.i);
    } else if (e.k === 'sector' && app.mode !== 'menu') {
      announceSector(e.s, e.i);
    } else if (e.k === 'open' && app.mode !== 'menu') {
      announceOpening(e.i);
    } else if (e.k === 'spawn' && !e.s && app.mode !== 'menu') {
      announceArrival(e.u, e.i);
    }
    if (e.k === 'gone' && !e.s && app.mode !== 'menu')
      say(`Kamu kehilangan ${U[e.u].n.toLowerCase()}`, e, true, e.u);
  }
  app.G.ev.length = 0;
}
const FLAG_REACH_METRES = 14;
const floats: { t: string; x: number; z: number; a: number }[] = [];
const float = (t: string, x: number, z: number) => floats.push({ t, x, z, a: 0 });
let mid = 0;
const centreOf = (sector: number): Pos => {
  const { south, north } = field.sectors[sector];
  return { x: 0, z: (south + north) / 2 };
};
function announceStrongpoint(side: Side, strongpoint: number) {
  const place = field.strongpoints[strongpoint];
  const isLastOfSector = app.G.ev.some((e) => e.k === 'sector' && e.i === place.sector);
  if (isLastOfSector) return;
  const who = side ? 'Musuh' : 'Kamu';
  say(`${who} merebut titik di ${sectorName(place.sector)}`, place, !!side);
  tone(side ? [330, 247] : [392, 523, 659]);
}
function announceSector(side: Side, sector: number) {
  const next = sector + (side ? -1 : 1);
  const name = sectorName(sector);
  const isLast = !field.sectors[next];
  const gained = app.G.attacker === side ? `: +${MINUTES_PER_SECTOR} menit` : '';
  const minePause = `${gained}. ${sectorName(next)} terbuka ${C.sectorPauseSeconds} detik lagi.`;
  const isBreakthrough = app.G.attacker !== null;
  const enemyPause = isBreakthrough
    ? `${gained}. Mundur, lalu tahan ${sectorName(next)}.`
    : `. Siapkan pertahanan di ${sectorName(next)}.`;
  if (side) say(`Musuh merebut ${name}${isLast ? '' : enemyPause}`, centreOf(sector), true);
  else say(`Kamu merebut ${name}${isLast ? '' : minePause}`, centreOf(sector));
  tone(side ? [330, 294, 247, 196] : [392, 523, 659, 784]);
}
function announceLostTruck(side: Side, at: Pos) {
  if (side) {
    say('Kamu menghancurkan truk musuh', at, false, 'truck');
    return;
  }
  say(`Trukmu hancur. Penggantinya siap ${C.truck.replaceSeconds} detik lagi.`, at, true, 'truck');
  tone([330, 247, 196]);
}
const BLAST_POWER = 0.8;
function buryCrew(side: Side, at: Pos) {
  const nest = app.G.nests.find(({ x, z }) => x === at.x && z === at.z);
  if (!nest) return;
  for (const man of takeCrew(nest.id)) corpses.push(kill(man, side, at, BLAST_POWER, false));
  while (corpses.length > MOST_CORPSES) corpses.shift();
}
function announceLostNest(side: Side, at: Pos) {
  const left = Sim.nestsOf(app.G, side).length;
  const headquarters = side ? 'markas musuh' : 'markasmu';
  const rest = left ? `Sisa ${left}.` : 'Tidak ada lagi yang tersisa.';
  say(`Senapan mesin ${headquarters} hancur. ${rest}`, at, !side, 'nest');
  tone(side ? [392, 523, 659] : [330, 247, 196]);
}
function announceDrop(side: Side, sector: number, at: Pos) {
  const seconds = C.drop.fallSeconds;
  const name = sectorName(sector);
  if (side) say(`Musuh memanggil droping ke ${name}`, at, false, 'drop');
  else say(`Droping menuju ${name}. Peti mendarat ${seconds} detik lagi.`, at, false, 'drop');
  tone(side ? [523, 392] : [440, 554, 659]);
}
function announceDropLanding(side: Side, sector: number, at: Pos) {
  const name = sectorName(sector);
  const { own } = app.G.sectors[sector];
  if (own === 0) {
    const whose = side ? 'Peti musuh' : 'Peti';
    say(`${whose} mendarat di ${name}. Bangun garnisun dengan infanteri.`, at, false, 'crate');
  } else if (!side)
    say(`Peti mendarat di ${name}. Rebut sektornya supaya petinya milikmu.`, at, false, 'crate');
}
function announceLoot(side: Side, sector: number, at: Pos) {
  const name = sectorName(sector);
  const isMine = app.G.sectors[sector].own === 0;
  if (side) say(`Musuh menjarah ${isMine ? 'petimu' : 'peti'} di ${name}`, at, isMine, 'crate');
  else say(`Kamu menjarah peti di ${name}: +${C.crate.lootSupplies} pasokan`, at, false, 'crate');
  tone(side ? [330, 247] : [523, 659, 784]);
}
function announceGarrison(side: Side, sector: number, at: Pos) {
  const name = sectorName(sector);
  const choose = app.touch ? 'Ketuk' : 'Klik';
  if (side) say(`Musuh membangun garnisun di ${name}`, at, false, 'garrison');
  else
    say(
      `Garnisunmu berdiri di ${name}. ${choose} sektornya di peta, lalu Titik kumpul.`,
      at,
      false,
      'garrison',
    );
  tone(side ? [392, 330] : [392, 523, 659]);
}
const BACK_TO_HEADQUARTERS = 'Regu baru tiba di markas.';
const sentence = (words: string) => words[0].toUpperCase() + words.slice(1);
const nameOfRefuge = (sector?: number) =>
  sector === undefined ? 'markas' : `garnisun ${sectorName(sector)}`;
const lockedRallySector = () => {
  const rally = Sim.rallyPoint(app.G, 0);
  return rally?.isLocked ? rally.sector : undefined;
};
function announceArrival(kind: Kind, sector?: number) {
  const garrison = sector === undefined ? undefined : Sim.garrisonIn(app.G, sector);
  const locked = sector === undefined ? lockedRallySector() : undefined;
  const reason = locked === undefined ? '' : `. ${sentence(nameOfRefuge(locked))} terkunci.`;
  say(`${U[kind].n} siap di ${nameOfRefuge(sector)}${reason}`, garrison ?? field.headquarters[0]);
  tone([523]);
}
let reroutedAt = -1;
function announceReroute(sector?: number) {
  const together = app.G.ev.flatMap((e) =>
    e.k === 'rerouted' && !e.s && e.i === sector ? [app.slots.indexOf(e.id) + 1] : [],
  );
  const numbers = together.join(', ');
  say(`Garnisun tujuan tertutup. Regu ${numbers} mundur ke ${nameOfRefuge(sector)}.`);
  if (reroutedAt !== app.G.t) tone([330, 294]);
  reroutedAt = app.G.t;
}
const LOST_TO: Record<GarrisonLoss, string> = {
  raid: 'dihancurkan infanteri musuh',
  shells: 'dihancurkan tank musuh',
  sector: 'hilang bersama sektornya',
};
function announceLostGarrison(side: Side, sector: number, at: Pos, why: GarrisonLoss) {
  const name = sectorName(sector);
  if (!side) {
    const wasRallyPoint = app.G.ev.some((e) => e.k === 'rallyLost' && !e.s && e.i === sector);
    const loss = `Garnisunmu di ${name} ${LOST_TO[why]}`;
    say(wasRallyPoint ? `${loss}. ${BACK_TO_HEADQUARTERS}` : loss, at, true, 'garrison');
    tone([330, 247, 196]);
  } else if (why !== 'sector') {
    say(`Kamu menghancurkan garnisun musuh di ${name}`, at, false, 'garrison');
    tone([523, 659, 784]);
  }
}
const SECONDS_BETWEEN_LOCK_NEWS = 15;
let lockedNewsAt: number[] = [];
let isLockUntold: boolean[] = [];
function announceLock(isLocked: boolean, sector: number, at: Pos) {
  const { t } = app.G;
  if (lockedNewsAt.some((earlier) => earlier > t)) {
    lockedNewsAt = [];
    isLockUntold = [];
  }
  const name = sectorName(sector);
  const isRallyPoint = Sim.rallyPoint(app.G, 0)?.sector === sector;
  if (!isLocked) {
    const news = `Garnisun di ${name} terbuka lagi`;
    if (!isLockUntold[sector])
      say(isRallyPoint ? `${news}. Regu baru tiba di sana.` : news, at, false, 'garrison');
    return;
  }
  isLockUntold[sector] = t - (lockedNewsAt[sector] ?? -Infinity) < SECONDS_BETWEEN_LOCK_NEWS;
  if (isLockUntold[sector]) return;
  lockedNewsAt[sector] = t;
  if (isRallyPoint)
    say(`Garnisun di ${name} terkunci. ${BACK_TO_HEADQUARTERS}`, at, true, 'garrison');
  else say(`Garnisun di ${name} terkunci. Usir musuh di dekatnya.`, at, false, 'garrison');
  tone([330, 294]);
}
function settleDust({ x, z }: Pos) {
  for (let i = 0; i < 8; i++)
    part(
      0,
      x + j2() * 1.6,
      hAt(x, z) + 0.2,
      z + j2() * 1.6,
      j2() * 2,
      0.5,
      j2() * 2,
      0.9,
      0.3,
      1.3,
      '#a8926c',
      0.4,
    );
}
function announceLanding(sector: number) {
  say('Musuh mendarat. Waktu mulai berjalan.', centreOf(sector));
  tone([392, 330, 392]);
}
function announceOpening(sector: number) {
  if (app.G.attacker === 1 && sector === landingSector(1)) {
    announceLanding(sector);
    return;
  }
  const isMine = app.G.sectors[sector].own === 0;
  const name = sectorName(sector);
  say(
    isMine ? `Musuh sekarang bisa merebut ${name}` : `${name} terbuka. Rebut semua titiknya.`,
    centreOf(sector),
  );
  tone([523, 392]);
}
// at: where it happened. Space moves the camera there. bad: a loss, which looks different, stays longer and goes last when there are more than three
function say(t: string, at?: Pos, bad = false, k?: MessageIcon) {
  if (at) app.alert = { x: at.x, z: at.z };
  const id = ++mid;
  ui.setState((s) => {
    const a = [...s.msgs.filter((earlier) => earlier.t !== t), { id, t, bad, k }];
    const i = a.findIndex((m) => !m.bad && m.id !== id);
    if (a.length > 3) a.splice(Math.max(0, i), 1);
    return { msgs: a };
  });
  setTimeout(
    () => ui.setState((s) => ({ msgs: s.msgs.filter((m) => m.id !== id) })),
    bad ? 6000 : 3500,
  );
}

// --- soldier positions follow their squad ---
const O = new T.Object3D();
const NEST = new T.Matrix4();
const NEST3 = new T.Matrix4();
const GRIP = new T.Vector3();
// Behind cover men keep their left-to-right order, so they do not cross.
// crew: the machine gunner kneels behind the gun once it is on the ground
function formation(u: Unit, i: number, crew = 0): [number, number] {
  if (u.cov >= 0) {
    const c = field.slots[u.cov];
    const o =
      (u.k === 'mg' ? [0, -0.95, 0.95][i] : ((i % 3) * 2 + (i > 2 ? 1 : 0) - 2.5) * 0.82) *
      (c.id % 2 ? 1 : -1);
    const b = u.k === 'mg' ? [0.55 * crew, 0.1, 0.1][i] : 0.1 * (i % 2);
    return [Math.cos(c.a) * o + c.nx * b, Math.sin(c.a) * o + c.nz * b];
  }
  if (u.k === 'mg') {
    const [r, f] = [
      [0, -0.55 * crew],
      [-0.85, -0.35],
      [0.85, -0.35],
    ][i];
    return [Math.cos(u.a) * r + Math.sin(u.a) * f, -Math.sin(u.a) * r + Math.cos(u.a) * f];
  }
  const r = ((i % 3) - 1) * 1.25 + (i > 2 ? 0.4 : 0) + Math.sin(i * 5.3 + u.id) * 0.16;
  const f = (i > 2 ? -0.8 : 0.65) + Math.cos(i * 3.7 + u.id) * 0.2;
  return [Math.cos(u.a) * r + Math.sin(u.a) * f, -Math.sin(u.a) * r + Math.cos(u.a) * f];
}
const armour: Tank[] = [];
const TRUCK_ENGINE_PITCH = 1.45;
const DUST_PUFFS_PER_SECOND = 12;
const SMOKING_BELOW_HEALTH = 0.5;
function moveTruck(truck: Truck, dt: number, betweenSteps: number) {
  const { x, z, heading, speed, isShown } = follow(truck, betweenSteps, dt);
  if (!isShown || !Sim.isOnTheRoad(truck)) return;
  engine(truck.id, x, z, speed > 1, TRUCK_ENGINE_PITCH);
  const behindX = x - Math.sin(heading) * 2.4;
  const behindZ = z - Math.cos(heading) * 2.4;
  const y = hAt(x, z);
  if (speed > 1 && Rn() < dt * DUST_PUFFS_PER_SECOND)
    part(
      0,
      behindX + j2() * 1.6,
      y + 0.25,
      behindZ + j2() * 1.6,
      0,
      0.6,
      0,
      1.3,
      0.45,
      1.9,
      '#a8926c',
      0.4,
    );
  if (truck.hp < C.truck.hp * SMOKING_BELOW_HEALTH && Rn() < dt * 9)
    part(0, x, y + 1.9, z, 0.4, 2, 0, 1.6, 0.4, 1.9, '#3a3632', 0.7);
}
const openedParachutes = new Set<number>();
function playDropSounds() {
  for (const drop of app.G.drops) {
    const { x, z } = aircraftAt(drop, drop.landsIn);
    fly(drop.id, x, z);
    if (!isUnderParachute(drop) || openedParachutes.has(drop.id)) continue;
    openedParachutes.add(drop.id);
    play('parachute', drop.x, drop.z, 0.3);
  }
  if (!app.G.drops.length) openedParachutes.clear();
}
const NEST_FIRE_SECONDS = 26;
const SMOKE_PUFFS_PER_SECOND = 9;
const RUIN_PUFFS_PER_SECOND = 2;
const NEST_REACH_METRES = 8;
function smokeOverNest({ x, z, hp }: Nest, dt: number) {
  const y = hAt(x, z);
  const isDamaged = hp < C.nest.hp * SMOKING_BELOW_HEALTH;
  if (!isDamaged || !isInView(x, y, z, NEST_REACH_METRES)) return;
  const puffsPerSecond = hp > 0 ? SMOKE_PUFFS_PER_SECOND : RUIN_PUFFS_PER_SECOND;
  if (Rn() < dt * puffsPerSecond)
    part(0, x + j2() * 1.4, y + 0.8, z + j2() * 1.4, 0.5, 1.7, 0, 2.2, 0.5, 2.1, '#3a3632', 0.6);
}
const BUNKER_FIRES = [
  { ...burningBunkers[0], height: 3.6, spread: 1.6, strength: 1.25 },
  { ...burningBunkers[1], height: 3.3, spread: 1.4, strength: 1 },
];
function world(dt: number, al: number, now: number) {
  const live = new Set();
  muster();
  armour.length = 0;
  for (const u of app.G.units) {
    live.add(u.id);
    let v = view.get(u.id)!;
    const x = lerp(u.px, u.x, al);
    const z = lerp(u.pz, u.z, al);
    const show = vis(u);
    if (!v) {
      v = {
        fade: 0,
        sx: undefined,
        x,
        z,
        tx: x,
        tz: z,
        ga: u.a,
        dep: u.set > 0 ? 1 : 0,
        gk: 9,
        gx: x,
        gy: foot(x, z) + 1.2,
        gz: z,
        gm: new T.Matrix4(),
        tm: new T.Matrix4(),
      };
      view.set(u.id, v);
      if (u.k === 'tank') {
        v.tank = build(u.s, x, z, u.a, u.ta);
        v.g = v.tank.g;
      } else
        v.men = Array.from({ length: Sim.men(u) }, (_, i) => {
          const [a, b] = formation(u, i);
          return recruit(i, x + a, z + b, u.a);
        });
    }
    v.x = x;
    v.z = z;
    if (v.tank) {
      const t = v.tank;
      const was = t.sp;
      t.g.visible = show;
      drive(t, x, z, u.a, u.ta, dt);
      armour.push(t);
      const s = Math.sin(t.a);
      const c = Math.cos(t.a);
      const mv = hyp(u.x - u.px, u.z - u.pz) > 0.05;
      const gas = clamp(((t.sp - was) / (dt || 1)) * 0.12, 0, 1);
      if (show) engine(u.id, x, z, mv);
      if (hyp(x - v.tx, z - v.tz) > 0.7) {
        for (const k of [-1, 1]) stamp(1, x + c * 1.32 * k, z - s * 1.32 * k, 0.32, 0.5, t.a);
        v.tx = x;
        v.tz = z;
      }
      if (show && mv && Rn() < dt * 16)
        part(
          0,
          x - s * 2.6 + j2() * 2,
          hAt(x, z) + 0.3,
          z - c * 2.6 + j2() * 2,
          0,
          0.7,
          0,
          1.5,
          0.6,
          2.4,
          '#a8926c',
          0.5,
        );
      if (show && Rn() < dt * (6 + gas * 26))
        part(
          0,
          x - s * 2.7 - c * 0.9,
          t.y! + 1.35,
          z - c * 2.7 + s * 0.9,
          -s * (0.8 + gas),
          0.8 + gas,
          -c * (0.8 + gas),
          0.9,
          0.12,
          0.55 + gas * 0.7,
          '#4a4744',
          0.3 + gas * 0.3,
        );
      if (show && u.hp < U.tank.hp * 0.45 && Rn() < dt * 10)
        part(0, x, t.y! + 2.4, z, 0.4, 2.2, 0, 1.8, 0.6, 2.4, '#3a3632', 0.8);
      continue;
    }
    const men = v.men!;
    const go = u.st === 'move' || u.st === 'retreat';
    const pinned = u.sup >= C.prone && u.st !== 'retreat';
    const f = u.tgt ? Sim.target(app.G, u.tgt) : undefined;
    const aimed = !!f && u.st !== 'retreat';
    const y = hAt(x, z);
    const dist = f ? hyp(f.x - x, f.z - z) : 1;
    const pitch = f ? clamp((hAt(f.x, f.z) - y) / dist, -0.3, 0.3) : 0;
    // The sim moves in steps; its speed feeds the men so they keep up instead of lagging behind
    const ux = (u.x - u.px) / C.dt;
    const uz = (u.z - u.pz) / C.dt;
    const max = (u.st === 'retreat' ? 10.5 : 7.4) * (pinned ? 0.45 : 1);
    men.sort((a, b) => a.i - b.i);
    if (men.length < Sim.men(u))
      for (let i = 0; i < U[u.k].men && men.length < Sim.men(u); i++)
        if (!men.some((m) => m.i === i)) men.push(recruit(i, x, z, u.a));
    // machine gun on the ground: tripod, gun and the place of its handles
    const mg = u.k === 'mg';
    if (mg) {
      v.dep = near(v.dep, go ? 0 : 1, go ? 9 : 4.5, dt);
      v.gk += dt;
      v.ga +=
        wrap((aimed && !go ? Math.atan2(f.x - x, f.z - z) : u.a) - v.ga) * (1 - Math.exp(-7 * dt));
      const c = u.cov >= 0 ? field.slots[u.cov] : null;
      const s = Math.sin(v.ga);
      const k = Math.cos(v.ga);
      const gx = x + (c ? -c.nx * 0.4 : Math.sin(u.a) * 0.4);
      const gz = z + (c ? -c.nz * 0.4 : Math.cos(u.a) * 0.4);
      const gy = foot(gx, gz) + (c ? 0.4 : 0);
      const kick = v.gk < 0.12 ? 0.045 * (1 - v.gk / 0.12) : 0;
      O.scale.setScalar(1.3);
      O.rotation.set(0, u.a, 0, 'YXZ');
      O.position.set(gx, gy, gz);
      O.updateMatrix();
      NEST3.copy(O.matrix);
      O.rotation.set(-pitch - kick * 0.25, v.ga, 0, 'YXZ');
      O.position.set(gx - s * kick, gy + 0.83 + kick * 0.15, gz - k * kick);
      O.updateMatrix();
      NEST.copy(O.matrix);
      GRIP.set(0, -0.04, -0.44).applyMatrix4(NEST);
      v.gx = gx + s * 1.75;
      v.gz = gz + k * 1.75;
      v.gy = gy + 0.87 + pitch * 1.75;
    }
    for (const m of men) {
      const role = mg ? crewRole(men.indexOf(m), v.dep) : 'rifle';
      const crew = role === 'crew';
      const [ox, oz] = formation(u, m.i, crew ? 1 : 0);
      const step = Math.floor(m.ph * 2);
      let aim: number | null = null;
      if (aimed && role !== 'gun' && role !== 'tri')
        aim = crew ? v.ga : Math.atan2(f.x - m.x, f.z - m.z);
      const cover = u.cov >= 0 && !go;
      let face = u.a + Math.sin(m.i * 7 + u.id) * (aimed || go ? 0.08 : 0.4);
      if (crew) face = v.ga;
      else if (aim !== null && (u.k === 'inf' || cover)) face = aim;
      // In the open the front rank kneels and the rear rank fires over it. Behind cover men take turns to shoot; under fire they stay down
      const turn = cover && u.k === 'inf' && Math.sin(now / 900 + m.sd * 40) < (aimed ? -0.55 : -1);
      const hide = cover && !crew && (pinned ? m.ft > 0.9 : turn && m.ft > 0.9);
      march(
        m,
        {
          tx: x + ox,
          tz: z + oz,
          ux,
          uz,
          max,
          face,
          aim,
          hip: !go || u.st === 'move',
          kneel: cover || (!go && (mg || (m.i < 3 && (aimed || m.idle > 1.2 + m.sd * 2)))),
          hide,
          prone: pinned && !cover,
        },
        dt,
      );
      if (!show) continue;
      pose(m, u.s, now, role, pitch, crew ? GRIP : null);
      if (Math.floor(m.ph * 2) !== step && hyp(m.vx, m.vz) > 2.4 && Rn() < 0.45) {
        const h = hAt(m.x, m.z);
        const w = h < WY;
        part(
          0,
          m.x + j2() * 0.2,
          Math.max(h, WY) + 0.08,
          m.z + j2() * 0.2,
          j2() * 0.6 - m.vx * 0.1,
          w ? 1.6 : 0.45,
          j2() * 0.6 - m.vz * 0.1,
          0.6,
          0.1,
          0.5,
          w ? '#c9d4d2' : '#9a8560',
          0.32,
        );
      }
    }
    // Deploying lowers the gun from where it was last carried; packing up lifts it onto the shoulder
    if (mg && show && men.length) {
      const up = v.dep < 0.5;
      if (up) {
        v.gm.copy(gunC);
        if (men[1]) v.tm.copy(triC);
      }
      const lifted = go ? v.dep * 2 : 0;
      const settled = go ? 1 : v.dep * 2 - 1;
      const q = clamp(up ? lifted : settled, 0, 1);
      const e = v.gm.elements[0] === 1 ? 1 : q; // never carried yet: identity
      gun(v.gm, NEST, e);
      if (men[1] || !up) tripod(v.tm, NEST3, e);
    }
  }
  for (const [id, v] of view)
    if (!live.has(id)) {
      if (v.g) tankG.remove(v.g);
      view.delete(id);
    }
  for (let i = corpses.length; i--;) if (!decay(corpses[i], dt)) corpses.splice(i, 1);
  const fire = (x: number, y: number, z: number, r: number, k: number) => {
    burn(x, z, k);
    if (Rn() < dt * 13 * k)
      part(
        1,
        x + j2() * r,
        y,
        z + j2() * r,
        0.3,
        2 + Rn() * 1.6,
        0,
        0.6 + Rn() * 0.4,
        1.15 * k,
        0.4,
        Rn() < 0.3 ? '#ffb347' : '#ff6a1c',
        0.8,
      );
    if (Rn() < dt * 5 * k)
      part(0, x + j2() * r, y + 1.4, z + j2() * r, 1.1, 2.8, 0.2, 5, 1.2, 5.2 * k, '#3a3632', 0.8);
    if (Rn() < dt * 4 * k)
      part(
        2,
        x + j2() * r,
        y + 1,
        z + j2() * r,
        j2() * 2 + 0.8,
        3 + Rn() * 2,
        j2() * 2,
        1.4,
        0.09,
        0.03,
        '#ff9030',
        1,
      );
  };
  for (let i = wrecks.length; i--;) {
    const w = wrecks[i];
    w.t += dt;
    smoulder(w.tank, dt);
    armour.push(w.tank);
    fire(w.x, hAt(w.x, w.z) + 1.9, w.z, 1.2, clamp(1.3 - w.t / 26, 0.2, 1));
    if (w.t > 26) {
      tankG.remove(w.g);
      wrecks.splice(i, 1);
    }
  }
  for (const { sceneryX, sceneryZ, height, spread, strength } of BUNKER_FIRES) {
    const x = sceneryX * UU.uTurn.value;
    const z = sceneryZ * UU.uTurn.value;
    fire(x, hAt(x, z) + height, z, spread, strength);
  }
  for (const { x, z, seconds } of truckWrecks)
    fire(x, hAt(x, z) + 1.4, z, 1, clamp(1.1 - seconds / 26, 0.2, 1));
  for (const { x, z, seconds } of garrisonRubble)
    fire(x, hAt(x, z) + 0.7, z, 1.2, clamp(0.8 - seconds / 32, 0.1, 0.8));
  if (app.mode !== 'menu') {
    for (const truck of app.G.trucks) moveTruck(truck, dt, al);
    playDropSounds();
    for (const nest of app.G.nests) {
      smokeOverNest(nest, dt);
      const secondsBurning = app.G.t - nest.hit;
      if (nest.hp <= 0 && secondsBurning < NEST_FIRE_SECONDS)
        fire(
          nest.x,
          hAt(nest.x, nest.z) + 0.8,
          nest.z,
          1,
          clamp(1 - secondsBurning / NEST_FIRE_SECONDS, 0.2, 1),
        );
    }
  }
  drawDrops(dt, al);
  drawSupply(dt);
  drawGarrisons(dt);
  drawNests(dt, now);
  dismiss();
  tracks(armour);
  let n = 0;
  const [aP, aC, aR] = pA.map((a) => a.array as Float32Array);
  for (let i = parts.length; i--;) {
    parts[i].t += dt;
    if (parts[i].t > parts[i].life) parts.splice(i, 1);
  }
  for (const h of [0, 1])
    for (const p of parts) {
      if (p.t < 0 || p.k > 0 !== h > 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const dr = Math.exp(-dt * (p.k ? 0.6 : 1.9));
      p.vx *= dr;
      p.vz *= dr;
      if (p.k === 2 && p.s0 < 0.2) p.vy -= 11 * dt;
      else p.vy *= Math.exp(-dt * 0.9);
      p.r += p.w * dt;
      const k = p.t / p.life;
      const o = n++ * 4;
      aP[o] = p.x;
      aP[o + 1] = p.y;
      aP[o + 2] = p.z;
      aP[o + 3] = lerp(p.s0, p.s1, Math.sqrt(k));
      aC[o] = p.c.r;
      aC[o + 1] = p.c.g;
      aC[o + 2] = p.c.b;
      aC[o + 3] = p.a * (p.k === 0 ? Math.min(1, k * 9) * (1 - k) * (1.5 - k * 0.5) : 1 - k * k);
      aR[o] = p.r;
      aR[o + 1] = p.k;
      aR[o + 2] = p.n;
    }
  pGeo.instanceCount = n;
  pA.forEach((a) => {
    a.needsUpdate = true;
  });
  n = 0;
  for (let i = debris.length; i--;) {
    const p = debris[i];
    p.t += dt;
    if (p.t > 2.6) {
      debris.splice(i, 1);
      continue;
    }
    p.vy -= 19 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    const y = hAt(p.x, p.z) + p.s * 0.4;
    if (p.y < y) {
      p.y = y;
      p.vy *= -0.28;
      p.vx *= 0.5;
      p.vz *= 0.5;
      p.w *= 0.5;
    }
    p.r += p.w * dt;
    O.position.set(p.x, p.y, p.z);
    O.rotation.set(p.r, p.r * 1.7, 0);
    O.scale.setScalar(p.s * clamp((2.6 - p.t) * 3, 0.01, 1));
    O.updateMatrix();
    debI.setMatrixAt(n++, O.matrix);
  }
  debI.count = n;
  debI.instanceMatrix.needsUpdate = true;
  n = 0;
  for (let i = tracers.length; i--;) {
    const t = tracers[i];
    t.t += dt;
    const k = t.t / t.d;
    if (k >= 1) {
      tracers.splice(i, 1);
      continue;
    }
    O.position.set(lerp(t.x, t.X, k), lerp(t.y, t.Y, k), lerp(t.z, t.Z, k));
    O.rotation.set(0, Math.atan2(t.X - t.x, t.Z - t.z), 0);
    O.scale.set(t.w, t.w, 2.1);
    O.updateMatrix();
    traI.setMatrixAt(n++, O.matrix);
  }
  traI.count = n;
  traI.instanceMatrix.needsUpdate = true;
  n = 0;
  for (const p of app.G.proj) {
    if (n >= 16) break;
    const k = 1 - p.t / p.T;
    O.position.set(
      lerp(p.fx, p.x, k),
      lerp(foot(p.fx, p.fz) + 1.6, hAt(p.x, p.z) + 0.2, k) + Math.sin(k * Math.PI) * 4,
      lerp(p.fz, p.z, k),
    );
    O.rotation.set(k * 14, 0, k * 6);
    O.scale.setScalar(1.6);
    O.updateMatrix();
    nadeI.setMatrixAt(n++, O.matrix);
  }
  nadeI.count = n;
  nadeI.instanceMatrix.needsUpdate = true;
  FL.forEach((f, i) => {
    UU.uFl.value[i].set(f.x, f.y, f.z, f.i);
    f.i *= Math.exp(-dt * 13);
    if (f.i < 0.05) f.i = 0;
  });
  flags.forEach((f, i) => {
    const pole = f.parent!.position;
    if (!isInView(pole.x, pole.y, pole.z, FLAG_REACH_METRES)) return;
    const p = app.G.pt[i];
    f.material.color.set(p.own < 0 ? '#c9c3b0' : SC[p.own]).convertSRGBToLinear();
    const lowered = p.by >= 0 ? p.p * 3.6 : 0;
    const y = p.own < 0 ? 2.4 + p.p * 1.6 : 6.25 - lowered;
    f.position.y = lerp(f.position.y || y, y, Math.min(1, dt * 5));
    f.rotation.y = 0.28 + Math.sin(now / 2300 + i) * 0.12;
    const a = f.geometry.attributes.position;
    const o = f.userData.p;
    for (let k = 0; k < a.count; k++) {
      const x = o[k * 3];
      const s = x / 2.3;
      a.setXYZ(
        k,
        x - s * s * 0.12,
        o[k * 3 + 1] - s * s * 0.16,
        Math.sin(x * 2.9 - now / 190 + o[k * 3 + 1] * 0.8 + i) * 0.2 * s,
      );
    }
    a.needsUpdate = true;
    f.geometry.computeVertexNormals();
  });
}

export {
  nameOfRefuge,
  centreOf,
  j2,
  view,
  vis,
  floats,
  float,
  say,
  wrecks,
  parts,
  debris,
  tracers,
  corpses,
  events,
  world,
};
