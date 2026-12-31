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
  refuge?: number;
}
export type TruckState = 'home' | 'out' | 'back' | 'lost';
export interface Truck extends Pos {
  k: 'truck';
  id: number;
  s: Side;
  px: number;
  pz: number;
  a: number;
  hp: number;
  hit: number;
  vis: number;
  st: TruckState;
  sector: number;
  loaded: boolean;
  path: XZ[];
  replacedIn: number;
}
export interface Nest extends Pos {
  k: 'nest';
  id: number;
  s: Side;
  hp: number;
  hit: number;
  fire: number;
  vis: number;
  tgt: number;
}
export interface Garrison extends Pos {
  k: 'garrison';
  id: number;
  s: Side;
  sector: number;
  hp: number;
  razed: number;
  isLocked: boolean;
  isDefended: boolean;
}
export type Mover = Unit | Truck;
export type Watcher = Mover | Nest;
export type Target = Watcher | Garrison;
export type TruckBlock = { why: 'notOurs'; takeFirst: number } | { why: 'fallen' };
export type DropBlock =
  | TruckBlock
  | { why: 'alreadySupplied' }
  | { why: 'coolingDown'; secondsLeft: number }
  | { why: 'tooExpensive'; missing: number };
export type BuildBlock = TruckBlock | { why: 'alreadyBuilt' } | { why: 'noCrate' };
export type RallyBlock = TruckBlock | { why: 'noGarrison' } | { why: 'locked' };
export interface Crate extends Pos {
  id: number;
  waitsFor: number;
  sector: number;
  looted: number;
  built: number;
  con: boolean;
}
export interface Drop extends Pos {
  id: number;
  s: Side;
  sector: number;
  landsIn: number;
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
  | { k: 'spawn'; s: Side; u: Kind; i?: number }
  | { k: 'cap'; s: Side; i: number }
  | { k: 'sector'; s: Side; i: number }
  | { k: 'open'; i: number }
  | { k: 'throw'; s: Side }
  | { k: 'crate'; s: Side; i: number; x: number; z: number; isByAir?: true }
  | { k: 'dropCalled' | 'looted' | 'truckTurned'; s: Side; i: number; x: number; z: number }
  | { k: 'truckLost'; s: Side; x: number; z: number; a: number }
  | { k: 'truckReady'; s: Side }
  | { k: 'nestLost'; s: Side; x: number; z: number }
  | { k: 'built' | 'locked' | 'unlocked'; s: Side; i: number; x: number; z: number }
  | { k: 'garrisonLost'; s: Side; i: number; x: number; z: number; why: GarrisonLoss }
  | { k: 'rallyLost'; s: Side; i: number }
  | { k: 'rerouted'; s: Side; id: number; i?: number };
export type GarrisonLoss = 'raid' | 'shells' | 'sector';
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
  | { why: 'behindFront'; takeFirst: number }
  | { why: 'notYetOpen'; secondsLeft: number }
  | { why: 'fallen' };
export interface SideState {
  sup: number;
  q: { k: Kind; t: number }[];
  kill: number;
  lost: number;
  cap: number;
  ai: number;
  rally: number;
  dropReadyAt: number;
}
export interface FrontMark {
  t: number;
  own: number[];
}
export interface Match {
  v: 12;
  map: string;
  attacker: Side | null;
  rng: number;
  t: number;
  diff: Diff;
  hold: number;
  ids: number;
  units: Unit[];
  trucks: [south: Truck, north: Truck];
  nests: Nest[];
  crates: Crate[];
  drops: Drop[];
  garrisons: Garrison[];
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
  nestInSightMetres: number;
  nestGrenadeMetres: number;
  sectorsToSupply: number;
  roadDangerMetres: number;
  beachheadShare: number;
  buildMetres: number;
  protectMetres: number;
  mostProtectors: number;
  huntTruckMetres: number;
  mostTruckHunters: number;
  raidMetres: number;
  huntChance: number;
  mostRaiders: number;
  mostGuardsToRaid: number;
  hunterHealth: number;
  lootMetres: number;
  footStandOffMetres: number;
  tankStandOffMetres: number;
}
interface Config {
  dt: number;
  matchSeconds: number;
  sectorPauseSeconds: number;
  breakthrough: {
    prepareSeconds: number;
    firstWave: Kind[];
    startSeconds: number;
    secondsPerSector: number;
  };
  capTime: number;
  capR: number;
  popMax: number;
  start: number;
  mostSupplies: number;
  income: number;
  perSector: number;
  U: Record<Kind, UnitCfg>;
  gren: { rng: number; fly: number; r: number; dmg: number; cd: number };
  at: { rng: number; cd: number; dmg: number[] };
  shell: { cd: number; r: number; dmg: number; tank: number[] };
  truck: {
    hp: number;
    speed: number;
    turnRate: number;
    radius: number;
    see: number;
    replaceSeconds: number;
    aimPenaltyMetres: number;
  };
  crate: { reach: number; lootSeconds: number; lootSupplies: number };
  drop: { cost: number; fallSeconds: number; secondsBetween: number };
  nest: {
    hp: number;
    radius: number;
    rng: number;
    see: number;
    burstSeconds: number;
    damage: number;
    tankDamage: number;
    suppression: number;
    bulletShare: number;
    aimPenaltyMetres: number;
  };
  garrison: {
    buildSeconds: number;
    lockMetres: number;
    reach: number;
    razeSeconds: number;
    hp: number;
  };
  recover: {
    reach: number;
    secondsSinceHit: number;
    footPerSecond: number;
    tankPerSecond: number;
    suppliesPerHealth: number;
  };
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
  breakthrough: {
    prepareSeconds: 60,
    firstWave: ['inf', 'tank', 'inf'],
    startSeconds: 480,
    secondsPerSector: 240,
  },
  capTime: 12,
  capR: 6,
  popMax: 8,
  start: 150,
  mostSupplies: 600,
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
  truck: {
    hp: 50,
    speed: 6,
    turnRate: 1.8,
    radius: 1.8,
    see: 14,
    replaceSeconds: 45,
    aimPenaltyMetres: 8,
  },
  crate: { reach: 5, lootSeconds: 6, lootSupplies: 60 },
  drop: { cost: 80, fallSeconds: 10, secondsBetween: 120 },
  nest: {
    hp: 140,
    radius: 1.5,
    rng: 20,
    see: 24,
    burstSeconds: 0.25,
    damage: 1.5,
    tankDamage: 0.2,
    suppression: 3,
    bulletShare: 0.015,
    aimPenaltyMetres: 60,
  },
  garrison: { buildSeconds: 10, lockMetres: 15, reach: 5, razeSeconds: 8, hp: 100 },
  recover: {
    reach: 10,
    secondsSinceHit: 2.5,
    footPerSecond: 9,
    tankPerSecond: 16,
    suppliesPerHealth: 0.25,
  },
  prone: 45,
  pin: 90,
  diff: {
    easy: { n: 'Mudah', inc: 0.48, think: 5.2, skill: 0.1 },
    normal: { n: 'Normal', inc: 0.74, think: 2.8, skill: 0.4 },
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
    nestInSightMetres: 32,
    nestGrenadeMetres: 24,
    sectorsToSupply: 2,
    roadDangerMetres: 15,
    beachheadShare: 0.5,
    buildMetres: 45,
    protectMetres: 40,
    mostProtectors: 2,
    huntTruckMetres: 30,
    mostTruckHunters: 2,
    raidMetres: 45,
    huntChance: 0.9,
    mostRaiders: 1,
    mostGuardsToRaid: 1,
    hunterHealth: 0.6,
    lootMetres: 25,
    footStandOffMetres: 4,
    tankStandOffMetres: 8,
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
  const lerp = (a: number, b: number, share: number) => a + (b - a) * share;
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
  const withNests = (map: BattleMap): BattleMap => ({
    ...map,
    obstacles: [
      ...map.obstacles,
      ...map.nests
        .flat()
        .map((nest) => ({ ...nest, k: 'nest', w: C.nest.radius, d: C.nest.radius })),
    ],
  });
  function build(id: string): Battlefield {
    const map = MAPS[id];
    if (!map) throw new Error(`Unknown map: ${id}`);
    const walkable = withNests(map);
    const onFoot = gridOf(walkable, 0.7);
    return {
      ...map,
      id,
      strongpoints: map.sectors.flatMap(({ strongpoints }, sector) =>
        strongpoints.map((strongpoint) => ({ ...strongpoint, sector })),
      ),
      halfWidth: map.width / 2,
      halfDepth: map.depth / 2,
      slots: slotsOf(map),
      walkGrid: { inf: onFoot, mg: onFoot, tank: gridOf(walkable, 1.7) },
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
  function firstOwner({ map, attacker }: Pick<Match, 'map' | 'attacker'>, sector: number) {
    if (attacker !== null) return 1 - attacker;
    const middle = (field(map).sectors.length - 1) / 2;
    if (sector === middle) return NOBODY;
    return sector < middle ? 0 : 1;
  }
  const forward = (s: Side) => (s ? -1 : 1);
  const held = (G: Match, s: Side) => G.sectors.filter(({ own }) => own === s).length;
  const isDefender = (G: Match, s: Side) => G.attacker === 1 - s;
  function canAdvanceInto(G: Match, s: Side, sector: number) {
    if (G.sectors[sector].own === s || isDefender(G, s)) return false;
    const behind = G.sectors[sector - forward(s)];
    return behind ? behind.own === s : G.attacker === s;
  }
  const nextToTake = (G: Match, s: Side) => G.sectors.findIndex((_, i) => canAdvanceInto(G, s, i));
  const touchesFront = (G: Match, sector: number) =>
    canAdvanceInto(G, 0, sector) || canAdvanceInto(G, 1, sector);
  const isOpen = (G: Match, sector: number) =>
    touchesFront(G, sector) && G.t >= G.sectors[sector].opensAt;
  function captureBlock(G: Match, s: Side, strongpoint: number): CaptureBlock | null {
    const { sector } = fieldOf(G).strongpoints[strongpoint];
    if (G.sectors[sector].own === s || isOpen(G, sector)) return null;
    if (touchesFront(G, sector))
      return { why: 'notYetOpen', secondsLeft: G.sectors[sector].opensAt - G.t };
    if (isDefender(G, s)) return { why: 'fallen' };
    return { why: 'behindFront', takeFirst: nextToTake(G, s) };
  }

  const PLAYER = 0;
  const landingSector = ({ map }: Pick<Match, 'map'>, attacker: Side) =>
    attacker === PLAYER ? 0 : field(map).sectors.length - 1;
  const preparationLeft = (G: Match) =>
    G.attacker === null ? 0 : Math.max(0, G.sectors[landingSector(G, G.attacker)].opensAt - G.t);

  const isOnTheRoad = ({ st }: Truck) => st === 'out' || st === 'back';
  const nestsOf = (G: Match, s: Side) => G.nests.filter((nest) => nest.s === s && nest.hp > 0);
  const fixturesAndTrucks = (G: Match) => [
    ...G.trucks.filter((truck) => isOnTheRoad(truck) && truck.hp > 0),
    ...G.nests.filter(({ hp }) => hp > 0),
  ];
  const target = (G: Match, id: number): Target | undefined =>
    id < 0
      ? fixturesAndTrucks(G).find((known) => known.id === id)
      : (get(G, id) ?? G.garrisons.find((garrison) => garrison.id === id && garrison.hp > 0));
  const targets = (G: Match): Watcher[] => [...G.units, ...fixturesAndTrucks(G)];

  // --- state ---
  function newGame(
    seed: number,
    diff: Diff,
    guide: number | boolean,
    map = FIRST_MAP,
    attacker: Side | null = null,
  ): Match {
    const ownerOf = (sector: number) => firstOwner({ map, attacker }, sector);
    const G: Match = {
      v: 12,
      map,
      attacker,
      rng: seed | 0,
      t: 0,
      diff,
      hold: guide ? 1 : 0,
      ids: 1,
      units: [],
      trucks: [newTruck(map, 0), newTruck(map, 1)],
      nests: newNests(map),
      crates: [],
      drops: [],
      garrisons: [],
      proj: [],
      ev: [],
      over: null,
      left: attacker === null ? C.matchSeconds : C.breakthrough.startSeconds,
      pt: field(map).strongpoints.map(({ sector }) => ({
        own: ownerOf(sector),
        by: -1,
        p: 0,
      })),
      sectors: field(map).sectors.map((_, i) => ({ own: ownerOf(i), opensAt: 0 })),
      front: [{ t: 0, own: field(map).sectors.map((_, i) => ownerOf(i)) }],
      sd: [0, 1].map(() => ({
        sup: C.start,
        q: [],
        kill: 0,
        lost: 0,
        cap: 0,
        ai: 0,
        rally: 0,
        dropReadyAt: 0,
      })),
    };
    for (const s of [0, 1]) for (const dx of [-4, 4]) spawn(G, s, 'inf', dx);
    if (attacker !== null) prepareLanding(G, attacker);
    return G;
  }
  const METRES_BETWEEN_LANDING_SQUADS = 6;
  function landFirstWave(G: Match, s: Side) {
    const { firstWave } = C.breakthrough;
    const middle = (firstWave.length - 1) / 2;
    firstWave.forEach((k, i) => spawn(G, s, k, (i - middle) * METRES_BETWEEN_LANDING_SQUADS));
  }
  const SECONDS_SINCE_AN_OLD_WRECK = 60;
  function prepareLanding(G: Match, attacker: Side) {
    const { strongpoints } = fieldOf(G);
    const defender = 1 - attacker;
    const front = strongpoints.filter(({ sector }) => sector === nextToTake(G, attacker));
    G.units
      .filter(({ s }) => s === defender)
      .forEach((u, i) => digIn(G, u, front[i % front.length]));
    for (const nest of nestsOf(G, attacker))
      Object.assign(nest, { hp: 0, hit: -SECONDS_SINCE_AN_OLD_WRECK });
    if (defender === PLAYER) letDefenderPrepare(G, attacker);
  }
  function letDefenderPrepare(G: Match, attacker: Side) {
    G.sectors[landingSector(G, attacker)].opensAt = C.breakthrough.prepareSeconds;
    G.sd[attacker].dropReadyAt = C.breakthrough.prepareSeconds;
    G.units = G.units.filter(({ s }) => s !== attacker);
  }
  function digIn(G: Match, u: Unit, place: Pos) {
    const behind = place.z + forward(u.s) * C.bot.footStandOffMetres;
    const cover = slotNear(G, u, place.x, behind, C.capR, homeFace(u.s));
    const { x, z } = cover ?? { x: place.x, z: behind };
    Object.assign(u, { x, z, px: x, pz: z, cov: cover?.id ?? -1 });
  }
  const TRUCK_ID: Record<Side, number> = [-1, -2];
  const FIRST_NEST_ID = -3;
  const newNests = (map: string) =>
    field(map)
      .nests.flatMap((places, s) => places.map((place) => ({ ...place, s })))
      .map(({ x, z, s }, i): Nest => ({
        k: 'nest',
        id: FIRST_NEST_ID - i,
        s,
        x,
        z,
        hp: C.nest.hp,
        hit: -9,
        fire: -9,
        vis: 0,
        tgt: 0,
      }));
  const PARKED_BESIDE_HEADQUARTERS = 7;
  const homeFace = (s: Side) => (s ? 0 : Math.PI);
  function truckPark(map: string, s: Side): Pos {
    const { x, z } = field(map).headquarters[s];
    return { x: x + forward(s) * PARKED_BESIDE_HEADQUARTERS, z };
  }
  function truckGate(map: string, s: Side): XZ {
    const { x, z } = field(map).headquarters[s];
    return [x, z - forward(s) * 5];
  }
  function newTruck(map: string, s: Side): Truck {
    const { x, z } = truckPark(map, s);
    return {
      k: 'truck',
      id: TRUCK_ID[s],
      s,
      x,
      z,
      px: x,
      pz: z,
      a: homeFace(s),
      hp: C.truck.hp,
      hit: -9,
      vis: 0,
      st: 'home',
      sector: -1,
      loaded: false,
      path: [],
      replacedIn: 0,
    };
  }
  const IN_FRONT_OF_HEADQUARTERS = 5;
  const BEHIND_GARRISON = 4;
  function arrivalSpot(G: Match, s: Side, k: Kind, dx: number, garrison?: Garrison): XZ {
    const battlefield = fieldOf(G);
    if (garrison)
      return nearFree(battlefield, k, garrison.x + dx, garrison.z + forward(s) * BEHIND_GARRISON);
    const { x, z } = battlefield.headquarters[s];
    return [x + dx, z - forward(s) * IN_FRONT_OF_HEADQUARTERS];
  }
  function spawn(G: Match, s: Side, k: Kind, dx = 0, garrison?: Garrison) {
    const [x, z] = arrivalSpot(G, s, k, dx, garrison);
    const a = homeFace(s);
    G.units.push({
      id: G.ids++,
      s,
      k,
      x,
      z,
      px: x,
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
    G.sd[s].sup = Math.min(C.mostSupplies, G.sd[s].sup + U[q.k].cost);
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
  const canRaze = ({ k }: Unit) => k !== 'mg';
  function attack(G: Match, u: Unit, id: number) {
    if (u.st === 'retreat') return false;
    if (target(G, id)?.k === 'garrison' && !canRaze(u)) return false;
    u.want = null;
    u.focus = id;
    u.rp = 0;
    delete u.am;
    return true;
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
  const openGarrisons = (G: Match, s: Side) =>
    G.garrisons.filter((garrison) => garrison.s === s && !garrison.isLocked && garrison.hp > 0);
  function nearestRefuge(G: Match, u: Unit): Garrison | undefined {
    const [nearest] = openGarrisons(G, u.s).sort((a, b) => D(u, a) - D(u, b));
    const isNearer = nearest && D(u, nearest) < D(u, fieldOf(G).headquarters[u.s]);
    return isNearer ? nearest : undefined;
  }
  const METRES_BETWEEN_RETREATED = 2.4;
  function runToRefuge(G: Match, u: Unit) {
    const refuge = nearestRefuge(G, u);
    if (refuge) u.refuge = refuge.id;
    else delete u.refuge;
    const dx = ((u.id % 5) - 2) * METRES_BETWEEN_RETREATED;
    u.path = path(fieldOf(G), u.k, u.x, u.z, ...arrivalSpot(G, u.s, u.k, dx, refuge));
    return refuge;
  }
  function pickRefugeAgain(G: Match, u: Unit) {
    if (u.st !== 'retreat' || !u.refuge) return;
    if (openGarrisons(G, u.s).some(({ id }) => id === u.refuge)) return;
    const refuge = runToRefuge(G, u);
    G.ev.push({ k: 'rerouted', s: u.s, id: u.id, ...(refuge && { i: refuge.sector }) });
  }
  function retreat(G: Match, u: Unit) {
    u.focus = 0;
    u.want = null;
    u.goal = -1;
    u.cov = -1;
    u.set = 0;
    u.sup = 0;
    delete u.am;
    u.st = 'retreat';
    runToRefuge(G, u);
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
  function hurtTruck(G: Match, truck: Truck, dmg: number) {
    if (truck.hp <= 0) return;
    truck.hp -= dmg;
    truck.hit = G.t;
    if (truck.hp > 0) return;
    const { s, x, z, a } = truck;
    Object.assign(truck, newTruck(G.map, s), {
      st: 'lost',
      hp: 0,
      sector: truck.sector,
      replacedIn: C.truck.replaceSeconds,
    });
    G.ev.push({ k: 'truckLost', s, x, z, a });
  }
  function hurtNest(G: Match, nest: Nest, dmg: number) {
    if (nest.hp <= 0) return;
    nest.hp = Math.max(0, nest.hp - dmg);
    nest.hit = G.t;
    if (nest.hp > 0) return;
    nest.tgt = 0;
    const { s, x, z } = nest;
    G.ev.push({ k: 'nestLost', s, x, z });
  }
  const bulletShare = (e: Target, onTank: number) => {
    if (e.k === 'nest') return C.nest.bulletShare;
    return e.k === 'tank' ? onTank : 1;
  };
  function hurtTarget(G: Match, e: Target, dmg: number, f: Pos, sup = 0) {
    if (e.k === 'truck') hurtTruck(G, e, dmg);
    else if (e.k === 'nest') hurtNest(G, e, dmg);
    else if (e.k !== 'garrison') hurt(G, e, dmg, f, sup);
  }
  function blast(
    G: Match,
    s: Side,
    x: number,
    z: number,
    r: number,
    dmg: number,
    sup: number,
    hardDmg: number,
    pierce: number,
  ) {
    G.ev.push({ k: 'boom', x, z, r });
    const f = { x, z };
    for (const u of G.units) {
      const d = hyp(u.x - x, u.z - z);
      if (u.s === s || d > r + (u.k === 'tank' ? 1.2 : 0.4)) continue;
      const q = 1 - 0.6 * Math.min(1, d / r);
      if (u.k === 'tank') hurt(G, u, hardDmg * q, f);
      else hurt(G, u, dmg * q, f, sup, pierce);
    }
    for (const truck of G.trucks) {
      const d = D(truck, f);
      if (truck.s === s || !isOnTheRoad(truck) || d > r + 1) continue;
      hurtTruck(G, truck, dmg * (1 - 0.6 * Math.min(1, d / r)));
    }
    for (const nest of G.nests) {
      const d = D(nest, f);
      if (nest.s !== s && d < r + C.nest.radius)
        hurtNest(G, nest, hardDmg * (1 - 0.6 * Math.min(1, d / r)));
    }
  }

  const STEPS_PER_NEST_BURST = Math.round(C.nest.burstSeconds / C.dt);
  function shootFromNests(G: Match) {
    const { rng, damage, tankDamage, suppression } = C.nest;
    for (const nest of G.nests) {
      if (nest.hp <= 0) continue;
      const [e] = G.units
        .filter((u) => u.s !== nest.s && u.hp > 0 && u.vis && D(u, nest) < rng && los(G, nest, u))
        .sort((a, b) => D(a, nest) - D(b, nest));
      nest.tgt = e ? e.id : 0;
      if (!e) continue;
      nest.fire = G.t;
      hurt(G, e, e.k === 'tank' ? tankDamage : damage, nest, suppression);
      const { id, s, x, z } = nest;
      G.ev.push({ k: 'shot', s, id, to: e.id, w: 'mg', x, z, X: e.x, Z: e.z, h: 1.2 });
    }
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
      const crate = crateIn(G, i);
      if (crate) Object.assign(crate, { looted: 0, built: 0 });
      const next = G.sectors[i + forward(s)];
      if (next && next.own !== s) {
        next.opensAt = G.t + C.sectorPauseSeconds;
        if (G.attacker === s) G.left += C.breakthrough.secondsPerSector;
      }
      G.ev.push({ k: 'sector', s, i });
    });
  }
  function truckBlock(G: Match, s: Side, sector: number): TruckBlock | null {
    if (G.sectors[sector].own === s) return null;
    if (isDefender(G, s)) return { why: 'fallen' };
    return { why: 'notOurs', takeFirst: nextToTake(G, s) };
  }
  const garrisonIn = (G: Match, sector: number) =>
    G.garrisons.find((garrison) => garrison.sector === sector);
  function buildBlock(G: Match, s: Side, sector: number): BuildBlock | null {
    const notOurs = truckBlock(G, s, sector);
    if (notOurs) return notOurs;
    if (garrisonIn(G, sector)) return { why: 'alreadyBuilt' };
    return crateIn(G, sector) ? null : { why: 'noCrate' };
  }
  function rallyBlock(G: Match, s: Side, sector: number): RallyBlock | null {
    const notOurs = truckBlock(G, s, sector);
    if (notOurs) return notOurs;
    const garrison = garrisonIn(G, sector);
    if (!garrison) return { why: 'noGarrison' };
    return garrison.isLocked ? { why: 'locked' } : null;
  }
  function setRally(G: Match, s: Side, sector: number) {
    if (rallyBlock(G, s, sector)) return false;
    G.sd[s].rally = garrisonIn(G, sector)!.id;
    return true;
  }
  function clearRally(G: Match, s: Side) {
    G.sd[s].rally = 0;
  }
  const rallyPoint = (G: Match, s: Side) => G.garrisons.find(({ id }) => id === G.sd[s].rally);
  const arrivalPoint = (G: Match, s: Side) =>
    openGarrisons(G, s).find(({ id }) => id === G.sd[s].rally);
  const BESIDE_METRES = 2.8;
  const PLACES_AROUND = 6;
  const ROOM_FOR_A_SQUAD = 2.6;
  function openPlaceBeside(G: Match, u: Unit, crate: Crate): XZ {
    const comrades = G.units.filter((o) => o !== u && o.s === u.s);
    const straight = ang(crate, u);
    const places = Array.from({ length: PLACES_AROUND }, (_, i): XZ => {
      const turns = i % 2 ? (i + 1) / 2 : -i / 2;
      const angle = straight + (turns * 2 * Math.PI) / PLACES_AROUND;
      return [crate.x + Math.sin(angle) * BESIDE_METRES, crate.z + Math.cos(angle) * BESIDE_METRES];
    });
    const isTaken = ([x, z]: XZ) =>
      comrades.some((o) => {
        const [goalX, goalZ] = o.path.at(-1) ?? [o.x, o.z];
        return hyp(goalX - x, goalZ - z) < ROOM_FOR_A_SQUAD;
      });
    const battlefield = fieldOf(G);
    return places.find((place) => free(battlefield, u.k, ...place) && !isTaken(place)) ?? places[0];
  }
  function workOn(G: Match, u: Unit, crate: Crate) {
    if (u.k !== 'inf') return false;
    const cover = slotNear(G, u, crate.x, crate.z, C.crate.reach - 0.5, homeFace(u.s));
    if (cover) return move(G, u, cover.x, cover.z);
    return move(G, u, ...openPlaceBeside(G, u, crate), false);
  }
  function sendTruck(G: Match, s: Side, sector: number) {
    if (truckBlock(G, s, sector)) return false;
    const truck = G.trucks[s];
    if (truck.sector === sector) return true;
    truck.sector = sector;
    if (truck.st === 'out' && isWanted(G, truck)) driveOut(G, truck);
    else direct(G, truck);
    return true;
  }
  function recallTruck(G: Match, s: Side) {
    const truck = G.trucks[s];
    if (truck.sector < 0) return false;
    truck.sector = -1;
    direct(G, truck);
    return true;
  }
  const FOR_NOBODY = -1;
  const crateIn = (G: Match, sector: number) => G.crates.find((crate) => crate.sector === sector);
  const dropInto = (G: Match, sector: number) => G.drops.find((drop) => drop.sector === sector);
  const isSupplied = (G: Match, sector: number) =>
    !!(crateIn(G, sector) ?? garrisonIn(G, sector) ?? dropInto(G, sector));
  function dropBlock(G: Match, s: Side, sector: number): DropBlock | null {
    const { sup, dropReadyAt } = G.sd[s];
    const outOfRange = canAdvanceInto(G, s, sector) ? null : truckBlock(G, s, sector);
    if (outOfRange) return outOfRange;
    if (G.t < dropReadyAt) return { why: 'coolingDown', secondsLeft: dropReadyAt - G.t };
    if (isSupplied(G, sector)) return { why: 'alreadySupplied' };
    return sup < C.drop.cost ? { why: 'tooExpensive', missing: C.drop.cost - sup } : null;
  }
  function callDrop(G: Match, s: Side, sector: number) {
    if (dropBlock(G, s, sector)) return false;
    const { x, z } = fieldOf(G).sectors[sector].depots[s];
    G.sd[s].sup -= C.drop.cost;
    G.sd[s].dropReadyAt = G.t + C.drop.secondsBetween;
    G.drops.push({ id: G.ids++, s, sector, x, z, landsIn: C.drop.fallSeconds });
    G.ev.push({ k: 'dropCalled', s, i: sector, x, z });
    return true;
  }
  const hasLanded = ({ landsIn }: Drop) => landsIn < C.dt / 2;
  function fall(G: Match) {
    for (const drop of G.drops) {
      drop.landsIn -= C.dt;
      if (!hasLanded(drop)) continue;
      const { id, s, sector, x, z } = drop;
      G.crates.push(newCrate(id, canAdvanceInto(G, s, sector) ? s : FOR_NOBODY, sector, { x, z }));
      G.ev.push({ k: 'crate', s, i: sector, x, z, isByAir: true });
    }
    G.drops = G.drops.filter((drop) => !hasLanded(drop));
  }
  const newCrate = (id: number, waitsFor: number, sector: number, { x, z }: Pos): Crate => ({
    id,
    waitsFor,
    sector,
    x,
    z,
    looted: 0,
    built: 0,
    con: false,
  });
  const isWanted = (G: Match, { s, sector }: Truck) =>
    sector >= 0 && G.sectors[sector].own === s && !isSupplied(G, sector);
  const truckRoute = (G: Match, from: XZ, to: XZ) => path(fieldOf(G), 'tank', ...from, ...to);
  function driveOut(G: Match, truck: Truck) {
    const { s, st, sector } = truck;
    const { x, z } = fieldOf(G).sectors[sector].depots[s];
    const gate = truckGate(G.map, s);
    if (st === 'home') {
      Object.assign(truck, { loaded: true, hp: C.truck.hp });
      truck.path = [gate, ...truckRoute(G, gate, [x, z])];
    } else truck.path = truckRoute(G, [truck.x, truck.z], [x, z]);
    truck.st = 'out';
  }
  function driveHome(G: Match, truck: Truck) {
    const { x, z } = truckPark(G.map, truck.s);
    truck.path = [...truckRoute(G, [truck.x, truck.z], truckGate(G.map, truck.s)), [x, z]];
    truck.st = 'back';
  }
  function direct(G: Match, truck: Truck) {
    const { st, loaded } = truck;
    if (!isWanted(G, truck)) {
      if (st === 'out') driveHome(G, truck);
    } else if (st === 'home' || (st === 'back' && loaded)) driveOut(G, truck);
  }
  const REACHED_METRES = 1.5;
  const SLOWEST_IN_A_TURN = 0.35;
  function drive(truck: Truck) {
    const { dt } = C;
    const { speed, turnRate } = C.truck;
    const [next] = truck.path;
    if (!next) return;
    const [x, z] = next;
    const turn = wrap(ang(truck, { x, z }) - truck.a);
    truck.a = wrap(truck.a + clamp(turn, -turnRate * dt, turnRate * dt));
    const metres = speed * dt * clamp(1.2 - Math.abs(turn), SLOWEST_IN_A_TURN, 1);
    truck.x += Math.sin(truck.a) * metres;
    truck.z += Math.cos(truck.a) * metres;
    if (hyp(x - truck.x, z - truck.z) < REACHED_METRES) truck.path.shift();
  }
  const STEPS_BETWEEN_ROAD_CHECKS = 10;
  function keepToTheRoad(G: Match, truck: Truck) {
    const [next, ...rest] = truck.path;
    const isDue = Math.round(G.t / C.dt) % STEPS_BETWEEN_ROAD_CHECKS === 0;
    if (!next || !isDue || clear(fieldOf(G), 'tank', truck.x, truck.z, ...next)) return;
    truck.path = [...truckRoute(G, [truck.x, truck.z], next), ...rest];
  }
  const UNLOADING_METRES = 4;
  function unload(G: Match, truck: Truck) {
    const { s, sector } = truck;
    const { x, z } = fieldOf(G).sectors[sector].depots[s];
    if (D(truck, { x, z }) > UNLOADING_METRES) return;
    G.crates.push(newCrate(G.ids++, FOR_NOBODY, sector, { x, z }));
    truck.loaded = false;
    G.ev.push({ k: 'crate', s, i: sector, x, z });
  }
  function runTruck(G: Match, truck: Truck) {
    const { s, sector } = truck;
    truck.px = truck.x;
    truck.pz = truck.z;
    if (truck.st === 'lost') {
      truck.replacedIn = Math.max(0, truck.replacedIn - C.dt);
      if (truck.replacedIn > 0) return;
      Object.assign(truck, newTruck(G.map, s), { sector });
      G.ev.push({ k: 'truckReady', s });
    }
    if (truck.st === 'out' && G.sectors[sector].own !== s)
      G.ev.push({ k: 'truckTurned', s, i: sector, x: truck.x, z: truck.z });
    direct(G, truck);
    keepToTheRoad(G, truck);
    drive(truck);
    if (truck.st === 'out') unload(G, truck);
    if (truck.st === 'back' && !truck.path.length)
      Object.assign(truck, newTruck(G.map, s), { sector, px: truck.px, pz: truck.pz });
  }
  const isBeside = (u: Unit, place: Pos, reach: number) =>
    u.k !== 'tank' && u.st !== 'retreat' && D(u, place) < reach;
  const canWork = (u: Unit) => u.k === 'inf' && u.st === 'idle' && u.sup < C.pin;
  const workersAt = (G: Match, s: Side, place: Pos) =>
    G.units.filter((u) => u.s === s && canWork(u) && isBeside(u, place, C.crate.reach));
  function tendCrate(G: Match, crate: Crate) {
    const { sector, x, z } = crate;
    const { own } = G.sectors[sector];
    if (crate.waitsFor === own) crate.waitsFor = FOR_NOBODY;
    const beside = G.units.filter((u) => isBeside(u, crate, C.crate.reach));
    const raiders = beside.filter(({ s }) => s !== own && s !== crate.waitsFor);
    const owners = beside.filter(({ s }) => s === own);
    crate.con = new Set(beside.map(({ s }) => s)).size > 1;
    if (crate.con) return;
    const share = C.dt / C.crate.lootSeconds;
    crate.looted = raiders.some(canWork) ? crate.looted + share : Math.max(0, crate.looted - share);
    if (owners.some(canWork) && !garrisonIn(G, sector))
      crate.built += C.dt / C.garrison.buildSeconds;
    if (crate.built >= 1) {
      G.garrisons.push(newGarrison(G, own, crate));
      G.ev.push({ k: 'built', s: own, i: sector, x, z });
    }
    if (crate.looted < 1) return;
    const [{ s }] = raiders;
    G.sd[s].sup = Math.min(C.mostSupplies, G.sd[s].sup + C.crate.lootSupplies);
    G.ev.push({ k: 'looted', s, i: sector, x, z });
  }
  const newGarrison = (G: Match, s: Side, { sector, x, z }: Crate): Garrison => ({
    k: 'garrison',
    id: G.ids++,
    s,
    sector,
    x,
    z,
    hp: C.garrison.hp,
    razed: 0,
    isLocked: false,
    isDefended: false,
  });
  function lossOf(G: Match, { s, sector, hp, razed }: Garrison): GarrisonLoss | null {
    if (G.sectors[sector].own !== s) return 'sector';
    if (hp <= 0) return 'shells';
    return razed >= 1 ? 'raid' : null;
  }
  function lockGarrison(G: Match, garrison: Garrison) {
    const { s, sector: i, x, z } = garrison;
    const isLocked = G.units.some(
      (u) => u.s !== s && u.st !== 'retreat' && D(u, garrison) < C.garrison.lockMetres,
    );
    if (isLocked === garrison.isLocked) return;
    garrison.isLocked = isLocked;
    G.ev.push({ k: isLocked ? 'locked' : 'unlocked', s, i, x, z });
  }
  function razeGarrison(G: Match, garrison: Garrison) {
    const beside = G.units.filter((u) => isBeside(u, garrison, C.garrison.reach));
    const isRaided = beside.some((u) => u.s !== garrison.s && canWork(u));
    garrison.isDefended = beside.some(({ s }) => s === garrison.s);
    const share = C.dt / C.garrison.razeSeconds;
    if (!isRaided) garrison.razed = Math.max(0, garrison.razed - share);
    else if (!garrison.isDefended) garrison.razed += share;
  }
  function tendGarrison(G: Match, garrison: Garrison) {
    razeGarrison(G, garrison);
    const why = lossOf(G, garrison);
    if (!why) {
      lockGarrison(G, garrison);
      return;
    }
    const { s, sector: i, x, z } = garrison;
    const wasRallyPoint = rallyPoint(G, s) === garrison;
    G.garrisons = G.garrisons.filter((other) => other !== garrison);
    G.ev.push({ k: 'garrisonLost', s, i, x, z, why });
    if (!wasRallyPoint) return;
    clearRally(G, s);
    G.ev.push({ k: 'rallyLost', s, i });
  }
  function runSupply(G: Match) {
    fall(G);
    for (const truck of G.trucks) runTruck(G, truck);
    for (const crate of G.crates) tendCrate(G, crate);
    G.crates = G.crates.filter((crate) => crate.looted < 1 && crate.built < 1);
    for (const garrison of G.garrisons) tendGarrison(G, garrison);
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
  function winnerOnTime(G: Match) {
    if (G.attacker !== null) return 1 - G.attacker;
    const [south, north] = [held(G, 0), held(G, 1)];
    if (south === north) return null;
    return south > north ? 0 : 1;
  }
  const conquerors = (G: Match) => (G.attacker === null ? [0, 1] : [G.attacker]);
  function judge(G: Match) {
    const conqueror = conquerors(G).find((s) => held(G, s) === G.sectors.length);
    if (conqueror !== undefined) G.over = { win: conqueror, t: G.t };
    else if (!G.left) G.over = { win: winnerOnTime(G), t: G.t };
  }

  // --- one simulation step ---
  function step(G: Match) {
    if (G.over) return;
    const { dt } = C;
    const wasOpen = G.sectors.map((_, i) => isOpen(G, i));
    const wasPreparing = preparationLeft(G) > 0;
    G.t += dt;
    const isPreparing = preparationLeft(G) > 0;
    if (wasPreparing && !isPreparing) landFirstWave(G, G.attacker!);
    const isEnemyWaiting = !!G.hold || isPreparing;
    G.sectors.forEach((_, i) => {
      if (!wasOpen[i] && isOpen(G, i)) G.ev.push({ k: 'open', i });
    });
    const tk = Math.round(G.t / dt);
    for (const s of [0, 1]) {
      const sd = G.sd[s];
      if (!(s && isEnemyWaiting))
        sd.sup = Math.min(
          C.mostSupplies,
          sd.sup + (C.income + held(G, s) * C.perSector) * (s ? C.diff[G.diff].inc : 1) * dt,
        );
      const [q] = sd.q;
      if (q) q.t -= dt;
      if (q && q.t <= 0) {
        sd.q.shift();
        const garrison = arrivalPoint(G, s);
        spawn(G, s, q.k, ((G.ids % 3) - 1) * 3.5, garrison);
        G.ev.push({ k: 'spawn', s, u: q.k, ...(garrison && { i: garrison.sector }) });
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
    if (tk % STEPS_PER_NEST_BURST === 0) shootFromNests(G);
    G.pt.forEach((_, i) => contest(G, i));
    moveFront(G);
    recordFront(G);
    runSupply(G);
    if (!isEnemyWaiting) runClock(G);
    judge(G);
    if (!isEnemyWaiting && !G.over) ai(G, 1, C.diff[G.diff]);
  }
  const sightOf = (e: Watcher) => (e.k === 'truck' || e.k === 'nest' ? C[e.k].see : U[e.k].see);
  function look(G: Match) {
    const { headquarters } = fieldOf(G);
    const eyes = targets(G);
    for (const u of eyes) {
      const o = 1 - u.s;
      const secondsSinceShot = G.t - ((u.k !== 'truck' && u.fire) || -9);
      u.vis =
        (secondsSinceShot < 1 && eyes.some((e) => e.s === o && D(e, u) < 32)) ||
        eyes.some((e) => e.s === o && D(e, u) < sightOf(e) && los(G, e, u)) ||
        D(headquarters[o], u) < 22
          ? 1
          : 0;
    }
  }

  function garrisonInRange(G: Match, u: Unit) {
    const inRange = G.garrisons.filter(
      (garrison) =>
        garrison.s !== u.s && garrison.hp > 0 && D(u, garrison) < U[u.k].rng && los(G, u, garrison),
    );
    return inRange.find(({ id }) => id === u.focus) ?? inRange[0] ?? null;
  }
  function pick(G: Match, u: Unit): Target | null {
    const garrison = u.k === 'tank' ? garrisonInRange(G, u) : null;
    if (garrison && garrison.id === u.focus) return garrison;
    return pickMoving(G, u) ?? garrison;
  }
  function pickMoving(G: Match, u: Unit) {
    const S = U[u.k];
    const f = u.focus && target(G, u.focus);
    let best: Watcher | null = null;
    let m = 1e9;
    for (const e of targets(G)) {
      if (e.s === u.s || !e.vis || e.hp <= 0) continue;
      const d = D(u, e);
      if (d > S.rng || !los(G, u, e)) continue;
      const tankBias = u.k === 'tank' ? -8 : 25;
      let w = d + (e.k === 'tank' ? tankBias : 0);
      if (e.k === 'truck') w += C.truck.aimPenaltyMetres;
      else if (e.k === 'nest') w += u.k === 'tank' ? 0 : C.nest.aimPenaltyMetres;
      else w += (e.st === 'retreat' ? 6 : 0) + (covered(G, e, u) ? 4 : 0);
      if (u.k === 'mg' && Math.abs(wrap(ang(u, e) - u.a)) > S.arc!) w += 40;
      if (f && e.id === f.id) w -= 100;
      if (w < m) {
        m = w;
        best = e;
      }
    }
    return best;
  }
  const shot = (G: Match, u: Unit, e: Target, w: Weapon) => {
    u.fire = G.t;
    G.ev.push({ k: 'shot', s: u.s, id: u.id, to: e.id, w, x: u.x, z: u.z, X: e.x, Z: e.z });
  };

  const PUSHED_PER_STEP = 0.4;
  function makeWayForTrucks(G: Match, u: Unit) {
    for (const truck of G.trucks) {
      const d = D(u, truck);
      const room = (U[u.k].r + C.truck.radius) * 0.8;
      if (!isOnTheRoad(truck) || d >= room || d < 0.01) continue;
      const push = (room - d) * PUSHED_PER_STEP;
      const x = u.x + ((u.x - truck.x) / d) * push;
      const z = u.z + ((u.z - truck.z) / d) * push;
      if (free(fieldOf(G), u.k, x, z)) Object.assign(u, { x, z });
    }
  }
  const NEST_THROW_METRES = C.gren.rng - 1;
  function throwAtFocusedNest(G: Match, u: Unit, pinned: boolean) {
    if (u.k !== 'inf' || u.want || u.gcd > 0 || pinned || !u.focus) return;
    const nest = target(G, u.focus);
    if (nest?.k === 'nest' && D(u, nest) <= C.gren.rng) u.want = [nest.x, nest.z];
  }
  function attackReach(u: Unit, e: Target) {
    if (u.k !== 'inf') return U[u.k].rng * 0.8;
    if (e.k === 'nest') return NEST_THROW_METRES;
    if (e.k === 'garrison') return RAZING_METRES;
    return e.k === 'inf' || e.k === 'truck' ? 13 : 8;
  }
  const repathDue = (u: Unit, dt: number) => {
    u.rp = (u.rp || 0) - dt;
    return u.rp <= 0;
  };
  const RAZING_METRES = 2.5;
  const isAtRefuge = (G: Match, u: Unit) =>
    [fieldOf(G).headquarters[u.s], ...openGarrisons(G, u.s)].some(
      (place) => D(u, place) < C.recover.reach,
    );
  function recover(G: Match, u: Unit) {
    const { secondsSinceHit, footPerSecond, tankPerSecond, suppliesPerHealth } = C.recover;
    const mostHealth = U[u.k].hp;
    const side = G.sd[u.s];
    const isDue = u.hp < mostHealth && G.t - u.hit > secondsSinceHit && side.sup > 1;
    if (!isDue || !isAtRefuge(G, u)) return;
    const health = (u.k === 'tank' ? tankPerSecond : footPerSecond) * C.dt;
    u.hp = Math.min(mostHealth, u.hp + health);
    side.sup -= health * suppliesPerHealth;
  }
  function unit(G: Match, u: Unit, dt: number, tk: number) {
    const S = U[u.k];
    const battlefield = fieldOf(G);
    for (const k of ['cd', 'cx', 'gcd', 'acd'] as const) if (u[k] > 0) u[k] -= dt;
    if (G.t - u.sh > 1.2) u.sup = Math.max(0, u.sup - 17 * dt);
    const pinned = u.sup >= C.pin && u.st !== 'retreat';
    const prone = u.sup >= C.prone && u.st !== 'retreat';
    recover(G, u);
    pickRefugeAgain(G, u);
    if (u.focus && !target(G, u.focus)) u.focus = 0;
    throwAtFocusedNest(G, u, pinned);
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
      const e = target(G, u.focus)!;
      const near = attackReach(u, e);
      const isVisible = e.k === 'garrison' || e.vis;
      const seen = isVisible && D(u, e) < near && los(G, u, e);
      if (seen) {
        if (u.st === 'move') {
          u.st = 'idle';
          u.path = [];
          u.goal = -1;
        }
      } else if (!(u.k === 'mg' && u.set > 0 && isVisible && D(u, e) < S.rng && los(G, u, e))) {
        u.path = path(battlefield, u.k, u.x, u.z, e.x, e.z);
        u.st = 'move';
        u.cov = -1;
        u.goal = -1;
        u.set = 0;
      }
    }
    // attack-move: stop for an enemy this squad can hurt, go on a second after the last one is gone
    if (u.am) {
      const e = u.tgt && target(G, u.tgt);
      if (
        e &&
        e.hp > 0 &&
        (e.k !== 'nest' || u.k === 'tank') &&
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
          delete u.refuge;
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
    if (u.cov < 0 || u.st === 'move') makeWayForTrucks(G, u);
    if (u.st === 'retreat') {
      u.tgt = 0;
      return;
    }
    const moving = u.st === 'move';
    if (tk % 5 === u.id % 5) {
      const e = pick(G, u);
      u.tgt = e ? e.id : 0;
    }
    const e = u.tgt && target(G, u.tgt);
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
        hurtTarget(G, e, S.dps! * 0.2 * q * bulletShare(e, 0.05), u, 8.5 * (prone ? 0.4 : 1));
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
        hurtTarget(G, e, S.dps! * 0.5 * q * fl * bulletShare(e, 0.03), u, 1.5);
      }
    } else {
      const w = e ? ang(u, e) : u.a;
      const q = wrap(w - u.ta);
      u.ta = wrap(u.ta + clamp(q, -2.2 * dt, 2.2 * dt));
      if (!e || Math.abs(wrap(w - u.ta)) > 0.15) return;
      if (u.cx <= 0 && e.k !== 'tank' && e.k !== 'garrison' && D(u, e) < 17) {
        u.cx = 0.25;
        shot(G, u, e, 'mg');
        hurtTarget(G, e, 1.3 * bulletShare(e, 1), u, 3);
      }
      if (u.cd <= 0) {
        u.cd = C.shell.cd;
        shot(G, u, e, 'cannon');
        if (e.k === 'tank') {
          const h = armor(e, u);
          hurt(G, e, C.shell.tank[h], u);
          G.ev.push({ k: 'boom', x: e.x, z: e.z, r: 1.6, hit: h });
        } else if (e.k === 'garrison') {
          e.hp -= C.shell.dmg;
          blast(G, u.s, e.x, e.z, C.shell.r, C.shell.dmg, 28, 40, 0.7);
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
      !isOurSector && point.own === enemy && firstOwner(G, place.sector) !== enemy;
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

  const isNotRetreating = ({ st }: Unit) => st !== 'retreat';
  const squadsAround = (squads: Unit[], place: Pos, metres: number) =>
    squads.filter((u) => isNotRetreating(u) && D(u, place) < metres).length;
  function destinationOf({ am, path: way, x, z }: Unit): Pos {
    const [goalX, goalZ] = am ?? way.at(-1) ?? [x, z];
    return { x: goalX, z: goalZ };
  }
  const isBoundFor = (u: Unit, place: Pos, metres: number) =>
    isNotRetreating(u) && D(destinationOf(u), place) < metres;
  const comradesBoundFor = (u: Unit, mine: Unit[], place: Pos, metres: number) =>
    mine.filter((o) => o !== u && isBoundFor(o, place, metres)).length;
  function ownSectorsFromTheFront(G: Match, s: Side) {
    const sectors = G.sectors.flatMap(({ own }, i) => (own === s ? [i] : []));
    return s ? sectors : sectors.reverse();
  }
  function metresFromRoad(place: Pos, from: Pos, to: Pos) {
    const length = D(from, to) || 1;
    const along =
      ((place.x - from.x) * (to.x - from.x) + (place.z - from.z) * (to.z - from.z)) / length;
    const share = clamp(along / length, 0, 1);
    return D(place, { x: lerp(from.x, to.x, share), z: lerp(from.z, to.z, share) });
  }
  function isRoadCut(G: Match, s: Side, sector: number, foe: Unit[]) {
    const { headquarters, sectors } = fieldOf(G);
    const depot = sectors[sector].depots[s];
    return (
      G.trucks[s].st === 'lost' ||
      foe.some(
        (e) =>
          isNotRetreating(e) && metresFromRoad(e, headquarters[s], depot) < C.bot.roadDangerMetres,
      )
    );
  }
  function isBeachheadWon(G: Match, s: Side, sector: number) {
    const { strongpoints } = fieldOf(G);
    const inside = G.pt.filter((_, i) => strongpoints[i].sector === sector);
    return inside.filter(({ own }) => own === s).length >= inside.length * C.bot.beachheadShare;
  }
  function directDrops(G: Match, s: Side, foe: Unit[], isSafe: (sector: number) => boolean) {
    if (G.sd[s].sup < C.drop.cost) return;
    const landing = held(G, s) ? -1 : nextToTake(G, s);
    if (landing >= 0) {
      if (isBeachheadWon(G, s, landing) && isSafe(landing)) callDrop(G, s, landing);
      return;
    }
    const cutOff = ownSectorsFromTheFront(G, s)
      .slice(0, C.bot.sectorsToSupply)
      .find((sector) => !isSupplied(G, sector) && isSafe(sector) && isRoadCut(G, s, sector, foe));
    if (cutOff !== undefined) callDrop(G, s, cutOff);
  }
  function directSupply(G: Match, s: Side, foe: Unit[]) {
    const sectors = ownSectorsFromTheFront(G, s);
    const isSafe = (sector: number) =>
      !squadsAround(foe, fieldOf(G).sectors[sector].depots[s], C.garrison.lockMetres);
    const needy = sectors
      .slice(0, C.bot.sectorsToSupply)
      .find((sector) => !isSupplied(G, sector) && isSafe(sector));
    const truck = G.trucks[s];
    if (needy !== undefined) sendTruck(G, s, needy);
    else if (isWanted(G, truck) && !isSafe(truck.sector)) recallTruck(G, s);
    directDrops(G, s, foe, isSafe);
    const rally = sectors.find((sector) => !rallyBlock(G, s, sector));
    if (rally !== undefined) setRally(G, s, rally);
  }
  function buildNearby(G: Match, u: Unit, mine: Unit[], foe: Unit[]) {
    if (u.k !== 'inf' || u.focus) return false;
    const { reach } = C.crate;
    const [crate] = G.crates
      .filter(
        (known) =>
          !buildBlock(G, u.s, known.sector) &&
          D(u, known) < C.bot.buildMetres &&
          !squadsAround(foe, known, C.garrison.lockMetres),
      )
      .sort((a, b) => D(u, a) - D(u, b));
    if (!crate) return false;
    if (isBoundFor(u, crate, reach)) return true;
    const infantry = mine.filter(({ k }) => k === 'inf');
    const isNearest = !infantry.some((o) => isNotRetreating(o) && D(o, crate) < D(u, crate));
    return isNearest && !comradesBoundFor(u, infantry, crate, reach) && workOn(G, u, crate);
  }
  function protectGarrison(G: Match, u: Unit, mine: Unit[], foe: Unit[]) {
    const { mostProtectors, protectMetres } = C.bot;
    const { lockMetres, reach } = C.garrison;
    const garrison = G.garrisons.find(
      (known) => known.s === u.s && known.isLocked && D(u, known) < protectMetres,
    );
    if (!garrison) return false;
    const raiders = foe
      .filter((e) => isNotRetreating(e) && D(e, garrison) < lockMetres)
      .sort((a, b) => D(u, a) - D(u, b));
    const onFoot = mine.filter(({ k }) => k !== 'tank');
    const mustBeHeld = garrison.razed > 0 || raiders.some(({ k }) => k === 'inf');
    const canHold = u.k !== 'tank' && !comradesBoundFor(u, onFoot, garrison, reach);
    const isHolding = u.k !== 'tank' && isBoundFor(u, garrison, reach);
    if (isHolding && mustBeHeld) return true;
    const isEngaging = !!u.am && isBoundFor(u, garrison, lockMetres + reach);
    const isEnough = comradesBoundFor(u, mine, garrison, lockMetres) >= mostProtectors;
    if (isEnough && !isEngaging) return false;
    if (mustBeHeld && canHold) return move(G, u, garrison.x, garrison.z, false);
    const { x, z } = raiders[0] ?? garrison;
    return isEngaging || attackMove(G, u, x, z);
  }
  const daresToHunt = (G: Match, { skill }: Bot) => rnd(G) < skill * C.bot.huntChance;
  const isUnguarded = (foe: Unit[], place: Pos) =>
    squadsAround(foe, place, C.garrison.lockMetres) <= C.bot.mostGuardsToRaid;
  const comradesAfter = (u: Unit, mine: Unit[], id: number) =>
    mine.filter((o) => o !== u && o.focus === id).length;
  function huntTruck(G: Match, u: Unit, mine: Unit[], o: Bot) {
    const { huntTruckMetres, mostTruckHunters } = C.bot;
    const truck = G.trucks[1 - u.s];
    if (!isOnTheRoad(truck) || !truck.vis || D(u, truck) > huntTruckMetres) return false;
    if (u.focus === truck.id) return true;
    if (comradesAfter(u, mine, truck.id) >= mostTruckHunters || !daresToHunt(G, o)) return false;
    return attack(G, u, truck.id);
  }
  function raidGarrison(G: Match, u: Unit, mine: Unit[], foe: Unit[], o: Bot) {
    const { raidMetres, mostRaiders } = C.bot;
    const garrison = G.garrisons.find(
      (known) => known.s !== u.s && D(u, known) < raidMetres && isUnguarded(foe, known),
    );
    if (!garrison) return false;
    if (u.focus === garrison.id) return true;
    if (comradesAfter(u, mine, garrison.id) >= mostRaiders || !daresToHunt(G, o)) return false;
    return attack(G, u, garrison.id);
  }
  function lootCrate(G: Match, u: Unit, mine: Unit[], foe: Unit[], o: Bot) {
    const { reach } = C.crate;
    const crate = G.crates.find(
      (known) =>
        G.sectors[known.sector].own !== u.s &&
        known.waitsFor !== u.s &&
        D(u, known) < C.bot.lootMetres &&
        isUnguarded(foe, known),
    );
    if (u.k !== 'inf' || !crate) return false;
    if (isBoundFor(u, crate, reach)) return true;
    if (comradesBoundFor(u, mine, crate, reach) || !daresToHunt(G, o)) return false;
    return workOn(G, u, crate);
  }
  function huntSupply(G: Match, u: Unit, mine: Unit[], foe: Unit[], o: Bot) {
    if (!canRaze(u) || u.hp < U[u.k].hp * C.bot.hunterHealth) return false;
    return (
      huntTruck(G, u, mine, o) || raidGarrison(G, u, mine, foe, o) || lootCrate(G, u, mine, foe, o)
    );
  }

  const isInSector = (G: Match, { z }: Pos, sector: number) => {
    const { south, north } = fieldOf(G).sectors[sector];
    return z <= south && z > north;
  };
  function mustFallBack(G: Match, u: Unit) {
    const isRaiding = ['garrison', 'truck'].includes(target(G, u.focus)?.k ?? '');
    if (!isDefender(G, u.s) || isRaiding) return false;
    return G.sectors.some(({ own }, i) => own !== u.s && isInSector(G, u, i));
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
      directSupply(G, s, foe);
    }
    for (const u of mine) {
      if (u.st === 'retreat' || G.t < u.think) continue;
      u.think = G.t + o.think * (0.7 + rnd(G) * 0.6);
      const S = U[u.k];
      const h = u.hp / S.hp;
      const b = nearestRefuge(G, u) ?? headquarters[s];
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
      const isFallingBack = mustFallBack(G, u);
      if (isFallingBack) u.pt = -1;
      const [nest] = nestsOf(G, 1 - s)
        .filter((guard) => D(guard, u) < C.bot.nestInSightMetres)
        .sort((a, c) => D(a, u) - D(c, u));
      if (u.k === 'inf' && !isFallingBack) {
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
        if (
          nest &&
          u.gcd <= 0 &&
          D(nest, u) < C.bot.nestGrenadeMetres &&
          rnd(G) < 0.25 + o.skill * 0.55
        ) {
          grenade(G, u, nest.x, nest.z);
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
      if (u.k === 'tank' && !isFallingBack) {
        const isFreeToSiege = !seen.some((e) => e.k !== 'inf');
        if (nest && isFreeToSiege && rnd(G) < 0.5 + o.skill * 0.4) {
          attack(G, u, nest.id);
          continue;
        }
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
      if (u.k === 'mg' && u.set > 0 && u.tgt && !isFallingBack) continue;
      if (
        protectGarrison(G, u, mine, foe) ||
        buildNearby(G, u, mine, foe) ||
        huntSupply(G, u, mine, foe, o)
      ) {
        u.pt = -1;
        continue;
      }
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
      const standOff = u.k === 'tank' ? C.bot.tankStandOffMetres : C.bot.footStandOffMetres;
      move(G, u, c.x, c.z + forward(s) * standOff);
    }
  }
  return {
    field,
    held,
    isOpen,
    touchesFront,
    nextToTake,
    landingSector,
    preparationLeft,
    captureBlock,
    truckBlock,
    sendTruck,
    recallTruck,
    isOnTheRoad,
    crateIn,
    nestsOf,
    garrisonIn,
    dropInto,
    isSupplied,
    dropBlock,
    callDrop,
    buildBlock,
    rallyBlock,
    setRally,
    clearRally,
    rallyPoint,
    arrivalPoint,
    nearestRefuge,
    workOn,
    workersAt,
    canRaze,
    target,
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
