import * as T from 'three';
import type { Side } from '../sim.ts';
import { TAU, clamp, hyp, lerp, wrap } from './core.ts';
import { LIMB, MEN, foot, hAt, manI, mgI, rifleI, triI } from './world.ts';

// --- soldier rig ---
// Every soldier is posed from code each frame: feet and hands get targets, two-bone IK finds the knees and elbows.
// Poses live in root space: origin at the feet, z+ where the body faces, before the model scale SZ.
const SZ = 1.24, HIP = .82, NECK = 1.5;
// Seconds: SHOT ends the rifle bolt cycle, THROW the grenade throw, FALL a fall without a blast
const SHOT = .75, THROW = .75, FALL = .62;

// x, z, a: place and heading. vx, vz: speed in m/s. ph: step phase in cycles, moved by distance so that feet do not slide.
// Weights 0-1: rn running, am aiming, cr kneeling, hk head down behind cover, pr prone, dk ducking from a blast.
// ft, th: seconds since the last shot and throw. sd: random per man. mx, my, mz: muzzle in the world
interface Soldier {
  i: number; x: number; z: number; a: number; vx: number; vz: number; ph: number; sd: number; lean: number; bank: number;
  rn: number; am: number; cr: number; hk: number; pr: number; dk: number; ay: number; ft: number; th: number; idle: number; mx: number; my: number; mz: number;
}
// What the squad wants from a man this frame. aim: world heading of the target, or null. face: heading while standing
interface Want { tx: number; tz: number; ux: number; uz: number; max: number; face: number; aim: number | null; hip: boolean; kneel: boolean; hide: boolean; prone: boolean }
// kind: 0 on the back, 1 on the face, 2 and 3 on a side. pr, cr: pose at death. vx, vy, vz: thrown by a blast
interface Corpse { x: number; z: number; a: number; s: Side; t: number; kind: number; sd: number; pr: number; cr: number; vx: number; vy: number; vz: number; h: number; rifle: boolean }
// gun: carries the machine gun, crew: works the deployed gun, tri: carries the tripod
type Role = 'rifle' | 'gun' | 'crew' | 'tri';

const recruit = (i: number, x: number, z: number, a: number): Soldier => ({ i, x, z, a, vx: 0, vz: 0, ph: Math.random(), sd: Math.random(), lean: 0, bank: 0, rn: 0, am: 0, cr: 0, hk: 0, pr: 0, dk: 0, ay: 0, ft: 9, th: 9, idle: 0, mx: x, my: 1.5, mz: z });
const ease = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, near = (v: number, to: number, rate: number, dt: number) => v + (to - v) * (1 - Math.exp(-rate * dt));

// Walk to the place in the squad with real acceleration, then move the pose weights
function march(m: Soldier, w: Want, dt: number) {
  if (!dt) return; const ex = w.tx - m.x, ez = w.tz - m.z; if (hyp(ex, ez) > 9) { m.x = w.tx; m.z = w.tz; m.vx = w.ux; m.vz = w.uz; }
  else {
    const k = 3.2 + m.sd * 1.4; let gx = w.ux + ex * k, gz = w.uz + ez * k; const g = hyp(gx, gz); if (g > w.max) { gx *= w.max / g; gz *= w.max / g; }
    const dx = gx - m.vx, dz = gz - m.vz, d = hyp(dx, dz), q = d ? Math.min(1, (18 + m.sd * 10) * dt / d) : 0; m.vx += dx * q; m.vz += dz * q; if (hyp(m.vx, m.vz) < .12 && g < .12) m.vx = m.vz = 0; m.x += m.vx * dt; m.z += m.vz * dt;
    const s = Math.sin(m.a), c = Math.cos(m.a); m.lean = near(m.lean, clamp(dx * q / dt * s + dz * q / dt * c, -20, 20) * .011, 7, dt);
  }
  const v = hyp(m.vx, m.vz), run = v > 1.4; m.ph = (m.ph + v * dt / cycle(v)) % 1; m.idle = v > .5 ? 0 : m.idle + dt; m.ft += dt; m.th += dt;
  const turn = wrap((run ? Math.atan2(m.vx, m.vz) : w.face) - m.a) * (1 - Math.exp(-(run ? 9 : 7) * dt)); m.a = wrap(m.a + turn); m.bank = near(m.bank, clamp(turn / dt * v * -.006, -.22, .22), 6, dt);
  // Shooting on the run: the rifle comes up only around a shot
  const off = w.aim === null ? 0 : wrap(w.aim - m.a), can = w.aim !== null && !w.hide && Math.abs(off) < 1.5 && (!v || !run || w.hip && m.ft < .6);
  m.am = near(m.am, can ? 1 : 0, 8, dt); m.ay = near(m.ay, can ? off : 0, 10, dt); m.rn = near(m.rn, clamp((v - .15) / 1.1, 0, 1), 11, dt);
  m.pr = near(m.pr, w.prone ? 1 : 0, w.prone ? 8 : 5, dt); m.hk = near(m.hk, w.hide ? 1 : 0, 8, dt); m.cr = near(m.cr, w.kneel && !run ? 1 : 0, w.kneel ? 6.5 : 8, dt); m.dk = Math.max(0, m.dk - dt * 1.5);
}
// Metres covered by one full cycle of two steps: long strides when fast
const cycle = (v: number) => .75 + .41 * v;

