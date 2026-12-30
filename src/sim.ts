import { FIRST_MAP, MAPS } from './maps.ts';
import type { BattleMap, Pos } from './maps.ts';

export type { Pos } from './maps.ts';
// ===== TYPES =====
export type Kind = 'inf' | 'mg' | 'tank';
export type Diff = 'easy' | 'normal' | 'hard';
export type Side = number; // 0 player (blue, south), 1 AI (red, north)
export type XZ = [x: number, z: number];
export interface UnitCfg {
  n: string;
  cost: number;
  men: number;
  hp: number;
  sp: number;
  rng: number;
  see: number;
  build: number;
  r: number;
  dps?: number;
  arc?: number;
  set?: number;
}
export interface Bot {
  think: number;
  skill: number;
}
export interface Slot extends Pos {
  id: number;
  nx: number;
  nz: number;
  a: number;
}
export interface Strongpoint extends Pos {
  sector: number;
}
export interface Battlefield extends BattleMap {
  id: string;
  strongpoints: Strongpoint[];
  halfWidth: number;
  halfDepth: number;
  slots: Slot[];
  walkGrid: Record<Kind, Uint8Array>;
}
export interface Unit extends Pos {
  id: number;
  s: Side;
  k: Kind;
  px: number;
  pz: number;
  a: number;
  ta: number;
  hp: number;
  sup: number;
  path: XZ[];
  cov: number;
  goal: number;
  st: 'idle' | 'move' | 'retreat';
  set: number;
  focus: number;
  tgt: number;
  cd: number;
  cx: number;
  gcd: number;
  acd: number;
  hit: number;
  sh: number;
  vis: number;
  think: number;
  want: XZ | null;
  pt: number;
  fire?: number;
  rp?: number;
  turn?: number;
  am?: XZ; // attack-move target, absent without that order
}
interface Flight extends Pos {
  t: number;
  T: number;
  fx: number;
  fz: number;
}
export type Proj = Flight & ({ k: 'gren'; s: Side } | { k: 'at'; id: number; f: Pos });
export type Weapon = 'inf' | 'mg' | 'cannon';
export type Ev =
  | {
      k: 'shot';
      s: Side;
      id?: number;
      to?: number;
      w: Weapon;
      x: number;
      z: number;
      X: number;
      Z: number;
      h?: number;
    }
  | { k: 'boom'; x: number; z: number; r: number; hit?: number }
  | { k: 'die'; id: number; s: Side; x: number; z: number; n: number }
  | { k: 'gone'; id: number; s: Side; u: Kind; x: number; z: number; a: number }
  | { k: 'spawn'; s: Side; u: Kind }
  | { k: 'cap'; s: Side; i: number }
  | { k: 'sector'; s: Side; i: number }
  | { k: 'open'; i: number }
  | { k: 'throw'; s: Side };
export interface Point {
  own: number;
  by: number;
  p: number;
  con?: boolean;
}
export interface SectorState {
  own: number;
  opensAt: number;
}
export type CaptureBlock =
  { why: 'behindFront'; takeFirst: number } | { why: 'notYetOpen'; secondsLeft: number };
export interface SideState {
  sup: number;
  q: { k: Kind; t: number }[];
  kill: number;
  lost: number;
  cap: number;
  ai: number;
}
export interface FrontMark {
  t: number;
  own: number[];
}
export interface Match {
  v: 6;
  map: string;
  rng: number;
  t: number;
  diff: Diff;
  hold: number;
  ids: number;
  units: Unit[];
  proj: Proj[];
  ev: Ev[];
  over: { win: Side | null; t: number } | null;
  left: number;
  pt: Point[];
  sectors: SectorState[];
  front: FrontMark[];
  sd: SideState[];
}
interface BotPriorities {
  footRetreatHealth: number;
  tankRetreatHealth: number;
  enemyNearMetres: number;
  enemyInSightMetres: number;
  attack: number;
  regainStrongpoint: number;
  nobodyAttacks: number;
  undoEnemyGain: number;
  guard: number;
  underThreat: number;
  lastStrongpoint: number;
  quietInOurSector: number;
  quietAndGuarded: number;
  quietInEnemySector: number;
  machineGunOnGuard: number;
  sameTarget: number;
  perMetre: number;
  chance: number;
  attackers: number;
  mostGuards: number;
  crowd: number;
  overcrowd: number;
  infantryPerEnemy: number;
  tankPerEnemy: number;
}
interface Config {
  dt: number;
  matchSeconds: number;
  sectorPauseSeconds: number;
  capTime: number;
  capR: number;
  popMax: number;
  start: number;
  income: number;
  perSector: number;
  U: Record<Kind, UnitCfg>;
  gren: { rng: number; fly: number; r: number; dmg: number; cd: number };
  at: { rng: number; cd: number; dmg: number[] };
  shell: { cd: number; r: number; dmg: number; tank: number[] };
  prone: number;
  pin: number;
  diff: Record<Diff, Bot & { n: string; inc: number }>;
  bot: BotPriorities;
}

// ===== DATA: all balance numbers =====
const CFG: Config = {
  dt: 0.05,
  matchSeconds: 1200,
  sectorPauseSeconds: 45,
  capTime: 12,
  capR: 6,
  popMax: 8,
  start: 150,
  income: 3.2,
  perSector: 0.3,
  U: {
    inf: {
      n: 'Infanteri',
      cost: 100,
      men: 6,
      hp: 126,
      sp: 5.2,
      rng: 21,
      see: 28,
      dps: 10.5,
      build: 5,
      r: 1.5,
    },
    mg: {
      n: 'Senapan mesin',
      cost: 130,
      men: 3,
      hp: 63,
      sp: 4.2,
      rng: 27,
      see: 29,
      dps: 13,
      arc: 0.85,
      set: 2.5,
      build: 7,
      r: 1.4,
    },
    tank: { n: 'Tank', cost: 300, men: 1, hp: 420, sp: 6, rng: 23, see: 24, build: 12, r: 2.4 },
  },
  gren: { rng: 15, fly: 1.3, r: 3.6, dmg: 52, cd: 22 },
  at: { rng: 10, cd: 5.5, dmg: [65, 105, 190] }, // automatic anti-tank grenade: front, side, rear
  shell: { cd: 3.2, r: 3.2, dmg: 36, tank: [80, 125, 180] },
  prone: 45,
  pin: 90,
  diff: {
    easy: { n: 'Mudah', inc: 0.48, think: 5.2, skill: 0.1 },
    normal: { n: 'Normal', inc: 0.79, think: 2.8, skill: 0.4 },
    hard: { n: 'Sulit', inc: 0.96, think: 1.35, skill: 0.8 },
  },
  bot: {
    footRetreatHealth: 0.75,
    tankRetreatHealth: 0.4,
    enemyNearMetres: 14,
    enemyInSightMetres: 36,
    attack: 3,
    regainStrongpoint: 7,
    nobodyAttacks: 2,
    undoEnemyGain: 3,
    guard: 7,
    underThreat: 4,
    lastStrongpoint: 6,
    quietInOurSector: -2,
    quietAndGuarded: -6,
    quietInEnemySector: -8,
    machineGunOnGuard: 3,
    sameTarget: 3,
    perMetre: -0.08,
    chance: 1.2,
    attackers: 2,
    mostGuards: 3,
    crowd: -2,
    overcrowd: -4,
    infantryPerEnemy: -0.4,
    tankPerEnemy: 1.2,
  },
};

