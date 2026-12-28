// ===== TYPES =====
export type Kind = 'inf' | 'mg' | 'tank';
export type Diff = 'easy' | 'normal' | 'hard';
export type Side = number; // 0 player (blue, south), 1 AI (red, north)
export type XZ = [x: number, z: number];
export interface Pos {
  x: number;
  z: number;
}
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
export interface Obst extends Pos {
  k: string;
  w: number;
  d: number;
}
export type Cover = [x: number, z: number, a: number, k: string];
export interface Slot extends Pos {
  id: number;
  nx: number;
  nz: number;
  a: number;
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
  | { k: 'throw'; s: Side };
export interface Point {
  own: number;
  by: number;
  p: number;
  con?: boolean;
}
export interface SideState {
  sup: number;
  q: { k: Kind; t: number }[];
  kill: number;
  lost: number;
  cap: number;
  ai: number;
}
export interface Match {
  v: 2;
  rng: number;
  t: number;
  diff: Diff;
  hold: number;
  ids: number;
  units: Unit[];
  proj: Proj[];
  ev: Ev[];
  over: { win: Side; t: number } | null;
  tick: number[];
  pt: Point[];
  sd: SideState[];
}
interface Config {
  W: number;
  H: number;
  dt: number;
  tickets: number;
  bleed: number;
  capTime: number;
  capR: number;
  popMax: number;
  start: number;
  income: number;
  perPoint: number;
  base: Pos[];
  points: (Pos & { n: string })[];
  U: Record<Kind, UnitCfg>;
  gren: { rng: number; fly: number; r: number; dmg: number; cd: number };
  at: { rng: number; cd: number; dmg: number[] };
  shell: { cd: number; r: number; dmg: number; tank: number[] };
  prone: number;
  pin: number;
  obst: Obst[];
  cover: Cover[];
  diff: Record<Diff, Bot & { n: string; inc: number }>;
}

// ===== DATA: all balance numbers =====
// Metres. x is left-right, z minus = north (red base), z plus = south (blue base).
const CFG: Config = {
  W: 60,
  H: 88,
  dt: 0.05,
  tickets: 300,
  bleed: 0.3,
  capTime: 7,
  capR: 6,
  popMax: 6,
  start: 150,
  income: 3.2,
  perPoint: 0.5,
  base: [
    { x: 0, z: 37 },
    { x: 0, z: -37 },
  ],
  points: [
    { n: 'A', x: -18, z: 0 },
    { n: 'B', x: 0, z: 0 },
    { n: 'C', x: 18, z: 0 },
  ],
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
  // half the map, the other half is mirrored
  obst: [
    { k: 'house', x: -10.5, z: 14, w: 2.6, d: 2.2 },
    { k: 'house', x: 11, z: 17, w: 2.4, d: 2.6 },
    { k: 'rock', x: -23.5, z: 13, w: 2.2, d: 1.8 },
    { k: 'rock', x: 24, z: 9, w: 1.8, d: 2.2 },
    { k: 'derrick', x: -8.8, z: 3.4, w: 2.3, d: 2.3 },
    { k: 'wreck', x: 4.5, z: 24, w: 1.6, d: 2.4 },
  ],
  cover: [
    // x, z, wall angle, kind
    [-18, 3.9, 0, 'sandbags'],
    [0, 3.9, 0, 'sandbags'],
    [18, 3.9, 0, 'sandbags'],
    [-12.6, -1.5, 1.571, 'sandbags'],
    [-24.5, 4, 1.571, 'wall'],
    [4.5, 11.5, 0, 'wall'],
    [-3.5, 14, 0, 'wall'],
    [-18, 17, 0, 'wall'],
    [18, 14, 0, 'wall'],
    [11.8, 6.5, 0.6, 'wall'],
    [-3, 23, 0, 'sandbags'],
    [9, 26, 0, 'sandbags'],
  ],
  diff: {
    easy: { n: 'Mudah', inc: 0.48, think: 5.2, skill: 0.1 },
    normal: { n: 'Normal', inc: 0.62, think: 2.8, skill: 0.4 },
    hard: { n: 'Sulit', inc: 0.96, think: 1.35, skill: 0.8 },
  },
};
{
  const m = (a: number) => (a === 0 ? 0 : a);
  CFG.obst = CFG.obst.flatMap((o) => [
    o,
    { ...o, x: m(-o.x), z: m(-o.z), k: o.k === 'house' ? 'oiltank' : o.k },
  ]);
  CFG.cover = CFG.cover.flatMap((c): Cover[] => [c, [m(-c[0]), m(-c[1]), c[2], c[3]]]);
}

// ===== SIM: pure logic, no DOM. State G is plain JSON =====
const Sim = (() => {
  const C = CFG,
    U = C.U,
    HW = C.W / 2,
    HH = C.H / 2,
    hyp = Math.hypot;
  const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v),
    wrap = (a: number) => {
      while (a > Math.PI) a -= 2 * Math.PI;
      while (a < -Math.PI) a += 2 * Math.PI;
      return a;
    };
  const D = (a: Pos, b: Pos) => hyp(a.x - b.x, a.z - b.z),
    ang = (a: Pos, b: Pos) => Math.atan2(b.x - a.x, b.z - a.z);
  const rnd = (G: Match) => {
    let t = (G.rng = (G.rng + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // --- cover slots: each wall has two sides ---
  const SLOT = C.cover.flatMap(([x, z, a], i): Slot[] =>
    [1, -1].map((s) => {
      const nx = -Math.sin(a) * s,
        nz = Math.cos(a) * s;
      return { id: i * 2 + (s < 0 ? 1 : 0), x: x + nx * 1.25, z: z + nz * 1.25, nx, nz, a };
    }),
  );

  // --- walk grid, separate for men and tanks ---
  const gi = (x: number, z: number) =>
    clamp(Math.floor(x + HW), 0, C.W - 1) + clamp(Math.floor(z + HH), 0, C.H - 1) * C.W;
  const mk = (pad: number) => {
    const g = new Uint8Array(C.W * C.H);
    for (let j = 0; j < C.H; j++)
      for (let i = 0; i < C.W; i++) {
        const x = i + 0.5 - HW,
          z = j + 0.5 - HH;
        if (
          Math.abs(x) > HW - 1.5 ||
          Math.abs(z) > HH - 2 ||
          C.obst.some((o) => Math.abs(x - o.x) < o.w + pad && Math.abs(z - o.z) < o.d + pad)
        )
          g[i + j * C.W] = 1;
      }
    return g;
  };
  const GRID = { inf: mk(0.7), tank: mk(1.7) } as Record<Kind, Uint8Array>;
  GRID.mg = GRID.inf;
  const free = (g: Uint8Array, x: number, z: number) => !g[gi(x, z)];
  function clear(g: Uint8Array, x0: number, z0: number, x1: number, z1: number) {
    const n = Math.ceil(hyp(x1 - x0, z1 - z0) / 0.5);
    for (let i = 1; i <= n; i++)
      if (!free(g, x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n)) return false;
    return true;
  }
  function nearFree(g: Uint8Array, x: number, z: number): XZ {
    x = clamp(x, -HW + 2, HW - 2);
    z = clamp(z, -HH + 3, HH - 3);
    if (free(g, x, z)) return [x, z];
    for (let r = 1; r < 9; r += 0.7)
      for (let k = 0; k < 12; k++) {
        const a = k * 0.5236,
          u = x + Math.sin(a) * r,
          v = z + Math.cos(a) * r;
        if (Math.abs(u) < HW - 1.6 && Math.abs(v) < HH - 2.1 && free(g, u, v)) return [u, v];
      }
    return [x, z];
  }
  function path(kind: Kind, x0: number, z0: number, x1: number, z1: number): XZ[] {
    const g = GRID[kind],
      W = C.W,
      N = W * C.H;
    [x1, z1] = nearFree(g, x1, z1);
    if (clear(g, x0, z0, x1, z1)) return [[x1, z1]];
    const s = gi(...nearFree(g, x0, z0)),
      e = gi(x1, z1),
      ex = e % W,
      ez = (e / W) | 0,
      cost = new Float32Array(N).fill(1e9),
      from = new Int32Array(N).fill(-1),
      heap: [cost: number, cell: number][] = [[0, s]];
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
      const t = heap[0],
        l = heap.pop()!;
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
      const cx = c % W,
        cz = (c / W) | 0;
      for (let dz = -1; dz < 2; dz++)
        for (let dx = -1; dx < 2; dx++) {
          const nx = cx + dx,
            nz = cz + dz,
            n = nx + nz * W;
          if (
            (!dx && !dz) ||
            nx < 0 ||
            nz < 0 ||
            nx >= W ||
            nz >= C.H ||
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
      pts.push([(c % W) + 0.5 - HW, ((c / W) | 0) + 0.5 - HH]);
    pts.reverse();
    const out: XZ[] = [];
    let px = x0,
      pz = z0;
    for (let i = 0; i < pts.length;) {
      let j = pts.length - 1;
      while (j > i && !clear(g, px, pz, ...pts[j])) j--;
      out.push(pts[j]);
      [px, pz] = pts[j];
      i = j + 1;
    }
    return out;
  }
  function los(a: Pos, b: Pos) {
    for (const o of C.obst) {
      if (o.k === 'wreck') continue;
      let t0 = 0,
        t1 = 1,
        ok = true;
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
        let u = (c - h - p) / d,
          v = (c + h - p) / d;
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

  // --- state ---
  function newGame(seed: number, diff: Diff, guide: number | boolean): Match {
    const G: Match = {
      v: 2,
      rng: seed | 0,
      t: 0,
      diff,
      hold: guide ? 1 : 0,
      ids: 1,
      units: [],
      proj: [],
      ev: [],
      over: null,
      tick: [C.tickets, C.tickets],
      pt: C.points.map(() => ({ own: -1, by: -1, p: 0 })),
      sd: [0, 1].map(() => ({ sup: C.start, q: [], kill: 0, lost: 0, cap: 0, ai: 0 })),
    };
    for (const s of [0, 1]) for (const dx of [-4, 4]) spawn(G, s, 'inf', dx);
    return G;
  }
  function spawn(G: Match, s: Side, k: Kind, dx = 0) {
    const b = C.base[s],
      z = b.z + (s ? 5 : -5),
      a = s ? 0 : Math.PI;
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
  const men = (u: Unit) => Math.max(0, Math.ceil((u.hp / U[u.k].hp) * U[u.k].men - 0.001)),
    get = (G: Match, id: number) => G.units.find((u) => u.id === id);
  const count = (G: Match, s: Side) => G.units.filter((u) => u.s === s).length + G.sd[s].q.length;
  const can = (G: Match, s: Side, k: Kind) =>
    count(G, s) >= C.popMax ? 'full' : G.sd[s].sup < U[k].cost ? 'poor' : '';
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

  // nearest free cover slot to the target point
  function slotNear(G: Match, u: Unit, x: number, z: number, r: number, facing?: number) {
    let best: Slot | null = null,
      m = r;
    for (const q of SLOT) {
      if (
        G.units.some((o) => o.id !== u.id && (o.cov === q.id || o.goal === q.id)) ||
        !free(GRID.inf, q.x, q.z)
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
    u.focus = 0;
    u.want = null;
    u.goal = -1;
    delete u.am;
    if (snap && u.k !== 'tank') {
      const q = slotNear(G, u, x, z, 5, homeFace(u.s));
      if (q) {
        x = q.x;
        z = q.z;
        u.goal = q.id;
      }
    }
    u.path = path(u.k, u.x, u.z, x, z);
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
    const b = C.base[u.s];
    u.focus = 0;
    u.want = null;
    u.goal = -1;
    u.cov = -1;
    u.set = 0;
    u.sup = 0;
    delete u.am;
    u.st = 'retreat';
    u.path = path(u.k, u.x, u.z, b.x + ((u.id % 5) - 2) * 2.4, b.z + (u.s ? 5 : -5));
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
    return d < 1.05 ? 0 : d < 2.1 ? 1 : 2;
  };
  const covered = (u: Unit, f: Pos) => {
    if (u.cov < 0) return false;
    const q = SLOT[u.cov],
      d = D(u, f) || 1;
    return ((f.x - u.x) * -q.nx + (f.z - u.z) * -q.nz) / d > 0.35;
  };
  function hurt(G: Match, u: Unit, dmg: number, f: Pos, sup = 0, pierce = 0) {
    if (u.hp <= 0) return;
    const was = men(u),
      cv = covered(u, f);
    if (u.k !== 'tank') {
      if (cv) dmg *= pierce || 0.4;
      if (u.st === 'retreat') {
        dmg *= 0.35;
        sup = 0;
      } else if (u.sup >= C.prone) dmg *= 0.65;
      u.sup = Math.min(110, u.sup + sup * (cv ? 0.5 : 1));
      if (sup > 0.5) u.sh = G.t;
    }
    u.hp -= dmg;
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

  // --- one simulation step ---
  function step(G: Match) {
    if (G.over) return;
    const dt = C.dt;
    G.t += dt;
    const tk = Math.round(G.t / dt);
    for (const s of [0, 1]) {
      const sd = G.sd[s],
        n = G.pt.filter((p) => p.own === s).length;
      if (!(s && G.hold))
        sd.sup = Math.min(
          600,
          sd.sup + (C.income + n * C.perPoint) * (s ? C.diff[G.diff].inc : 1) * dt,
        );
      if (sd.q.length && (sd.q[0].t -= dt) <= 0) {
        const q = sd.q.shift()!;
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
    for (const p of G.proj)
      if ((p.t -= dt) <= 0) {
        if (p.k === 'at') {
          const u = get(G, p.id);
          if (u) {
            const h = armor(u, p.f);
            hurt(G, u, C.at.dmg[h], p.f);
            G.ev.push({ k: 'boom', x: u.x, z: u.z, r: 1.6, hit: h });
          }
        } else blast(G, p.s, p.x, p.z, C.gren.r, C.gren.dmg, 30, 70, 1);
      }
    G.proj = G.proj.filter((p) => p.t > 0);
    G.units = G.units.filter((u) => u.hp > 0);
    // the base shoots attackers
    if (tk % 5 === 0)
      for (const s of [0, 1]) {
        const b = C.base[s],
          e = G.units.filter((u) => u.s !== s && D(u, b) < 17).sort((a, c) => D(a, b) - D(c, b))[0];
        if (e) {
          hurt(G, e, e.k === 'tank' ? 9 : 6, b, 6);
          G.ev.push({ k: 'shot', s, w: 'mg', x: b.x, z: b.z, X: e.x, Z: e.z, h: 4 });
        }
      }
    G.pt.forEach((p, i) => {
      const c = C.points[i],
        on = [0, 1].map((s) =>
          G.units.some(
            (u) => u.s === s && u.k !== 'tank' && u.st !== 'retreat' && D(u, c) < C.capR,
          ),
        );
      p.con = on[0] && on[1];
      if (on[0] !== on[1]) {
        const s = on[0] ? 0 : 1;
        if (p.own === s) p.p = Math.max(0, p.p - dt / C.capTime);
        else {
          if (p.by !== s) {
            p.p -= (2 * dt) / C.capTime;
            if (p.p <= 0) {
              p.p = 0;
              p.by = s;
            }
          } else p.p += dt / C.capTime;
          if (p.p >= 1) {
            p.own = s;
            p.p = 0;
            p.by = -1;
            G.sd[s].cap++;
            G.ev.push({ k: 'cap', s, i });
          }
        }
      } else if (!on[0]) p.p = Math.max(0, p.p - (0.3 * dt) / C.capTime);
    });
    if (!G.hold) {
      const d = G.pt.filter((p) => p.own === 0).length - G.pt.filter((p) => p.own === 1).length;
      if (d) {
        const l = d > 0 ? 1 : 0;
        G.tick[l] = Math.max(0, G.tick[l] - Math.abs(d) * C.bleed * dt);
        if (!G.tick[l]) {
          G.over = { win: 1 - l, t: G.t };
        }
      }
      ai(G, 1, C.diff[G.diff]);
    }
  }
  function look(G: Match) {
    for (const u of G.units) {
      const o = 1 - u.s;
      u.vis =
        (G.t - (u.fire ?? -9) < 1 && G.units.some((e) => e.s === o && D(e, u) < 32)) ||
        G.units.some((e) => e.s === o && D(e, u) < U[e.k].see && los(e, u)) ||
        D(C.base[o], u) < 22
          ? 1
          : 0;
    }
  }

  function pick(G: Match, u: Unit) {
    const S = U[u.k],
      f = u.focus && get(G, u.focus);
    let best: Unit | null = null,
      m = 1e9;
    for (const e of G.units) {
      if (e.s === u.s || !e.vis || e.hp <= 0) continue;
      const d = D(u, e);
      if (d > S.rng || !los(u, e)) continue;
      let w =
        d +
        (e.k === 'tank' ? (u.k === 'tank' ? -8 : 25) : 0) +
        (e.st === 'retreat' ? 6 : 0) +
        (covered(e, u) ? 4 : 0);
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

  function unit(G: Match, u: Unit, dt: number, tk: number) {
    const S = U[u.k],
      b = C.base[u.s];
    for (const k of ['cd', 'cx', 'gcd', 'acd'] as const) if (u[k] > 0) u[k] -= dt;
    if (G.t - u.sh > 1.2) u.sup = Math.max(0, u.sup - 17 * dt);
    const pinned = u.sup >= C.pin && u.st !== 'retreat',
      prone = u.sup >= C.prone && u.st !== 'retreat';
    if (D(u, b) < 10 && G.t - u.hit > 2.5 && u.hp < S.hp && G.sd[u.s].sup > 1) {
      const h = (u.k === 'tank' ? 16 : 9) * dt;
      u.hp = Math.min(S.hp, u.hp + h);
      G.sd[u.s].sup -= h * 0.25;
    }
    // attack and grenade orders: get in range first
    if (u.focus && !get(G, u.focus)) u.focus = 0;
    if (u.want) {
      const [x, z] = u.want,
        q = { x, z };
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
      } else if ((u.rp = (u.rp || 0) - dt) <= 0) {
        u.rp = 1;
        u.path = path(u.k, u.x, u.z, x, z);
        u.st = 'move';
        u.cov = -1;
        u.goal = -1;
      }
    } else if (u.focus && (u.rp = (u.rp || 0) - dt) <= 0) {
      u.rp = 0.6;
      const e = get(G, u.focus)!,
        near = u.k === 'inf' ? (e.k === 'inf' ? 13 : 8) : S.rng * 0.8,
        seen = e.vis && D(u, e) < near && los(u, e);
      if (seen) {
        if (u.st === 'move') {
          u.st = 'idle';
          u.path = [];
          u.goal = -1;
        }
      } else if (!(u.k === 'mg' && u.set > 0 && e.vis && D(u, e) < S.rng && los(u, e))) {
        u.path = path(u.k, u.x, u.z, e.x, e.z);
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
      } else if (u.st === 'idle' && (u.rp = (u.rp || 0) - dt) <= 0) attackMove(G, u, ...u.am);
    }
    // movement
    if (u.path.length && !pinned) {
      const [x, z] = u.path[0],
        d = hyp(x - u.x, z - u.z),
        h = Math.atan2(x - u.x, z - u.z);
      let sp = S.sp * (u.st === 'retreat' ? 1.55 : prone ? 0.35 : 1);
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
            const q = SLOT[u.cov];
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
          const d = D(u, o),
            r = (S.r + U[o.k].r) * 0.8;
          if (d < r && d > 0.01) {
            const p = (r - d) * (o.k === 'tank' && u.k !== 'tank' ? 0.3 : 0.12),
              nx = u.x + ((u.x - o.x) / d) * p,
              nz = u.z + ((u.z - o.z) / d) * p;
            if (free(GRID[u.k], nx, nz)) {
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
        const d = D(u, e),
          q = (d < 14 ? 1 : 0.75) * (prone ? 0.5 : 1);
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
          (o) => o.s !== u.s && o.k === 'tank' && o.vis && D(o, u) < C.at.rng && los(o, u),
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
        const d = D(u, e),
          q =
            (men(u) / S.men) *
            (d < 8 ? 1.25 : d < 14 ? 1 : 0.65) *
            (moving ? 0.35 : 1) *
            (prone ? 0.4 : 1);
        const fl = e.k === 'mg' && Math.abs(wrap(ang(e, u) - e.a)) > U.mg.arc! ? 2.2 : 1;
        shot(G, u, e, 'inf');
        hurt(G, e, S.dps! * 0.5 * q * fl * (e.k === 'tank' ? 0.03 : 1), u, 1.5);
      }
    } else {
      const w = e ? ang(u, e) : u.a,
        q = wrap(w - u.ta);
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
          const miss = rnd(G) > (moving ? 0.5 : 0.78) ? 2 + rnd(G) * 2 : 0,
            a = rnd(G) * 6.28;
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

  // --- AI: used by the enemy, and by both sides in automated tests ---
  function ai(G: Match, s: Side, o: Bot) {
    const sd = G.sd[s],
      mine = G.units.filter((u) => u.s === s),
      foe = G.units.filter((u) => u.s !== s && u.vis),
      nk = (k: Kind) => mine.filter((u) => u.k === k).length + sd.q.filter((q) => q.k === k).length;
    if (G.t >= sd.ai) {
      sd.ai = G.t + o.think;
      const fk = (k: Kind) => foe.filter((u) => u.k === k).length;
      let k: Kind =
        nk('inf') < 2
          ? 'inf'
          : !nk('mg')
            ? 'mg'
            : fk('tank') > nk('tank') ||
                (o.skill > 0.4 && fk('mg') > 1) ||
                (G.t > 150 && !nk('tank'))
              ? 'tank'
              : nk('inf') < 3
                ? 'inf'
                : nk('tank') < 2
                  ? 'tank'
                  : 'mg';
      if (!sd.q.length) buy(G, s, k);
    }
    for (const u of mine) {
      if (u.st === 'retreat' || G.t < u.think) continue;
      u.think = G.t + o.think * (0.7 + rnd(G) * 0.6);
      const S = U[u.k],
        h = u.hp / S.hp,
        b = C.base[s],
        hot = G.t - u.hit < 3;
      if (
        hot &&
        h < (u.k === 'tank' ? 0.3 : 0.36) &&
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
          const c = wrap(ang(m, u) - m.a) >= 0 ? 1 : -1,
            a = m.a + c * 1.9;
          if (Math.abs(wrap(ang(m, u) - m.a)) < 1.1) {
            move(G, u, clamp(m.x + Math.sin(a) * 11, -27, 27), m.z + Math.cos(a) * 11, false);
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
      let best = -1,
        w = -1e9;
      G.pt.forEach((p, i) => {
        const c = C.points[i],
          al = mine.filter((q) => q !== u && q.pt === i).length,
          en = foe.filter((e) => D(e, c) < 14).length;
        const v =
          (p.own === s ? (u.k === 'mg' ? 2 : -1) : 4) +
          (p.own === 1 - s ? 1.5 : 0) -
          al * 2.6 +
          (u.k === 'inf' ? -en * 0.4 : en * 1.2) -
          D(u, c) * 0.09 +
          (u.pt === i ? 1.6 : 0) +
          rnd(G) * 1.2;
        if (v > w) {
          w = v;
          best = i;
        }
      });
      const c = C.points[best];
      if (u.pt === best && (D(u, c) < C.capR || (u.path.length && u.st === 'move'))) continue;
      u.pt = best;
      move(G, u, c.x, c.z + (u.k === 'tank' ? (s ? -8 : 8) : s ? -4 : 4));
    }
  }
  return {
    SLOT,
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