// --- instances ---
type P3 = T.Vector3;
const v3 = () => new T.Vector3(), R = new T.Matrix4(), TM = new T.Matrix4(), L = new T.Matrix4(), W = new T.Matrix4(), EU = new T.Euler(0, 0, 0, 'YXZ'), Q = new T.Quaternion(), Q2 = new T.Quaternion(), ONE = new T.Vector3(1, 1, 1), UP = new T.Vector3(0, 1, 0);
const X = v3(), Y = v3(), Z = v3(), N = v3(), B = v3(), K = v3(), E = v3(), S0 = v3(), H0 = v3(), PO = v3(), PV = v3(), CH = v3(), G = v3(), D = v3(), RH = v3(), LH = v3(), FT = [v3(), v3()], TMP = v3(), NM = v3();
const n = [0, 0]; let nr = 0, nm = 0, nt = 0;
const put = (k: T.InstancedMesh, i: number) => k.setMatrixAt(i, W.multiplyMatrices(R, L));
// Bone from a to b: the mesh hangs down -y, X is the hinge axis
function bone(k: T.InstancedMesh, i: number, a: P3, b: P3) { Y.subVectors(a, b).normalize(); Z.crossVectors(X, Y); L.makeBasis(X, Y, Z).setPosition(a); put(k, i); }
// Two bones from a towards b, the joint bends towards the pole
function limb2(k1: T.InstancedMesh, k2: T.InstancedMesh, i: number, a: P3, b: P3, l1: number, l2: number, pole: P3) {
  N.subVectors(b, a); const far = N.length() || 1e-4, d = clamp(far, Math.abs(l1 - l2) + .02, l1 + l2 - .002); N.divideScalar(far); const u = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - u * u));
  B.copy(pole).addScaledVector(N, -pole.dot(N)); if (B.lengthSq() < 1e-6) B.set(0, 0, 1).addScaledVector(N, -N.z); B.normalize(); X.crossVectors(B, N).normalize();
  K.copy(a).addScaledVector(N, u).addScaledVector(B, h); E.copy(a).addScaledVector(N, d); bone(k1, i, a, K); bone(k2, i, K, E);
}
function rifle(at: P3, dir: P3) { if (nr >= MEN * 2) return; Z.copy(dir).normalize(); X.crossVectors(UP, Z); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X); L.makeBasis(X, Y, Z).setPosition(at); put(rifleI, nr++); }
// Root matrix. lie: 0 upright, 1 along the slope of the ground
function root(x: number, y: number, z: number, a: number, lie: number) {
  Q.setFromAxisAngle(UP, a); if (lie > .01) { const e = .7; NM.set(hAt(x - e, z) - hAt(x + e, z), 2 * e, hAt(x, z - e) - hAt(x, z + e)).normalize().lerp(UP, 1 - lie).normalize(); Q.premultiply(Q2.setFromUnitVectors(UP, NM)); }
  R.compose(TMP.set(x, y, z), Q, S0.setScalar(SZ));
}
const torso = (pitch: number, yaw: number, roll: number) => { TM.makeRotationFromEuler(EU.set(pitch, yaw, roll)); TM.setPosition(PV.x, PV.y, PV.z).multiply(L.makeTranslation(0, -HIP, 0)); };
const onTorso = (o: P3, x: number, y: number, z: number) => o.set(x, y, z).applyMatrix4(TM);
// Draw torso, head, arms and legs from the targets PV (hips), TM (torso), RH, LH (hands), FT (ankles)
function body(s: Side, hipYaw: number, hp: number, hy: number, hr: number, legPole: (k: number) => void, armPole: (k: number) => void) {
  const i = n[s]++; L.copy(TM); put(manI.body[s], i); onTorso(H0, 0, NECK - .02, .01); L.compose(H0, Q.setFromEuler(EU.set(hp, hy, hr)), ONE); put(manI.head[s], i);
  const c = Math.cos(hipYaw), q = Math.sin(hipYaw);
  for (const k of [0, 1]) {
    const e = k ? 1 : -1, j = i * 2 + k; S0.set(PV.x + e * .115 * c, PV.y, PV.z - e * .115 * q); legPole(e); limb2(manI.thigh[s], manI.shin[s], j, S0, FT[k], LIMB.thigh, LIMB.shin, PO);
    onTorso(S0, e * .26, 1.37, 0); armPole(e); limb2(manI.arm[s], manI.fore[s], j, S0, k ? LH : RH, LIMB.arm, LIMB.fore, PO);
  }
}