// ===== SIM: pure logic, no DOM. State G is plain JSON =====
const Sim = (() => {
  const C = CFG;
  const { U } = C;
  const hyp = Math.hypot;
  const clamp = (v: number, a: number, b: number) => {
    if (v < a) return a;
    return v > b ? b : v;
  };
  const wrap = (a: number) => {
    let wrapped = a;
    while (wrapped > Math.PI) wrapped -= 2 * Math.PI;
    while (wrapped < -Math.PI) wrapped += 2 * Math.PI;
    return wrapped;
  };
  const D = (a: Pos, b: Pos) => hyp(a.x - b.x, a.z - b.z);
  const ang = (a: Pos, b: Pos) => Math.atan2(b.x - a.x, b.z - a.z);
  const rnd = (G: Match) => {
    G.rng = (G.rng + 0x6d2b79f5) | 0;
    let t = G.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const slotsOf = ({ cover }: BattleMap) =>
    cover.flatMap(([x, z, a], i): Slot[] =>
      [1, -1].map((s) => {
        const nx = -Math.sin(a) * s;
        const nz = Math.cos(a) * s;
        return { id: i * 2 + (s < 0 ? 1 : 0), x: x + nx * 1.25, z: z + nz * 1.25, nx, nz, a };
      }),
    );
  function gridOf({ width, depth, obstacles }: BattleMap, pad: number) {
    const g = new Uint8Array(width * depth);
    for (let j = 0; j < depth; j++)
      for (let i = 0; i < width; i++) {
        const x = i + 0.5 - width / 2;
        const z = j + 0.5 - depth / 2;
        if (
          Math.abs(x) > width / 2 - 1.5 ||
          Math.abs(z) > depth / 2 - 2 ||
          obstacles.some((o) => Math.abs(x - o.x) < o.w + pad && Math.abs(z - o.z) < o.d + pad)
        )
          g[i + j * width] = 1;
      }
    return g;
  }
  function build(id: string): Battlefield {
    const map = MAPS[id];
    if (!map) throw new Error(`Unknown map: ${id}`);
    const onFoot = gridOf(map, 0.7);
    return {
      ...map,
      id,
      strongpoints: map.sectors.flatMap(({ strongpoints }, sector) =>
        strongpoints.map((strongpoint) => ({ ...strongpoint, sector })),
      ),
      halfWidth: map.width / 2,
      halfDepth: map.depth / 2,
      slots: slotsOf(map),
      walkGrid: { inf: onFoot, mg: onFoot, tank: gridOf(map, 1.7) },
    };
  }
  const built = new Map<string, Battlefield>();
  function field(id: string) {
    let known = built.get(id);
    if (!known) {
      known = build(id);
      built.set(id, known);
    }
    return known;
  }
  const fieldOf = (G: Match) => field(G.map);

  const cellAt = (battlefield: Battlefield, x: number, z: number) =>
    clamp(Math.floor(x + battlefield.halfWidth), 0, battlefield.width - 1) +
    clamp(Math.floor(z + battlefield.halfDepth), 0, battlefield.depth - 1) * battlefield.width;
  const free = (battlefield: Battlefield, k: Kind, x: number, z: number) =>
    !battlefield.walkGrid[k][cellAt(battlefield, x, z)];
  function clear(
    battlefield: Battlefield,
    k: Kind,
    x0: number,
    z0: number,
    x1: number,
    z1: number,
  ) {
    const n = Math.ceil(hyp(x1 - x0, z1 - z0) / 0.5);
    for (let i = 1; i <= n; i++)
      if (!free(battlefield, k, x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n)) return false;
    return true;
  }
  function nearFree(battlefield: Battlefield, kind: Kind, wantedX: number, wantedZ: number): XZ {
    const { halfWidth, halfDepth } = battlefield;
    const x = clamp(wantedX, -halfWidth + 2, halfWidth - 2);
    const z = clamp(wantedZ, -halfDepth + 3, halfDepth - 3);
    if (free(battlefield, kind, x, z)) return [x, z];
    for (let r = 1; r < 9; r += 0.7)
      for (let k = 0; k < 12; k++) {
        const a = k * 0.5236;
        const u = x + Math.sin(a) * r;
        const v = z + Math.cos(a) * r;
        if (
          Math.abs(u) < halfWidth - 1.6 &&
          Math.abs(v) < halfDepth - 2.1 &&
          free(battlefield, kind, u, v)
        )
          return [u, v];
      }
    return [x, z];
  }
  function path(
    battlefield: Battlefield,
    kind: Kind,
    x0: number,
    z0: number,
    wantedX: number,
    wantedZ: number,
  ): XZ[] {
    const g = battlefield.walkGrid[kind];
    const { width: W, depth, halfWidth, halfDepth } = battlefield;
    const N = W * depth;
    const [x1, z1] = nearFree(battlefield, kind, wantedX, wantedZ);
    if (clear(battlefield, kind, x0, z0, x1, z1)) return [[x1, z1]];
    const s = cellAt(battlefield, ...nearFree(battlefield, kind, x0, z0));
    const e = cellAt(battlefield, x1, z1);
    const ex = e % W;
    const ez = (e / W) | 0;
    const cost = new Float32Array(N).fill(1e9);
    const from = new Int32Array(N).fill(-1);
    const heap: [cost: number, cell: number][] = [[0, s]];
    cost[s] = 0;
    const push = (v: [number, number]) => {
      let i = heap.push(v) - 1;
      while (i) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const t = heap[0];
      const l = heap.pop()!;
      if (heap.length) {
        heap[0] = l;
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[i][0] <= heap[c][0]) break;
          [heap[c], heap[i]] = [heap[i], heap[c]];
          i = c;
        }
      }
      return t;
    };
    while (heap.length) {
      const [, c] = pop();
      if (c === e) break;
      const cx = c % W;
      const cz = (c / W) | 0;
      for (let dz = -1; dz < 2; dz++)
        for (let dx = -1; dx < 2; dx++) {
          const nx = cx + dx;
          const nz = cz + dz;
          const n = nx + nz * W;
          if (
            (!dx && !dz) ||
            nx < 0 ||
            nz < 0 ||
            nx >= W ||
            nz >= depth ||
            g[n] ||
            (dx && dz && (g[cx + dx + cz * W] || g[cx + nz * W]))
          )
            continue;
          const w = cost[c] + (dx && dz ? 1.414 : 1);
          if (w < cost[n]) {
            cost[n] = w;
            from[n] = c;
            push([w + hyp(nx - ex, nz - ez), n]);
          }
        }
    }
    if (from[e] < 0) return [[x1, z1]];
    const pts: XZ[] = [[x1, z1]];
    for (let c = from[e]; c !== s && c >= 0; c = from[c])
      pts.push([(c % W) + 0.5 - halfWidth, ((c / W) | 0) + 0.5 - halfDepth]);
    pts.reverse();
    const out: XZ[] = [];
    let px = x0;
    let pz = z0;
    for (let i = 0; i < pts.length;) {
      let j = pts.length - 1;
      while (j > i && !clear(battlefield, kind, px, pz, ...pts[j])) j--;
      out.push(pts[j]);
      [px, pz] = pts[j];
      i = j + 1;
    }
    return out;
  }
  function los(G: Match, a: Pos, b: Pos) {
    for (const o of fieldOf(G).obstacles) {
      if (o.k === 'wreck') continue;
      let t0 = 0;
      let t1 = 1;
      let ok = true;
      for (const [p, q, c, h] of [
        [a.x, b.x, o.x, o.w - 0.2],
        [a.z, b.z, o.z, o.d - 0.2],
      ]) {
        const d = q - p;
        if (Math.abs(d) < 1e-6) {
          if (Math.abs(p - c) > h) {
            ok = false;
            break;
          }
          continue;
        }
        let u = (c - h - p) / d;
        let v = (c + h - p) / d;
        if (u > v) [u, v] = [v, u];
        t0 = Math.max(t0, u);
        t1 = Math.min(t1, v);
        if (t0 > t1) {
          ok = false;
          break;
        }
      }
      if (ok) return false;
    }
    return true;
  }

  const NOBODY = -1;
  function firstOwner(map: string, sector: number) {
    const middle = (field(map).sectors.length - 1) / 2;
    if (sector === middle) return NOBODY;
    return sector < middle ? 0 : 1;
  }
  const forward = (s: Side) => (s ? -1 : 1);
  const held = (G: Match, s: Side) => G.sectors.filter(({ own }) => own === s).length;
  const canAdvanceInto = (G: Match, s: Side, sector: number) =>
    G.sectors[sector].own !== s && G.sectors[sector - forward(s)]?.own === s;
  const touchesFront = (G: Match, sector: number) =>
    canAdvanceInto(G, 0, sector) || canAdvanceInto(G, 1, sector);
  const isOpen = (G: Match, sector: number) =>
    touchesFront(G, sector) && G.t >= G.sectors[sector].opensAt;
  function captureBlock(G: Match, s: Side, strongpoint: number): CaptureBlock | null {
    const { sector } = fieldOf(G).strongpoints[strongpoint];
    if (G.sectors[sector].own === s || isOpen(G, sector)) return null;
    if (touchesFront(G, sector))
      return { why: 'notYetOpen', secondsLeft: G.sectors[sector].opensAt - G.t };
    const takeFirst = G.sectors.findIndex((_, i) => canAdvanceInto(G, s, i));
    return { why: 'behindFront', takeFirst };
  }

  // --- state ---
  function newGame(seed: number, diff: Diff, guide: number | boolean, map = FIRST_MAP): Match {
    const G: Match = {
      v: 6,
      map,
      rng: seed | 0,
      t: 0,
      diff,
      hold: guide ? 1 : 0,
      ids: 1,
      units: [],
      proj: [],
      ev: [],
      over: null,
      left: C.matchSeconds,
      pt: field(map).strongpoints.map(({ sector }) => ({
        own: firstOwner(map, sector),
        by: -1,
        p: 0,
      })),
      sectors: field(map).sectors.map((_, i) => ({ own: firstOwner(map, i), opensAt: 0 })),
      front: [{ t: 0, own: field(map).sectors.map((_, i) => firstOwner(map, i)) }],
      sd: [0, 1].map(() => ({ sup: C.start, q: [], kill: 0, lost: 0, cap: 0, ai: 0 })),
    };
    for (const s of [0, 1]) for (const dx of [-4, 4]) spawn(G, s, 'inf', dx);
    return G;
  }
  function spawn(G: Match, s: Side, k: Kind, dx = 0) {
    const b = fieldOf(G).headquarters[s];
    const z = b.z + (s ? 5 : -5);
    const a = s ? 0 : Math.PI;
    G.units.push({
      id: G.ids++,
      s,
      k,
      x: b.x + dx,
      z,
      px: b.x + dx,
      pz: z,
      a,
      ta: a,
      hp: U[k].hp,
      sup: 0,
      path: [],
      cov: -1,
      goal: -1,
      st: 'idle',
      set: 0,
      focus: 0,
      tgt: 0,
      cd: 0,
      cx: 0,
      gcd: 0,
      acd: 0,
      hit: -9,
      sh: -9,
      vis: 0,
      think: 0,
      want: null,
      pt: -1,
    });
  }
  const men = (u: Unit) => Math.max(0, Math.ceil((u.hp / U[u.k].hp) * U[u.k].men - 0.001));
  const get = (G: Match, id: number) => G.units.find((u) => u.id === id);
  const count = (G: Match, s: Side) => G.units.filter((u) => u.s === s).length + G.sd[s].q.length;
  const can = (G: Match, s: Side, k: Kind) => {
    if (count(G, s) >= C.popMax) return 'full';
    return G.sd[s].sup < U[k].cost ? 'poor' : '';
  };
  function buy(G: Match, s: Side, k: Kind) {
    if (can(G, s, k)) return false;
    G.sd[s].sup -= U[k].cost;
    G.sd[s].q.push({ k, t: U[k].build });
    return true;
  }

  // Take squad i out of the queue and pay it back in full
  function cancel(G: Match, s: Side, i: number) {
    const [q] = G.sd[s].q.splice(i, 1);
    if (!q) return false;
    G.sd[s].sup = Math.min(600, G.sd[s].sup + U[q.k].cost);
    return true;
  }

  function slotNear(G: Match, u: Unit, x: number, z: number, r: number, facing?: number) {
    let best: Slot | null = null;
    let m = r;
    const battlefield = fieldOf(G);
    for (const q of battlefield.slots) {
      if (
        G.units.some((o) => o.id !== u.id && (o.cov === q.id || o.goal === q.id)) ||
        !free(battlefield, 'inf', q.x, q.z)
      )
        continue;
      let d = hyp(q.x - x, q.z - z);
      if (facing !== undefined)
        d += Math.sin(facing) * -q.nx + Math.cos(facing) * -q.nz < 0.3 ? 4 : 0;
      if (d < m) {
        m = d;
        best = q;
      }
    }
    return best;
  }
  const homeFace = (s: Side) => (s ? 0 : Math.PI);
  function move(G: Match, u: Unit, x: number, z: number, snap = true) {
    if (u.st === 'retreat') return false;
    let goalX = x;
    let goalZ = z;
    u.focus = 0;
    u.want = null;
    u.goal = -1;
    delete u.am;
    if (snap && u.k !== 'tank') {
      const q = slotNear(G, u, x, z, 5, homeFace(u.s));
      if (q) {
        goalX = q.x;
        goalZ = q.z;
        u.goal = q.id;
      }
    }
    u.path = path(fieldOf(G), u.k, u.x, u.z, goalX, goalZ);
    u.st = 'move';
    u.cov = -1;
    u.set = 0;
    return true;
  }
  function attack(G: Match, u: Unit, id: number) {
    if (u.st === 'retreat') return;
    u.want = null;
    u.focus = id;
    u.rp = 0;
    delete u.am;
  }
  // Go there, but stop for every enemy met on the way. unit() stops and resumes it
  function attackMove(G: Match, u: Unit, x: number, z: number) {
    if (!move(G, u, x, z)) return false;
    u.am = [x, z];
    return true;
  }
  function stop(u: Unit) {
    if (u.st === 'retreat') return false;
    u.focus = 0;
    u.want = null;
    u.goal = -1;
    u.path = [];
    u.st = 'idle';
    delete u.am;
    return true;
  }
  function retreat(G: Match, u: Unit) {
    const b = fieldOf(G).headquarters[u.s];
    u.focus = 0;
    u.want = null;
    u.goal = -1;
    u.cov = -1;
    u.set = 0;
    u.sup = 0;
    delete u.am;
    u.st = 'retreat';
    u.path = path(fieldOf(G), u.k, u.x, u.z, b.x + ((u.id % 5) - 2) * 2.4, b.z + (u.s ? 5 : -5));
  }
  function grenade(G: Match, u: Unit, x: number, z: number) {
    if (u.k !== 'inf' || u.gcd > 0 || u.st === 'retreat') return false;
    u.want = [x, z];
    u.rp = 0;
    delete u.am;
    return true;
  }

  const armor = (t: Unit, f: Pos) => {
    const d = Math.abs(wrap(ang(t, f) - t.a));
    if (d < 1.05) return 0;
    return d < 2.1 ? 1 : 2;
  };
  const covered = (G: Match, u: Unit, f: Pos) => {
    if (u.cov < 0) return false;
    const q = fieldOf(G).slots[u.cov];
    const d = D(u, f) || 1;
    return ((f.x - u.x) * -q.nx + (f.z - u.z) * -q.nz) / d > 0.35;
  };
  function hurt(G: Match, u: Unit, dmg: number, f: Pos, sup = 0, pierce = 0) {
    if (u.hp <= 0) return;
    let damage = dmg;
    let stress = sup;
    const was = men(u);
    const cv = covered(G, u, f);
    if (u.k !== 'tank') {
      if (cv) damage *= pierce || 0.4;
      if (u.st === 'retreat') {
        damage *= 0.35;
        stress = 0;
      } else if (u.sup >= C.prone) damage *= 0.65;
      u.sup = Math.min(110, u.sup + stress * (cv ? 0.5 : 1));
      if (stress > 0.5) u.sh = G.t;
    }
    u.hp -= damage;
    u.hit = G.t;
    if (men(u) < was && u.k !== 'tank')
      G.ev.push({ k: 'die', id: u.id, s: u.s, x: u.x, z: u.z, n: was - men(u) });
    if (u.hp <= 0) {
      G.sd[u.s].lost++;
      G.sd[1 - u.s].kill++;
      G.ev.push({ k: 'gone', id: u.id, s: u.s, u: u.k, x: u.x, z: u.z, a: u.a });
    }
  }
  function blast(
    G: Match,
    s: Side,
    x: number,
    z: number,
    r: number,
    dmg: number,
    sup: number,
    tankDmg: number,
    pierce: number,
  ) {
    G.ev.push({ k: 'boom', x, z, r });
    const f = { x, z };
    for (const u of G.units) {
      const d = hyp(u.x - x, u.z - z);
      if (u.s === s || d > r + (u.k === 'tank' ? 1.2 : 0.4)) continue;
      const q = 1 - 0.6 * Math.min(1, d / r);
      if (u.k === 'tank') hurt(G, u, tankDmg * q, f);
      else hurt(G, u, dmg * q, f, sup, pierce);
    }
  }

  function shootFromHeadquarters(G: Match, s: Side) {
    const b = fieldOf(G).headquarters[s];
    const e = G.units.filter((u) => u.s !== s && D(u, b) < 17).sort((a, c) => D(a, b) - D(c, b))[0];
    if (!e) return;
    hurt(G, e, e.k === 'tank' ? 9 : 6, b, 6);
    G.ev.push({ k: 'shot', s, w: 'mg', x: b.x, z: b.z, X: e.x, Z: e.z, h: 4 });
  }

  function contest(G: Match, i: number) {
    const place = fieldOf(G).strongpoints[i];
    if (!isOpen(G, place.sector)) return;
    const p = G.pt[i];
    const share = C.dt / C.capTime;
    const [south, north] = [0, 1].map((s) =>
      G.units.some(
        (u) => u.s === s && u.k !== 'tank' && u.st !== 'retreat' && D(u, place) < C.capR,
      ),
    );
    p.con = south && north;
    if (south === north) {
      if (!south) p.p = Math.max(0, p.p - 0.3 * share);
      return;
    }
    const s = south ? 0 : 1;
    if (p.own === s) {
      p.p = Math.max(0, p.p - share);
      return;
    }
    if (p.by !== s) {
      p.p -= 2 * share;
      if (p.p <= 0) {
        p.p = 0;
        p.by = s;
      }
    } else p.p += share;
    if (p.p < 1) return;
    Object.assign(p, { own: s, by: NOBODY, p: 0 });
    G.sd[s].cap++;
    G.ev.push({ k: 'cap', s, i });
  }
  function moveFront(G: Match) {
    const { strongpoints } = fieldOf(G);
    G.sectors.forEach((sector, i) => {
      const inside = G.pt.filter((_, j) => strongpoints[j].sector === i);
      if (!isOpen(G, i)) {
        for (const p of inside) Object.assign(p, { own: sector.own, by: NOBODY, p: 0, con: false });
        return;
      }
      const [{ own: s }] = inside;
      if (s === NOBODY || s === sector.own || inside.some(({ own }) => own !== s)) return;
      sector.own = s;
      const next = G.sectors[i + forward(s)];
      if (next && next.own !== s) next.opensAt = G.t + C.sectorPauseSeconds;
      G.ev.push({ k: 'sector', s, i });
    });
  }
  function recordFront(G: Match) {
    const latest = G.front.at(-1)!;
    if (G.sectors.every(({ own }, i) => own === latest.own[i])) return;
    G.front.push({ t: G.t, own: G.sectors.map(({ own }) => own) });
  }
  function runClock(G: Match) {
    const left = G.left - C.dt;
    const isRoundingRest = left < C.dt / 2;
    G.left = isRoundingRest ? 0 : left;
  }
  function judge(G: Match) {
    const [south, north] = [held(G, 0), held(G, 1)];
    const leader = south > north ? 0 : 1;
    if (Math.max(south, north) === G.sectors.length) G.over = { win: leader, t: G.t };
    else if (!G.left) G.over = { win: south === north ? null : leader, t: G.t };
  }

  // --- one simulation step ---
  function step(G: Match) {
    if (G.over) return;
    const { dt } = C;
    const wasOpen = G.sectors.map((_, i) => isOpen(G, i));
    G.t += dt;
    G.sectors.forEach((_, i) => {
      if (!wasOpen[i] && isOpen(G, i)) G.ev.push({ k: 'open', i });
    });
    const tk = Math.round(G.t / dt);
    for (const s of [0, 1]) {
      const sd = G.sd[s];
      if (!(s && G.hold))
        sd.sup = Math.min(
          600,
          sd.sup + (C.income + held(G, s) * C.perSector) * (s ? C.diff[G.diff].inc : 1) * dt,
        );
      const [q] = sd.q;
      if (q) q.t -= dt;
      if (q && q.t <= 0) {
        sd.q.shift();
        spawn(G, s, q.k, ((G.ids % 3) - 1) * 3.5);
        G.ev.push({ k: 'spawn', s, u: q.k });
      }
    }
    if (tk % 4 === 0) look(G);
    for (const u of G.units) {
      u.px = u.x;
      u.pz = u.z;
    }
    for (const u of G.units) if (u.hp > 0) unit(G, u, dt, tk);
    for (const p of G.proj) {
      p.t -= dt;
      if (p.t <= 0) {
        if (p.k === 'at') {
          const u = get(G, p.id);
          if (u) {
            const h = armor(u, p.f);
            hurt(G, u, C.at.dmg[h], p.f);
            G.ev.push({ k: 'boom', x: u.x, z: u.z, r: 1.6, hit: h });
          }
        } else blast(G, p.s, p.x, p.z, C.gren.r, C.gren.dmg, 30, 70, 1);
      }
    }
    G.proj = G.proj.filter((p) => p.t > 0);
    G.units = G.units.filter((u) => u.hp > 0);
    if (tk % 5 === 0) for (const s of [0, 1]) shootFromHeadquarters(G, s);
    G.pt.forEach((_, i) => contest(G, i));
    moveFront(G);
    recordFront(G);
    if (!G.hold) runClock(G);
    judge(G);
    if (!G.hold && !G.over) ai(G, 1, C.diff[G.diff]);
  }
  function look(G: Match) {
    const { headquarters } = fieldOf(G);
    for (const u of G.units) {
      const o = 1 - u.s;
      u.vis =
        (G.t - (u.fire ?? -9) < 1 && G.units.some((e) => e.s === o && D(e, u) < 32)) ||
        G.units.some((e) => e.s === o && D(e, u) < U[e.k].see && los(G, e, u)) ||
        D(headquarters[o], u) < 22
          ? 1
          : 0;
    }
  }

  function pick(G: Match, u: Unit) {
    const S = U[u.k];
    const f = u.focus && get(G, u.focus);
    let best: Unit | null = null;
    let m = 1e9;
    for (const e of G.units) {
      if (e.s === u.s || !e.vis || e.hp <= 0) continue;
      const d = D(u, e);
      if (d > S.rng || !los(G, u, e)) continue;
      const tankBias = u.k === 'tank' ? -8 : 25;
      let w =
        d +
        (e.k === 'tank' ? tankBias : 0) +
        (e.st === 'retreat' ? 6 : 0) +
        (covered(G, e, u) ? 4 : 0);
      if (u.k === 'mg' && Math.abs(wrap(ang(u, e) - u.a)) > S.arc!) w += 40;
      if (f && e.id === f.id) w -= 100;
      if (w < m) {
        m = w;
        best = e;
      }
    }
    return best;
  }
  const shot = (G: Match, u: Unit, e: Unit, w: Weapon) => {
    u.fire = G.t;
    G.ev.push({ k: 'shot', s: u.s, id: u.id, to: e.id, w, x: u.x, z: u.z, X: e.x, Z: e.z });
  };

  const repathDue = (u: Unit, dt: number) => {
    u.rp = (u.rp || 0) - dt;
    return u.rp <= 0;
  };
  function unit(G: Match, u: Unit, dt: number, tk: number) {
    const S = U[u.k];
    const battlefield = fieldOf(G);
    const b = battlefield.headquarters[u.s];
    for (const k of ['cd', 'cx', 'gcd', 'acd'] as const) if (u[k] > 0) u[k] -= dt;
    if (G.t - u.sh > 1.2) u.sup = Math.max(0, u.sup - 17 * dt);
    const pinned = u.sup >= C.pin && u.st !== 'retreat';
    const prone = u.sup >= C.prone && u.st !== 'retreat';
    if (D(u, b) < 10 && G.t - u.hit > 2.5 && u.hp < S.hp && G.sd[u.s].sup > 1) {
      const h = (u.k === 'tank' ? 16 : 9) * dt;
      u.hp = Math.min(S.hp, u.hp + h);
      G.sd[u.s].sup -= h * 0.25;
    }
    // attack and grenade orders: get in range first
    if (u.focus && !get(G, u.focus)) u.focus = 0;
    if (u.want) {
      const [x, z] = u.want;
      const q = { x, z };
      if (D(u, q) <= C.gren.rng) {
        if (!pinned) {
          G.proj.push({ k: 'gren', s: u.s, t: C.gren.fly, T: C.gren.fly, x, z, fx: u.x, fz: u.z });
          G.ev.push({ k: 'throw', s: u.s });
          u.gcd = C.gren.cd;
          u.want = null;
          if (u.st === 'move') {
            u.path = [];
            u.goal = -1;
            u.st = 'idle';
          }
        }
      } else if (repathDue(u, dt)) {
        u.rp = 1;
        u.path = path(battlefield, u.k, u.x, u.z, x, z);
        u.st = 'move';
        u.cov = -1;
        u.goal = -1;
      }
    } else if (u.focus && repathDue(u, dt)) {
      u.rp = 0.6;
      const e = get(G, u.focus)!;
      const infantryReach = e.k === 'inf' ? 13 : 8;
      const near = u.k === 'inf' ? infantryReach : S.rng * 0.8;
      const seen = e.vis && D(u, e) < near && los(G, u, e);
      if (seen) {
        if (u.st === 'move') {
          u.st = 'idle';
          u.path = [];
          u.goal = -1;
        }
      } else if (!(u.k === 'mg' && u.set > 0 && e.vis && D(u, e) < S.rng && los(G, u, e))) {
        u.path = path(battlefield, u.k, u.x, u.z, e.x, e.z);
        u.st = 'move';
        u.cov = -1;
        u.goal = -1;
        u.set = 0;
      }
    }
    // attack-move: stop for an enemy this squad can hurt, go on a second after the last one is gone
    if (u.am) {
      const e = u.tgt && get(G, u.tgt);
      if (
        e &&
        e.hp > 0 &&
        (e.k !== 'tank' || u.k === 'tank' || (u.k === 'inf' && D(u, e) < C.at.rng))
      ) {
        u.rp = 1;
        if (u.st === 'move') {
          u.path = [];
          u.goal = -1;
          u.st = 'idle';
        }
      } else if (u.st === 'idle' && repathDue(u, dt)) attackMove(G, u, ...u.am);
    }
    // movement
    if (u.path.length && !pinned) {
      const [x, z] = u.path[0];
      const d = hyp(x - u.x, z - u.z);
      const h = Math.atan2(x - u.x, z - u.z);
      const pace = prone ? 0.35 : 1;
      let sp = S.sp * (u.st === 'retreat' ? 1.55 : pace);
      if (u.k === 'tank') {
        let q = wrap(h - u.a);
        const rev = Math.abs(q) > 2 && d < 14 && u.path.length === 1;
        if (rev) q = wrap(q + Math.PI);
        u.a = wrap(u.a + clamp(q, -1.9 * dt, 1.9 * dt));
        if (Math.abs(q) > 0.5) sp *= 0.15;
        if (rev) sp *= -0.7;
        const m = Math.min(Math.abs(sp) * dt, d) * Math.sign(sp);
        if (Math.abs(q) < 1.2) {
          if (d < 1) {
            u.x += ((x - u.x) / (d || 1)) * Math.abs(m);
            u.z += ((z - u.z) / (d || 1)) * Math.abs(m);
          } else {
            u.x += Math.sin(u.a) * m;
            u.z += Math.cos(u.a) * m;
          }
        }
      } else {
        const m = Math.min(sp * dt, d);
        u.a = wrap(u.a + clamp(wrap(h - u.a), -9 * dt, 9 * dt));
        if (d > 0) {
          u.x += ((x - u.x) / d) * m;
          u.z += ((z - u.z) / d) * m;
        }
      }
      if (hyp(x - u.x, z - u.z) < (u.k === 'tank' ? 0.9 : 0.15)) {
        u.path.shift();
        if (!u.path.length) {
          if (u.goal >= 0) {
            u.cov = u.goal;
            const q = battlefield.slots[u.cov];
            u.a = Math.atan2(-q.nx, -q.nz);
          } else if (u.k === 'mg') u.a = homeFace(u.s);
          u.goal = -1;
          u.st = 'idle';
          delete u.am;
        }
      }
    }
    // keep squads apart
    if (u.cov < 0 || u.st === 'move')
      for (const o of G.units)
        if (o !== u && o.hp > 0) {
          const d = D(u, o);
          const r = (S.r + U[o.k].r) * 0.8;
          if (d < r && d > 0.01) {
            const p = (r - d) * (o.k === 'tank' && u.k !== 'tank' ? 0.3 : 0.12);
            const nx = u.x + ((u.x - o.x) / d) * p;
            const nz = u.z + ((u.z - o.z) / d) * p;
            if (free(battlefield, u.k, nx, nz)) {
              u.x = nx;
              u.z = nz;
            }
          }
        }
    if (u.st === 'retreat') {
      u.tgt = 0;
      return;
    }
    const moving = u.st === 'move';
    if (tk % 5 === u.id % 5) {
      const e = pick(G, u);
      u.tgt = e ? e.id : 0;
    }
    const e = u.tgt && get(G, u.tgt);
    if (e && e.hp <= 0) return;
    if (u.k === 'mg') {
      if (moving || pinned) {
        u.set = 0;
        return;
      }
      if (u.set < 1) {
        u.set = Math.min(1, u.set + dt / S.set!);
        return;
      }
      if (!e) return;
      if (Math.abs(wrap(ang(u, e) - u.a)) > S.arc!) {
        u.turn = (u.turn || 0) + dt;
        if (u.turn > 2) {
          u.a = ang(u, e);
          u.set = 0;
          u.turn = 0;
        }
        return;
      }
      u.turn = 0;
      if (u.cd <= 0) {
        u.cd = 0.2;
        const d = D(u, e);
        const q = (d < 14 ? 1 : 0.75) * (prone ? 0.5 : 1);
        shot(G, u, e, 'mg');
        hurt(G, e, S.dps! * 0.2 * q * (e.k === 'tank' ? 0.05 : 1), u, 8.5 * (prone ? 0.4 : 1));
        for (const o of G.units)
          if (o !== e && o.s === e.s && o.k !== 'tank' && D(o, e) < 4) hurt(G, o, 0.3, u, 4);
      }
    } else if (u.k === 'inf') {
      const tk2 =
        u.acd <= 0 &&
        !pinned &&
        G.units.find(
          (o) => o.s !== u.s && o.k === 'tank' && o.vis && D(o, u) < C.at.rng && los(G, o, u),
        );
      if (tk2) {
        u.acd = C.at.cd;
        G.proj.push({
          k: 'at',
          id: tk2.id,
          t: 0.7,
          T: 0.7,
          x: tk2.x,
          z: tk2.z,
          fx: u.x,
          fz: u.z,
          f: { x: u.x, z: u.z },
        });
        G.ev.push({ k: 'throw', s: u.s });
      }
      if (!e || pinned) return;
      if (!moving && u.cov < 0) u.a = wrap(u.a + clamp(wrap(ang(u, e) - u.a), -6 * dt, 6 * dt));
      if (u.cd <= 0) {
        u.cd = 0.5;
        const d = D(u, e);
        const beyondClose = d < 14 ? 1 : 0.65;
        const q =
          (men(u) / S.men) * (d < 8 ? 1.25 : beyondClose) * (moving ? 0.35 : 1) * (prone ? 0.4 : 1);
        const fl = e.k === 'mg' && Math.abs(wrap(ang(e, u) - e.a)) > U.mg.arc! ? 2.2 : 1;
        shot(G, u, e, 'inf');
        hurt(G, e, S.dps! * 0.5 * q * fl * (e.k === 'tank' ? 0.03 : 1), u, 1.5);
      }
    } else {
      const w = e ? ang(u, e) : u.a;
      const q = wrap(w - u.ta);
      u.ta = wrap(u.ta + clamp(q, -2.2 * dt, 2.2 * dt));
      if (!e || Math.abs(wrap(w - u.ta)) > 0.15) return;
      if (u.cx <= 0 && e.k !== 'tank' && D(u, e) < 17) {
        u.cx = 0.25;
        shot(G, u, e, 'mg');
        hurt(G, e, 1.3, u, 3);
      }
      if (u.cd <= 0) {
        u.cd = C.shell.cd;
        shot(G, u, e, 'cannon');
        if (e.k === 'tank') {
          const h = armor(e, u);
          hurt(G, e, C.shell.tank[h], u);
          G.ev.push({ k: 'boom', x: e.x, z: e.z, r: 1.6, hit: h });
        } else {
          const miss = rnd(G) > (moving ? 0.5 : 0.78) ? 2 + rnd(G) * 2 : 0;
          const a = rnd(G) * 6.28;
          blast(
            G,
            u.s,
            e.x + Math.sin(a) * miss,
            e.z + Math.cos(a) * miss,
            C.shell.r,
            C.shell.dmg,
            28,
            40,
            0.7,
          );
        }
      }
    }
  }

  function strongpointPriority(G: Match, u: Unit, i: number, mine: Unit[], foe: Unit[]) {
    const B = C.bot;
    const { strongpoints } = fieldOf(G);
    const place = strongpoints[i];
    const point = G.pt[i];
    const isOurs = point.own === u.s;
    const isOurSector = G.sectors[place.sector].own === u.s;
    const enemy = 1 - u.s;
    const isEnemyGain =
      !isOurSector && point.own === enemy && firstOwner(G.map, place.sector) !== enemy;
    const enemiesNear = foe.filter((e) => D(e, place) < B.enemyNearMetres).length;
    const isThreatened = isOurs && (enemiesNear > 0 || (point.by === enemy && point.p > 0));
    const isQuiet = isOurs && !foe.some((e) => D(e, place) < B.enemyInSightMetres);
    const comrades = mine.filter(
      (o) => o !== u && o.pt === i && o.st !== 'retreat' && (o.k === 'tank') === (u.k === 'tank'),
    ).length;
    const oursInSector = G.pt.filter(
      ({ own }, j) => own === u.s && strongpoints[j].sector === place.sector,
    ).length;

    let priority = isOurSector ? B.regainStrongpoint : B.attack;
    if (!isOurs && !comrades) priority += B.nobodyAttacks;
    if (isEnemyGain) priority += B.undoEnemyGain;
    if (isOurs) priority = B.guard;
    if (isThreatened) priority += B.underThreat;
    if (isThreatened && isOurSector && oursInSector === 1) priority += B.lastStrongpoint;
    if (isQuiet && !isOurSector) priority += B.quietInEnemySector;
    if (isQuiet && isOurSector) priority += comrades ? B.quietAndGuarded : B.quietInOurSector;

    const enough = isOurSector ? clamp(enemiesNear, 1, B.mostGuards) : B.attackers;
    priority += comrades * (comrades < enough ? B.crowd : B.overcrowd);

    if (u.k === 'inf') priority += enemiesNear * B.infantryPerEnemy;
    if (u.k === 'tank') priority += enemiesNear * B.tankPerEnemy;
    if (u.k === 'mg' && isOurSector) priority += B.machineGunOnGuard;
    if (u.pt === i) priority += B.sameTarget;
    return priority + D(u, place) * B.perMetre + rnd(G) * B.chance;
  }

  // --- AI: used by the enemy, and by both sides in automated tests ---
  function ai(G: Match, s: Side, o: Bot) {
    const { halfWidth, headquarters, strongpoints } = fieldOf(G);
    const sd = G.sd[s];
    const mine = G.units.filter((u) => u.s === s);
    const foe = G.units.filter((u) => u.s !== s && u.vis);
    const nk = (k: Kind) =>
      mine.filter((u) => u.k === k).length + sd.q.filter((q) => q.k === k).length;
    if (G.t >= sd.ai) {
      sd.ai = G.t + o.think;
      const fk = (k: Kind) => foe.filter((u) => u.k === k).length;
      const tankNeeded = () =>
        fk('tank') > nk('tank') || (o.skill > 0.4 && fk('mg') > 1) || (G.t > 150 && !nk('tank'));
      const nextKind = (): Kind => {
        if (nk('inf') < 2) return 'inf';
        if (!nk('mg')) return 'mg';
        if (tankNeeded()) return 'tank';
        if (nk('inf') < 3) return 'inf';
        return nk('tank') < 2 ? 'tank' : 'mg';
      };
      if (!sd.q.length) buy(G, s, nextKind());
    }
    for (const u of mine) {
      if (u.st === 'retreat' || G.t < u.think) continue;
      u.think = G.t + o.think * (0.7 + rnd(G) * 0.6);
      const S = U[u.k];
      const h = u.hp / S.hp;
      const b = headquarters[s];
      const hot = G.t - u.hit < 3;
      if (
        hot &&
        h < (u.k === 'tank' ? C.bot.tankRetreatHealth : C.bot.footRetreatHealth) &&
        D(u, b) > 14 &&
        rnd(G) < 0.45 + o.skill * 0.5
      ) {
        retreat(G, u);
        continue;
      }
      if (D(u, b) < 11 && h < 0.85 && sd.sup > 20) continue;
      const seen = foe.filter((e) => D(e, u) < 30);
      if (u.k === 'inf') {
        const g = G.proj.find(
          (p) => p.k === 'gren' && p.s !== s && hyp(p.x - u.x, p.z - u.z) < 4.2,
        );
        if (g && rnd(G) < o.skill * 0.6) {
          const a = Math.atan2(u.x - g.x, u.z - g.z);
          move(G, u, u.x + Math.sin(a) * 6, u.z + Math.cos(a) * 6, false);
          continue;
        }
        const t = seen.find(
          (e) =>
            e.k !== 'tank' && e.st !== 'move' && D(e, u) < 14.5 && (e.cov >= 0 || e.k === 'mg'),
        );
        if (t && u.gcd <= 0 && rnd(G) < 0.25 + o.skill * 0.55) {
          grenade(G, u, t.x, t.z);
          continue;
        }
        const m = seen.find((e) => e.k === 'mg' && e.set >= 1 && D(e, u) < 28);
        if (m && rnd(G) < o.skill * 0.8 && u.sup < C.pin) {
          const c = wrap(ang(m, u) - m.a) >= 0 ? 1 : -1;
          const a = m.a + c * 1.9;
          if (Math.abs(wrap(ang(m, u) - m.a)) < 1.1) {
            move(
              G,
              u,
              clamp(m.x + Math.sin(a) * 11, 3 - halfWidth, halfWidth - 3),
              m.z + Math.cos(a) * 11,
              false,
            );
            u.pt = -1;
            u.think = G.t + 4;
            continue;
          }
          attack(G, u, m.id);
          continue;
        }
        const tk = seen.find((e) => e.k === 'tank' && D(e, u) < 13);
        if (tk && rnd(G) < o.skill * 0.7) {
          attack(G, u, tk.id);
          continue;
        }
      }
      if (u.k === 'tank') {
        const c = seen.find((e) => e.k === 'inf' && D(e, u) < 9.5 && e.sup < C.prone);
        if (c && rnd(G) < o.skill) {
          const a = ang(c, u);
          move(G, u, u.x + Math.sin(a) * 11, u.z + Math.cos(a) * 11);
          continue;
        }
        const t = seen.sort(
          (a, c2) => (a.k === 'mg' ? -9 : 0) + D(a, u) - (c2.k === 'mg' ? -9 : 0) - D(c2, u),
        )[0];
        if (t && rnd(G) < 0.5 + o.skill * 0.4) {
          attack(G, u, t.id);
          continue;
        }
      }
      if (u.k === 'mg' && u.set > 0 && u.tgt) continue;
      let best = -1;
      let w = -1e9;
      G.pt.forEach(({ own }, i) => {
        const { sector } = strongpoints[i];
        const isPreparing = own === s && touchesFront(G, sector);
        if (!isOpen(G, sector) && !isPreparing) return;
        const v = strongpointPriority(G, u, i, mine, foe);
        if (v > w) {
          w = v;
          best = i;
        }
      });
      if (best < 0) continue;
      const c = strongpoints[best];
      if (u.pt === best && (D(u, c) < C.capR || (u.path.length && u.st === 'move'))) continue;
      u.pt = best;
      const standOff = u.k === 'tank' ? 8 : 4;
      move(G, u, c.x, c.z + (s ? -standOff : standOff));
    }
  }
  return {
    field,
    held,
    isOpen,
    touchesFront,
    captureBlock,
    newGame,
    step,
    buy,
    cancel,
    can,
    count,
    move,
    attack,
    attackMove,
    stop,
    retreat,
    grenade,
    men,
    get,
    slotNear,
    los,
    look,
    ai,
    homeFace,
    D,
    ang,
    wrap,
    clamp,
    covered,
    spawn,
    armor,
  };
})();
export { CFG, Sim };
