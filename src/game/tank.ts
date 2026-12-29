import * as T from 'three';
import type { Side } from '../sim.ts';
import { TAU, clamp, hyp, lerp, wrap } from './core.ts';
import {
  TANKS,
  VT,
  WRECK,
  barG,
  hAt,
  hullG,
  isInView,
  linkI,
  tankG,
  trackPath,
  turG,
  wheelI,
} from './world.ts';

// --- tank motion ---
// g follows the ground. body sits on springs in it (yaw, pitch, roll) and holds hull, turret and barrel; tracks and wheels stay on the ground
const SZ = 1.12;
const HALF = 1.32;
const STIFF = 58;
const DAMP = 6.5; // spring: about 1.2 swings per second, settles after two
// sp: speed along the hull in m/s. pi, ro: pitch and roll with speeds vp, vr. tl, tr: metres run by each track (+x and -x side). shot: seconds since the cannon fired
interface Tank {
  s: Side;
  g: T.Group;
  body: T.Group;
  tur: T.Group;
  bar: T.Mesh;
  x: number;
  z: number;
  y?: number;
  a: number;
  ta: number;
  sp: number;
  run: number;
  pi: number;
  vp: number;
  ro: number;
  vr: number;
  tl: number;
  tr: number;
  shot: number;
  dead: number;
  spin: number;
}

const O = new T.Object3D();
const UP = new T.Vector3(0, 1, 0);
const NM = new T.Vector3();
const M = new T.Matrix4();
const HULL = new T.Matrix4();
const LIVE = new T.Color(1, 1, 1);
function build(s: Side, x: number, z: number, a: number, ta: number): Tank {
  const g = new T.Group();
  const body = new T.Group();
  const tur = new T.Group();
  const mesh = (k: T.BufferGeometry) => {
    const m = new T.Mesh(k, VT);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };
  const bar = mesh(barG[s]);
  body.rotation.order = 'YXZ';
  tur.add(mesh(turG[s]), bar);
  body.add(mesh(hullG[s]), tur);
  g.add(body);
  g.scale.setScalar(SZ);
  tankG.add(g);
  return {
    s,
    g,
    body,
    tur,
    bar,
    x,
    z,
    a,
    ta,
    sp: 0,
    run: 0,
    pi: 0,
    vp: 0,
    ro: 0,
    vr: 0,
    tl: 0,
    tr: 0,
    shot: 9,
    dead: -1,
    spin: 0,
  };
}
// Push the hull: a shell fired or taken along world heading `dir`, k 1 for its own cannon
function shove(t: Tank, dir: number, k: number) {
  const r = wrap(dir - t.a);
  t.vp -= 0.62 * k * Math.cos(r);
  t.vr += 0.5 * k * Math.sin(r);
}
function drive(t: Tank, x: number, z: number, a: number, ta: number, dt: number) {
  const s = Math.sin(t.a);
  const c = Math.cos(t.a);
  const hf = hAt(x + s * 2, z + c * 2);
  const hb = hAt(x - s * 2, z - c * 2);
  const hl = hAt(x + c * 1.3, z - s * 1.3);
  const hr = hAt(x - c * 1.3, z + s * 1.3);
  const fx = (hf - hb) / 4;
  const rx = (hl - hr) / 2.6;
  NM.set(-(fx * s + rx * c), 1, -(fx * c - rx * s)).normalize();
  O.quaternion.setFromUnitVectors(UP, NM);
  const kq = Math.min(1, dt * 8);
  const far = hyp(x - t.x, z - t.z) > 6;
  t.y = t.y === undefined ? (hf + hb) / 2 : lerp(t.y, (hf + hb) / 2, kq);
  t.g.quaternion.slerp(O.quaternion, kq);
  if (dt) {
    // The sim turns 20 times a second in steps, so headings are eased
    const turn = wrap(a - t.a) * (1 - Math.exp(-13 * dt));
    const go = far ? 0 : (x - t.x) * s + (z - t.z) * c;
    const was = t.sp;
    t.a = wrap(t.a + turn);
    t.ta = wrap(t.ta + wrap(ta - t.ta) * (1 - Math.exp(-14 * dt)));
    t.sp += (clamp(go / dt, -9, 9) - t.sp) * (1 - Math.exp(-6 * dt));
    t.run += Math.abs(go);
    t.tl += go - turn * HALF;
    t.tr += go + turn * HALF;
    t.shot += dt;
    t.vp -= (t.sp - was) * 0.085;
    t.vr += turn * t.sp * 0.05;
    if (Math.abs(t.sp) > 0.6) {
      t.vp += Math.sin(t.run * 2.3) * 0.45 * dt;
      t.vr += Math.sin(t.run * 1.7 + 1) * 0.4 * dt;
    }
    for (let i = 0, h = dt / 3; i < 3; i++) {
      t.vp += (-STIFF * t.pi - DAMP * t.vp) * h;
      t.vr += (-STIFF * t.ro - DAMP * t.vr) * h;
      t.pi = clamp(t.pi + t.vp * h, -0.16, 0.16);
      t.ro = clamp(t.ro + t.vr * h, -0.14, 0.14);
    }
  }
  t.x = x;
  t.z = z;
  t.g.position.set(x, t.y, z);
  t.body.rotation.set(t.pi, t.a, t.ro);
  t.tur.rotation.y = t.ta - t.a;
  // barrel: jumps back in a frame or two, slides out slowly
  t.bar.position.z = -0.5 * (t.shot < 0.05 ? t.shot / 0.05 : Math.exp(-(t.shot - 0.05) * 3.6));
}
// Burnt out: the turret is thrown up and lands crooked
function wreck(t: Tank) {
  t.dead = 0;
  t.spin = Math.random() < 0.5 ? -1 : 1;
  t.bar.position.z = 0;
  t.g.visible = true;
  t.g.traverse((o) => {
    if ((o as T.Mesh).isMesh) (o as T.Mesh).material = WRECK;
  });
}
function smoulder(t: Tank, dt: number) {
  t.dead += dt;
  const T0 = 1.05;
  const q = Math.min(1, t.dead / T0);
  const late = Math.max(0, t.dead - T0);
  const hop = late < 0.3 ? Math.sin((late / 0.3) * Math.PI) * 0.12 : 0;
  const e = t.spin;
  t.tur.position.set(
    e * 0.55 * q,
    (9.8 / 2) * T0 * T0 * 4 * q * (1 - q) * 0.55 - 0.12 * q + hop,
    -0.35 * q,
  );
  t.tur.rotation.set(
    -0.1 * q + e * Math.sin(Math.PI * q) * 0.35,
    t.ta - t.a + e * 1.1 * q,
    -e * (0.2 * q + Math.sin(Math.PI * q) * 0.5),
  );
  t.pi *= Math.exp(-dt * 4);
  t.ro *= Math.exp(-dt * 4);
  t.body.rotation.set(t.pi, t.a, t.ro);
}