// --- the living ---
const mix3 = (o: P3, x: number, y: number, z: number, t: number) => o.set(lerp(o.x, x, t), lerp(o.y, y, t), lerp(o.z, z, t));
const gunC = new T.Matrix4(), triC = new T.Matrix4(); // carried gun and tripod, set by pose() for those roles. The tripod folds flat on the back
const GUNL = new T.Matrix4().compose(new T.Vector3(-.2, 1.53, .08), new T.Quaternion().setFromEuler(new T.Euler(-.12, 0, 0)), new T.Vector3(1, 1, 1)), TRIL = new T.Matrix4().compose(new T.Vector3(0, .98, -.4), new T.Quaternion().setFromEuler(new T.Euler(0, 0, .14)), new T.Vector3(.6, 1.3, .16));
// grip: world place of the gun handles for a crew man. pitch: up to the target
function pose(m: Soldier, s: Side, now: number, role: Role, pitch: number, grip: P3 | null) {
  if (n[s] >= MEN) return; const v = hyp(m.vx, m.vz), y0 = foot(m.x, m.z), sa = Math.sin(m.a), ca = Math.cos(m.a), t = now / 1000 + m.sd * 40, carry = role === 'gun' || role === 'tri';
  const pr = m.pr, hk = m.hk * (1 - pr), cr = Math.max(m.cr, m.hk) * (1 - pr), rn = m.rn * (1 - cr * .6), am = m.am * (1 - m.dk * .7), fast = clamp((v - 1.5) / 3.5, 0, 1) * rn;
  root(m.x, y0, m.z, m.a, pr); const cyc = m.ph * TAU, L0 = cycle(v), sw = Math.min(.62, L0 / SZ * .56), duty = clamp(sw * SZ / L0, .15, .6);
  // Movement direction seen from the body, so side steps and backing off look right
  const mvx = v > .1 ? (m.vx * ca - m.vz * sa) / v : 0, mvz = v > .1 ? (m.vx * sa + m.vz * ca) / v : 1;
  const bob = -Math.cos((m.ph - duty / 2) * 2 * TAU) * lerp(.016, .042, fast) * rn, breathe = Math.sin(t * 1.7) * .006, shift = Math.sin(t * .37) * .025 * (1 - rn) * (1 - cr);

  // hips
  PV.set(shift, .795 - .045 * fast + bob + breathe * .5 - m.dk * .2 * (1 - cr) - am * .025, 0); mix3(PV, 0, lerp(.47, .4, hk), -.04, cr); mix3(PV, Math.sin(cyc) * .03 * rn, .17, -.38, pr);
  // feet: k 0 right, 1 left
  for (const k of [0, 1]) {
    const e = k ? 1 : -1, p = (m.ph + (k ? .5 : 0)) % 1, f = FT[k]; let along: number, lift = 0; if (p < duty) along = sw * (.5 - p / duty); else { const u = (p - duty) / (1 - duty); along = sw * (ease(u) - .5); lift = Math.sin(Math.PI * Math.pow(u, .8)) * lerp(.1, .36, fast); }
    f.set(e * (.13 + .03 * am), LIMB.ankle, e * .1 * am + (k ? .03 : -.02)); mix3(f, e * .085 + mvx * along, LIMB.ankle + lift, mvz * along, rn); const st = Math.max(cr - rn, 0); if (st) k ? mix3(f, .15, LIMB.ankle, .3, st) : mix3(f, -.13, LIMB.ankle + .02, -.42, st);
    const crawl = Math.max(0, Math.sin(cyc + (k ? Math.PI : 0))) * rn; if (pr) mix3(f, e * (.2 + crawl * .12), .07, -1.05 + crawl * .26, pr);
    if (pr < .5) { const wx = m.x + (f.x * ca + f.z * sa) * SZ, wz = m.z + (f.z * ca - f.x * sa) * SZ; f.y += (foot(wx, wz) - y0) / SZ * (1 - pr); }
  }
  // torso: pumps against the legs, blades towards the target, works the bolt, winds up for a throw
  const kick = m.ft < .3 && !carry ? Math.exp(-m.ft * 16) * am : 0, th = m.th / THROW, tw = th < 1 ? Math.sin(Math.PI * Math.min(1, th * 1.15)) : 0;
  const yaw = lerp(Math.sin(cyc) * -.14 * rn + Math.sin(t * .53) * .06 * (1 - rn), m.ay - .5, am) * (1 - pr * .45) * (1 - hk) + (th < 1 ? lerp(-.75, .5, ease(th * 3.2)) * tw : 0);
  let tp = lerp(.05 + breathe, .1 + .2 * fast + m.lean, rn) + am * .1 + m.dk * .5 * (1 - pr) - kick * .1; tp = lerp(tp, lerp(.12, .8, hk) + am * .06 - kick * .08, cr); tp = lerp(tp, 1.27 - kick * .03, pr); if (role === 'crew') tp += .12 * (1 - pr);
  torso(tp + tw * .15, yaw, m.bank * (1 - pr) + Math.sin(cyc) * .03 * rn); onTorso(CH, 0, 1.36, 0);

  // rifle: low ready, across the chest on the run, upright in cover, at the shoulder when aiming
  const sy = Math.sin(m.ay), cy = Math.cos(m.ay), pump = Math.sin(cyc * 2) * .02 * rn; let fh = .24;
  G.set(-.12, -.25, .17); D.set(.32, -.32, .86); mix3(G, -.1 + Math.sin(cyc) * .03, -.25 + pump, .2, rn); mix3(D, .62, .5 + pump * 3, .32, rn); if (cr) { mix3(G, -.1, -.22, .2, cr); mix3(D, .3, .55, .75, cr); } if (hk) { mix3(G, -.07, -.24, .2, hk); mix3(D, .22, .95, .12, hk); }
  const rx = -.11, rz = .32 - kick * .07; mix3(G, rx * cy + rz * sy, .01 + kick * .015, rz * cy - rx * sy, am); mix3(D, sy, pitch + kick * .16, cy, am); if (pr) { mix3(G, -.11 * cy + .3 * sy, -.02, .3 * cy + .11 * sy - kick * .05, pr); mix3(D, sy, .03 + pitch + kick * .06, cy, pr); fh = lerp(fh, .17, pr); }
  G.add(CH); D.normalize(); RH.copy(G); RH.y -= .02; LH.copy(G).addScaledVector(D, fh); LH.y -= .035;
  // bolt: the right hand leaves the grip, pulls back and returns
  if (role === 'rifle' && am > .5 && m.ft > .14 && m.ft < SHOT) { const b = (m.ft - .14) / (SHOT - .14), q = Math.sin(Math.PI * b); RH.addScaledVector(D, (.1 - ease(b * 1.6) * .2) * q); RH.y += .1 * q; RH.x -= .05 * q; }
  const slung = role !== 'rifle';
  if (th < 1) { // the rifle hangs in the left hand while the right arm throws
    const q = ease(th * 3.2), o = ease((1 - th) * 4), h = onTorso(H0, -.34, 1.36 + .42 * Math.sin(Math.PI * clamp(.25 + q * .6, 0, 1)), lerp(-.34, .48, q)); if (th > .32) h.y -= ease((th - .32) * 2.4) * .5; RH.lerp(h, o); mix3(G, CH.x + .26, CH.y - .42, CH.z + .16, o * (1 - pr)); mix3(D, .1, -.12, 1, o * (1 - pr)); D.normalize(); LH.copy(G).addScaledVector(D, .1);
  }
  if (role === 'crew' && grip) { H0.copy(grip).applyMatrix4(W.copy(R).invert()); RH.copy(H0); RH.x -= .05; LH.copy(H0); LH.x += .05; }
  else if (role === 'gun') { onTorso(RH, -.2, 1.44, .36); LH.set(CH.x + .32, CH.y - .42 + Math.abs(Math.cos(cyc)) * .05 * rn, CH.z - .02 - Math.sin(cyc) * .24 * rn); gunC.multiplyMatrices(R, TM).multiply(GUNL); }
  else if (role === 'tri') { const g = Math.sin(cyc) * .06 * rn; onTorso(RH, -.2, 1.26 + g, .2); onTorso(LH, .2, 1.26 - g, .2); triC.multiplyMatrices(R, TM).multiply(TRIL); }
  if (slung) { if (role !== 'tri') { onTorso(G, .13, 1.02, -.38); onTorso(TMP, -.12, 1.75, -.36); rifle(G, D.subVectors(TMP, G)); } }
  else { rifle(G, D); TMP.copy(G).addScaledVector(D, 1).applyMatrix4(R); m.mx = TMP.x; m.my = TMP.y; m.mz = TMP.z; }

  // head: stays level, looks at the target or around
  const look = lerp(Math.sin(t * .61) * .5 * Math.max(0, Math.sin(t * .23)) * (1 - rn), m.ay, am);
  body(s, yaw * .3 + Math.sin(cyc) * .1 * rn, lerp(.04 + fast * .06, .14, am) + hk * .45 + m.dk * .35 - pr * .12, look * (1 - hk), -.2 * am * (1 - pr) + m.bank * .4,
    k => PO.set(k * lerp(.1 + cr * .12, .9, pr), lerp(cr * -.25, -.35, pr), lerp(1, .15, pr)), k => PO.set(k * lerp(.45 + am * .25, 1, pr), lerp(-1, -.55, pr), -.25));
}

// --- the dead ---
const RIFLED = new T.Vector3();
function fall(c: Corpse) {
  if (n[c.s] >= MEN) return; const span = Math.max(FALL, c.vy / 9.8 * 1.5), q = c.t / span, e0 = clamp(q, 0, 1), lying = c.pr > .5, e = lying ? 1 : e0 * e0 * (1.6 - .6 * e0), after = Math.max(0, c.t - span), jolt = after < .3 ? Math.sin(after / .3 * Math.PI) * .045 * (1 - after / .3) : 0, sink = Math.max(0, c.t - 14) * .35;
  root(c.x, foot(c.x, c.z) + c.h - sink, c.z, c.a, e); const buckle = ease(q * 2.4), stand = lerp(.79, .47, c.cr), k = c.kind, side = k === 3 ? -1 : 1, up = (1 - e) * Math.sin(Math.PI * e0);
  PV.set(0, lerp(lerp(stand, stand * .62, buckle), .15, lying ? 1 : ease(e * 1.15)) + jolt, 0); let tp = 0, ro = 0, hp = 0, hy = (c.sd - .5) * 1.4 * e; const sp = .1 + c.sd * .12;
  if (k === 0) { PV.z = -.3 * e; tp = -1.5 * e + .2 * up; hp = -1.35 * e; FT[0].set(-sp - .06, .09 + .25 * up, .34 * e); FT[1].set(sp, .09 + .1 * up, .38 * e - .1 * c.sd); }
  else if (k === 1) { PV.z = .2 * e; tp = lerp(c.pr * 1.27, 1.52, lying ? 1 : ease((q - .22) * 1.4)); hp = 1.2 * e; FT[0].set(-sp - .05, .08, lerp(-.05, -.48, e)); FT[1].set(sp + .02, .08 + .12 * up, lerp(.05, -.42, e)); }
  else { PV.x = side * .22 * e; ro = -side * 1.45 * e; tp = .3 * Math.sin(Math.PI * Math.min(1, q)) + .12 * e; hp = .1; FT[0].set(lerp(-.13, -side * .38, e) + (side > 0 ? 0 : .02), .08 + .06 * e, .26 * e); FT[1].set(lerp(.13, -side * .42, e), .08 + .16 * up, -.12 * e); }
  torso(tp, (c.sd - .5) * .5 * e, ro); if (k > 1) hp = tp;
  // arms fly up, then drop and lie spread out
  onTorso(RH, -.2 - .34 * e, 1.15 + up * .5 + (c.sd > .5 ? .38 : -.1) * e, .32 - .3 * e + up * .2); onTorso(LH, .16 + .36 * e, 1.18 + up * .6 + (c.sd > .3 ? -.12 : .36) * e, .36 - .34 * e + up * .25); const low = .06 * e; for (const h of [RH, LH]) h.y = lerp(Math.max(h.y, low), clamp(h.y, low, .3), e);
  body(c.s, 0, hp, hy, ro * .9, j => k === 1 ? PO.set(j * .7, -.2 * e, lerp(1, .2, e)) : k === 0 ? PO.set(j * .55, .5 * e, 1 - .3 * e) : PO.set(side * .2 * e, .1, 1), j => PO.set(j * .8, -.3, -.2));
  if (c.rifle) { const f = clamp(c.t / .5, 0, 1), x = (c.sd > .5 ? 1 : -1) * .72; RIFLED.set(lerp(-.1, x, f), lerp(1.1, .05, f * f) + Math.sin(Math.PI * f) * .12, lerp(.25, .3 + c.sd * .3, f)); D.set(lerp(.6, c.sd - .5, f), lerp(.4, .01, f), lerp(.4, .7, f)); rifle(RIFLED, D); }
}
// Fly and fall. from: blast or shooter, power 0 for a bullet
function kill(m: Soldier, s: Side, from: { x: number; z: number } | null, power: number, rifle: boolean): Corpse {
  const a = from ? Math.atan2(m.x - from.x, m.z - from.z) : m.a + Math.PI, sd = Math.random(), rel = Math.abs(wrap(a - m.a)), sp = power * (.7 + sd * .6), roll = Math.random();
  // thrown men land the way they fly; a bullet from the front mostly knocks a man back, a running man falls forward
  const kind = m.pr > .5 ? 1 : hyp(m.vx, m.vz) > 2.5 && !power ? (roll < .7 ? 1 : 2 + (sd * 2 | 0)) : roll < .55 ? (rel > 1.57 ? 0 : 1) : roll < .7 ? 1 : 2 + (sd * 2 | 0);
  return { x: m.x, z: m.z, a: m.a, s, t: 0, kind, sd, pr: m.pr, cr: m.cr, vx: m.vx * .55 + Math.sin(a) * sp * 4.5, vy: sp * 4.1, vz: m.vz * .55 + Math.cos(a) * sp * 4.5, h: 0, rifle };
}
// Returns false once the body has sunk into the ground
function decay(c: Corpse, dt: number) {
  c.t += dt; if (c.t > 16) return false; c.h = Math.max(0, c.vy * c.t - 4.9 * c.t * c.t); const g = Math.exp(-dt * (c.h > 0 ? .4 : 7)); c.vx *= g; c.vz *= g; c.x += c.vx * dt; c.z += c.vz * dt; fall(c); return true;
}