// --- tracks and wheels ---
const REACH_WITH_SHADOW_METRES = 8;
const LINKS = 38;
const STEPS = 456;
const LEN = (() => {
  let l = 0;
  let p = trackPath(0);
  for (let i = 1; i <= STEPS; i++) {
    const k = trackPath(i / STEPS);
    l += hyp(k[0] - p[0], k[1] - p[1]);
    p = k;
  }
  return l;
})();
// Link places along the loop. The angle comes from the points on either side, so links bend around the wheels
const LOOP = Array.from({ length: STEPS }, (_, i) => {
  const [z, y] = trackPath(i / STEPS);
  const d = 0.011;
  const a = trackPath((i / STEPS + 1 - d) % 1);
  const b = trackPath((i / STEPS + d) % 1);
  return new T.Matrix4().makeRotationX(-Math.atan2(b[1] - a[1], b[0] - a[0])).setPosition(0, y, z);
});
// Road wheels, sprocket, idler: z, y, radius
const WHEELS = [
  [-1.5, 0.47, 0.33],
  [-0.75, 0.47, 0.33],
  [0, 0.47, 0.33],
  [0.75, 0.47, 0.33],
  [1.5, 0.47, 0.33],
  [2, 0.66, 0.3],
  [-2.02, 0.65, 0.27],
];
function tracks(list: Tank[]) {
  let n = 0;
  const w = [0, 0];
  for (const t of list) {
    if (!isInView(t.x, t.y ?? 0, t.z, REACH_WITH_SHADOW_METRES)) continue;
    if (!t.g.visible || n + LINKS * 2 > TANKS * LINKS * 2) continue;
    t.g.updateMatrix();
    HULL.makeRotationY(t.a).premultiply(t.g.matrix);
    const col = t.dead < 0 ? LIVE : WRECK.color;
    for (const e of [-1, 1]) {
      const run = (e > 0 ? t.tl : t.tr) / SZ;
      const o = (((run / LEN) % 1) + 1) % 1;
      for (let i = 0; i < LINKS; i++) {
        M.copy(LOOP[Math.floor((i / LINKS + o) * STEPS) % STEPS]);
        M.elements[12] = e * 1.18;
        linkI.setMatrixAt(n, M.premultiply(HULL));
        linkI.setColorAt(n++, col);
      }
      for (const [z, y, r] of WHEELS) {
        O.position.set(e * 1.18, y, z);
        O.rotation.set((run / r) % TAU, 0, 0);
        O.scale.set(r < 0.33 ? 0.7 : 1, r / 0.33, r / 0.33);
        O.updateMatrix();
        wheelI[t.s].setMatrixAt(w[t.s], M.multiplyMatrices(HULL, O.matrix));
        wheelI[t.s].setColorAt(w[t.s]++, col);
      }
    }
  }
  linkI.count = n;
  wheelI.forEach((k, i) => {
    k.count = w[i];
  });
  for (const k of [linkI, ...wheelI]) {
    k.instanceMatrix.needsUpdate = true;
    if (k.instanceColor) k.instanceColor.needsUpdate = true;
  }
  O.scale.setScalar(1);
}

export { build, drive, shove, smoulder, tracks, wreck };
export type { Tank };