// --- machine gun: moves between the carried and the deployed place ---
const pa = v3(), pb = v3(), qa = new T.Quaternion(), qb = new T.Quaternion(), sa3 = v3(), sb3 = v3();
const blend = (a: T.Matrix4, b: T.Matrix4, t: number) => { a.decompose(pa, qa, sa3); b.decompose(pb, qb, sb3); return W.compose(pa.lerp(pb, t), qa.slerp(qb, t), sa3.lerp(sb3, t)); };
const gun = (from: T.Matrix4, to: T.Matrix4, t: number) => { if (nm < 12) mgI.setMatrixAt(nm++, blend(from, to, t)); }, tripod = (from: T.Matrix4, to: T.Matrix4, t: number) => { if (nt < 12) triI.setMatrixAt(nt++, blend(from, to, t)); };

const muster = () => { n[0] = n[1] = nr = nm = nt = 0; };
function dismiss() {
  for (const s of [0, 1]) for (const k of Object.values(manI)) { k[s].count = k === manI.body || k === manI.head ? n[s] : n[s] * 2; k[s].instanceMatrix.needsUpdate = true; }
  rifleI.count = nr; mgI.count = nm; triI.count = nt; for (const k of [rifleI, mgI, triI]) k.instanceMatrix.needsUpdate = true;
}

export { SZ, cycle, decay, dismiss, gun, gunC, kill, march, muster, near, pose, recruit, triC, tripod };
export type { Corpse, Role, Soldier, Want };
