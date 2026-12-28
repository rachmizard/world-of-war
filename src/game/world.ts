import * as T from 'three';
import { AUTO, C, SC, TAU, U, clamp, hyp, lerp, rr } from './core.ts';
import { app, store } from './state.ts';
import type { Team } from './state.ts';
import { QS, UU, WY, groundMat, smooth, uber, waterMat } from './materials.ts';

// ===== WORLD: contoured terrain and models =====
// small screens use lighter models
const HD = (store.get('gfx') || 'auto') === 'auto' ? AUTO === 'high' : store.get('gfx') === 'high';
// src/scene/Scene.tsx puts these groups in the scene
const propG = new T.Group(), plantG = new T.Group(), flagG = new T.Group(), troopG = new T.Group(), tankG = new T.Group();
// noise for the ground shape
const nh = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }, n2 = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return lerp(lerp(nh(i, j), nh(i + 1, j), f), lerp(nh(i, j + 1), nh(i + 1, j + 1), f), g); }, nf = (x: number, y: number) => n2(x, y) * .55 + n2(x * 2.1 + 5, y * 2.1) * .3 + n2(x * 4.3, y * 4.3 + 9) * .15;
const CR: [x: number, z: number, r: number, d: number][] = []; { // craters: deep ones hold water
  const ok = (x: number, z: number, r: number) => C.points.every(p => hyp(p.x - x, p.z - z) > r + 2) && C.cover.every(c => hyp(c[0] - x, c[1] - z) > r + 2.4) && C.obst.every(o => hyp(o.x - x, o.z - z) > r + 3) && C.base.every(b => hyp(b.x - x, b.z - z) > 9) && z < 29;
  for (let i = 0, t = 0; i < 40 && t < 900; t++) { const wet = i < 11, r = wet ? 1.9 + rr() * 1.1 : .7 + rr() * 1.3, x = (rr() - .5) * 54, z = (rr() - .5) * 68; if (ok(x, z, r) && CR.every(c => hyp(c[0] - x, c[1] - z) > (c[2] + r) * 1.15)) { CR.push([x, z, r, wet ? .78 + rr() * .3 : r * .3]); i++; } }
}
function hill(x: number, z: number) { const e = Math.max(Math.abs(x) - 31, 0), f = Math.max(-z - 46, 0), v = (e * .2 + e * e * .006 + f * .16 + f * f * .005) * (.55 + .9 * nf(x * .06, z * .06)) * (1 - smooth(16, 40, z)); return 11 * (1 - Math.exp(-v / 11)); }
function height(x: number, z: number) {
  let h = (nf(x * .13 + 3, z * .13) - .5) * .75 * (1 - smooth(24, 34, z) * .8) * (.35 + .65 * smooth(4, 10, Math.min(...C.points.map(p => hyp(p.x - x, p.z - z)))));
  if (z > 33) h -= Math.pow((z - 33) / 8.5, 1.5) * .46; h = Math.max(h, -5);
  for (const [a, b, r, d] of CR) { const q = hyp(x - a, z - b) / r; if (q < 1.7) h += q < 1 ? -d * (1 - q * q) * (1 - .25 * q) + .14 * q * q * Math.min(1, r * .7) : .14 * Math.min(1, r * .7) * (1 - (q - 1) / .7); }
  return h + hill(x, z);
}
const HX = 221, HZ = 301, HG = new Float32Array(HX * HZ); for (let j = 0; j < HZ; j++) for (let i = 0; i < HX; i++) HG[i + j * HX] = height(i * .5 - 55, j * .5 - 75);
// Height in the world. The height field is in scenery coordinates, which setTeam() turns around
function hAt(x: number, z: number) { x *= UU.uTurn.value; z *= UU.uTurn.value; const u = clamp((x + 55) * 2, 0, HX - 1.01), v = clamp((z + 75) * 2, 0, HZ - 1.01), i = u | 0, j = v | 0, f = u - i, g = v - j, k = i + j * HX; return lerp(lerp(HG[k], HG[k + 1], f), lerp(HG[k + HX], HG[k + HX + 1], f), g); }
const foot = (x: number, z: number) => Math.max(hAt(x, z), WY - .3); // foot height: shallow water only reaches the calf

// ground mix map: R road, G crater, B baked contact shadow
let roadAt: (x: number, z: number) => number; {
  const W = 880, H = 1200, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true })!, X = (x: number) => (x + 55) / 110 * W, Z = (z: number) => (z + 75) / 150 * H, S = W / 110; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
  const road = (w: number, c: string, ...p: number[]) => { g.strokeStyle = c; g.lineWidth = w * S; g.beginPath(); g.moveTo(X(p[0]), Z(p[1])); for (let i = 2; i < p.length; i += 4) g.quadraticCurveTo(X(p[i]), Z(p[i + 1]), X(p[i + 2]), Z(p[i + 3])); g.stroke(); };
  for (const [w, c] of [[5.6, '#380000'], [4.4, '#480000'], [3.2, '#500000'], [2, '#300000']] as [number, string][]) { road(w, c, 0, 36, -1, 18, 0, 0, 1, -18, 0, -36); road(w, c, 0, 30, -16, 24, -18, 0, -17, -22, 0, -30); road(w, c, 0, 30, 17, 22, 18, 0, 16, -24, 0, -30); road(w * .7, c, -18, 0, -9, -2, 0, 0, 9, 2, 18, 0); }
  const blob = (x: number, z: number, rx: number, rz: number, a: number, c: string) => { g.save(); g.translate(X(x), Z(z)); g.rotate(a); g.scale(rx * S, rz * S); const q = g.createRadialGradient(0, 0, .1, 0, 0, 1); q.addColorStop(0, c); q.addColorStop(.55, c); q.addColorStop(1, '#000'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); };
  for (const p of C.points) blob(p.x, p.z, 7.5, 7, 0, '#c00000'); for (const b of C.base) blob(b.x, b.z, 11, 8, 0, '#900000'); for (const [x, z, r] of CR) blob(x, z, r * 1.45, r * 1.45, 0, '#00d800');
  for (const o of C.obst) { blob(o.x, o.z, o.w * 1.75, o.d * 1.75, 0, '#0000b0'); blob(o.x, o.z, o.w * 1.7, o.d * 1.7, 0, '#600000'); } for (const [x, z, a] of C.cover) blob(x, z, 3.5, 1.35, a, '#0000b8');
  const d = g.getImageData(0, 0, W, H).data; roadAt = (x, z) => { const i = (clamp(X(x) | 0, 0, W - 1) + clamp(Z(z) | 0, 0, H - 1) * W) * 4; return Math.max(d[i], d[i + 1]) / 255; };
  const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.flipY = true; UU.uMask.value = t;
}
// ground mesh is dense on the battlefield and sparse outside. Water uses the same mesh so the edges fit
let groundM: T.Mesh, waterM: T.Mesh; {
  const axis = (a: number, b: number, st: number, far: number, n: number) => { const o: number[] = []; for (let i = n; i > 0; i--) o.push(a - far * Math.pow(i / n, 2.2)); for (let v = a; v <= b + 1e-6; v += st) o.push(v); for (let i = 1; i <= n; i++) o.push(b + far * Math.pow(i / n, 2.2)); return o; };
  const gs = HD ? .5 : .75, xs = axis(-33, 33, gs, 130, HD ? 26 : 16), zs = axis(-50, 58, gs, 120, HD ? 24 : 15), nx = xs.length, nz = zs.length, pos = new Float32Array(nx * nz * 3), idx: number[] = [], wp: number[] = [], wd: number[] = [], wi: number[] = [], wm = new Map<number, number>();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = (i + j * nx) * 3; pos[k] = xs[i]; pos[k + 1] = height(xs[i], zs[j]); pos[k + 2] = zs[j]; }
  const wv = (v: number) => { if (!wm.has(v)) { wm.set(v, wd.length); wp.push(pos[v * 3], WY, pos[v * 3 + 2]); wd.push(WY - pos[v * 3 + 1]); } return wm.get(v)!; };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = i + j * nx, b = a + 1, c = a + nx, d = c + 1; for (const t of [[a, c, b], [b, c, d]]) { idx.push(...t); if (t.some(v => pos[v * 3 + 1] < WY)) wi.push(...t.map(wv)); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); groundM = new T.Mesh(g, groundMat()); groundM.receiveShadow = true; groundM.frustumCulled = false;
  const w = new T.BufferGeometry(); w.setAttribute('position', new T.Float32BufferAttribute(wp, 3)); w.setAttribute('dep', new T.Float32BufferAttribute(wd, 1)); w.setIndex(wi); waterM = new T.Mesh(w, waterMat); waterM.frustumCulled = false; waterM.renderOrder = 1;
}

// --- model tools: each part has its own material [layer, roughness, metalness, SSS] ---
type P3 = [number, number, number];
type P2 = [number, number];
interface Part { geo: T.BufferGeometry; col: string; mat: Mat; m: T.Matrix4; ao?: number; em?: number }
const MT = { cloth: [5, .92, 0, .05], skin: [5, .5, 0, .5], paint: [4, .58, .25, 0], steel: [4, .34, .95, 0], rust: [4, .8, .4, 0], track: [4, .55, .75, 0], rubber: [1, .92, 0, 0], wood: [6, .74, 0, 0], stone: [3, .9, 0, 0], concrete: [3, .82, 0, 0], sack: [5, .96, 0, .12], leaf: [7, .5, 0, .85], grass: [7, .7, 0, .8], trunk: [6, .9, 0, 0], canvas: [5, .9, 0, .4], tile: [9, .72, 0, 0], brick: [9, .85, 0, 0], soil: [1, .95, 0, 0], glass: [8, .06, .3, 0] };
type Mat = keyof typeof MT;
const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d), cyl = (a: number, b: number, h: number, n = 12, open?: number) => new T.CylinderGeometry(a, b, h, n, 1, !!open), ball = (r: number, w = 12, h = 8) => new T.SphereGeometry(r, w, h);
const lathe = (pts: number[][], n = 12) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p as P2)), n);
const caps = (r: number, l: number, n = 8) => { const p: P2[] = [], k = 2; if (!HD) n = Math.min(n, 6); for (let i = 0; i <= k; i++) { const a = -Math.PI / 2 + i * Math.PI / 2 / k; p.push([Math.max(.0001, Math.cos(a) * r), Math.sin(a) * r - l / 2]); } for (let i = 0; i <= k; i++) { const a = i * Math.PI / 2 / k; p.push([Math.max(.0001, Math.cos(a) * r), Math.sin(a) * r + l / 2]); } return lathe(p, n); };
// rounded box with smooth normals
function rbox(w: number, h: number, d: number, r = .06) { if (Math.max(w, h, d) < (HD ? .2 : .42)) return new T.BoxGeometry(w, h, d); const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, s = [w / 2, h / 2, d / 2]; r = Math.min(r, ...s); for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)].map((t, k) => Math.abs(t) > .4 ? Math.sign(t) * s[k] : Math.sign(t) * (s[k] - r)), c = v.map((t, k) => clamp(t, -(s[k] - r), s[k] - r)), e = v.map((t, k) => t - c[k]), l = Math.hypot(...e) || 1; p.setXYZ(i, ...c.map((t, k) => t + e[k] / l * r) as P3); n.setXYZ(i, ...e.map(t => t / l) as P3); } return g; }
// rock: a sphere dented by noise
function rock(r: number, s = 1, d = 2) { if (!HD) d = Math.max(d - 1, r < .3 ? 0 : 1); const g = new T.IcosahedronGeometry(r, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = .74 + .5 * (n2(x * 1.7 + s * 7, y * 1.7 + z * 1.3 + s) * .65 + n2(x * 4 + z * 3 + s, y * 4) * .35); p.setXYZ(i, x * r * k, y * r * k, z * r * k); } g.computeVertexNormals(); return smoothN(g); }
function smoothN(g: T.BufferGeometry) { const p = g.attributes.position, n = g.attributes.normal, m = new Map<string, P3>(), K = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 200)).join(); for (let i = 0; i < p.count; i++) { const k = K(i), a: P3 = m.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); m.set(k, a); } for (let i = 0; i < p.count; i++) { const a = m.get(K(i))!, l = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } return g; }
const prof = (pts: number[][], w: number, bev = .05) => { const s = new T.Shape(); pts.forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b)); const g = new T.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -w / 2 + bev); g.rotateY(-Math.PI / 2); return g; }; // side profile (z forward, y up)
const mtx = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
const P = (geo: T.BufferGeometry, col: string, mat: Mat, ...a: number[]): Part => ({ geo, col, mat, m: mtx(...a) });
const at = (ps: Part[], x: number, y: number, z: number, ry = 0, s = 1) => { const m = mtx(x, y, z, 0, ry, 0, s, s, s); return ps.map(p => ({ ...p, m: m.clone().multiply(p.m) })); };
const limb = (a: P3, b: P3, r: number, col: string, mat: Mat, n = 6): Part => { const A = new T.Vector3(...a), B = new T.Vector3(...b), l = A.distanceTo(B); return { geo: n < 6 || r < .05 ? cyl(r, r, l, 5, 1) : caps(r, l, n), col, mat, m: new T.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()), new T.Vector3(1, 1, 1)) }; };
function merge(ps: Part[], o: { ao?: number; gy?: (x: number, z: number) => number } = {}) { // o.ao: height of the dark gradient near the ground, o.y: ground height
  let n = 0; const gs = ps.map(p => { const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone(); g.applyMatrix4(p.m); n += g.attributes.position.count; return g; }), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), am = new Float32Array(n * 4), an = new Float32Array(n * 2), c = new T.Color(); let k = 0;
  gs.forEach((g, i) => { const p = ps[i], a = g.attributes.position.array, b = g.attributes.normal.array, w = g.attributes.wind?.array, cc = g.attributes.shade?.array, mt = MT[p.mat], v = 1 + (rr() - .5) * .16; c.set(p.col).convertSRGBToLinear(); const L = a.length / 3; pos.set(a, k * 3); nor.set(b, k * 3); for (let j = 0; j < L; j++) { const s = v * (cc ? cc[j] : 1), q = (k + j) * 3; col[q] = c.r * s; col[q + 1] = c.g * s; col[q + 2] = c.b * s; am.set(mt, (k + j) * 4); const y = a[j * 3 + 1] - (o.gy ? o.gy(a[j * 3], a[j * 3 + 2]) : 0); an[(k + j) * 2] = o.ao ? .4 + .6 * smooth(0, o.ao, y) : p.ao ?? 1; an[(k + j) * 2 + 1] = w ? w[j] : p.em || 0; } k += L; });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('aM', new T.BufferAttribute(am, 4)); g.setAttribute('aN', new T.BufferAttribute(an, 2)); return g;
}
const VM = uber({ mud: 1, rim: .05 }), VS = uber({ rim: .24, two: 1, rust: .1 }), VT = uber({ mud: 1, rim: .26, env: 1.1, rust: .16 }), VL = uber({ wind: 1, two: 1, rim: .05, env: .6 });
const inst = <M extends T.Material>(g: T.BufferGeometry, m: M, n: number, sh = true) => { const k = new T.InstancedMesh(g, m, n); k.count = 0; k.castShadow = sh; k.receiveShadow = true; k.frustumCulled = false; troopG.add(k); return k; };

// --- markings: a flat sign faces z+ before it is turned onto a surface ---
const on = (ps: Part[], x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const m = mtx(x, y, z, 0, 0, rz).multiply(mtx(0, 0, 0, rx, ry, 0)); return ps.map(p => ({ ...p, m: m.clone().multiply(p.m) })); };
const WHITE = '#e6e3d6';
const star = (r: number) => { const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? r * .4 : r, x = Math.sin(a) * q, y = Math.cos(a) * q; i ? sh.lineTo(x, y) : sh.moveTo(x, y); } return [P(new T.ShapeGeometry(sh), WHITE, 'paint')]; }; // Allied white star
const cross = (s: number) => [P(box(s, s * .38, .01), WHITE, 'paint'), P(box(s * .38, s, .01), WHITE, 'paint'), P(box(s, s * .2, .01), '#141414', 'paint', 0, 0, .008), P(box(s * .2, s, .01), '#141414', 'paint', 0, 0, .008)]; // German Balkenkreuz

// --- buildings and cover ---
// The keys are the sim's obstacle and cover kinds (CFG in sim.ts). What players see: house is a stone farmhouse, oiltank a concrete bunker, derrick a ruined church tower, wreck a burnt-out truck
const M: Record<string, () => Part[]> = {
  house: () => { const st = ['#b4a98f', '#a2977f', '#c0b59a'], wood = '#5a3f27', o = [P(rbox(5.4, .35, 4.6, .05), '#6f685a', 'stone', 0, .12, 0)], wall = (x: number, z: number, l: number, ry: number, hs: number[]) => hs.forEach((h, i) => o.push(P(rbox(l / hs.length + .01, h, .34, .03), st[i % 3], 'stone', x + Math.cos(ry) * (-l / 2 + (i + .5) * l / hs.length), .2 + h / 2, z - Math.sin(ry) * (-l / 2 + (i + .5) * l / hs.length), 0, ry, 0)));
    wall(0, -2, 5, 0, [2.8, 2.8, 2.8, 2.8, 2.8, 2.5, 1.7, 1.2]); wall(-2.35, 0, 4, 1.571, [2.8, 2.8, 2.8, 2.8, 2.8, 2.8]); wall(2.35, 0, 4, 1.571, [.9, .6, 1.1, 1.6, 1.3, 1]); wall(-1.7, 2, 1.5, 0, [2.8, 2.8, 2.4]); wall(1.6, 2, 1.6, 0, [.5, 1.1, 1.5]);
    // corner stones, the gable that still stands, its chimney
    for (const z of [-2, 2]) for (let i = 0; i < 6; i++) o.push(P(rbox(i % 2 ? .62 : .42, .4, .42, .03), '#8b826d', 'stone', -2.36 + (i % 2 ? .1 : 0), .42 + i * .46, z)); o.push(P(prof([[-2.15, 0], [2.15, 0], [0, 1.2]], .34, .02), st[0], 'stone', -2.35, 2.98, 0), P(rbox(.5, 1.35, .7, .04), '#8f5a44', 'brick', -2.3, 4.2, 0), P(rbox(.62, .12, .82, .02), '#6f685a', 'stone', -2.3, 4.9, 0));
    // slate roof over the left part, bare rafters on the burnt end
    for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) if (sd < 0 ? i < 6 : i < 4) o.push(P(rbox(.52, .1, 2.62, .03), ['#59616a', '#4c545d', '#656c72'][i % 3], 'tile', -2.3 + i * .5, 3.55, sd * 1.12, sd * .5, 0, 0));
    for (let i = 0; i < 6; i++) o.push(P(box(.13, .13, 5), wood, 'wood', -2.4 + i * .95, 2.95 - (i > 3 ? (i - 3) * .32 : 0), 0, i > 3 ? .12 : 0, 0, i > 3 ? .15 : 0)); o.push(P(box(4.4, .16, .16), '#4d3521', 'wood', -.35, 4.12, 0, 0, 0, -.03));
    // windows with shutters on three walls, the door hanging open
    const casement = (x: number, z: number, ry: number) => o.push(...at([P(box(.66, .86, .05), '#14120f', 'rubber'), P(rbox(.86, .12, .12, .02), '#8b826d', 'stone', 0, .5, .02), P(rbox(.86, .1, .16, .02), '#8b826d', 'stone', 0, -.48, .04), P(box(.04, .86, .02), wood, 'wood', 0, 0, .03), ...[-1, 1].map(k => P(rbox(.3, .86, .05, .01), '#5d7378', 'wood', k * .5, 0, .04, 0, -k * .25, 0))], x, 1.75, z, ry));
    casement(-1.6, 2.19, 0); casement(-1.3, -2.19, Math.PI); casement(.35, -2.19, Math.PI); casement(-2.54, -.9, -Math.PI / 2); casement(-2.54, .9, -Math.PI / 2);
    o.push(P(rbox(.95, 1.9, .09, .02), '#4b3a28', 'wood', -.55, 1.15, 2.25, -.2, .5, 0)); for (let i = 0; i < 7; i++) o.push(P(rbox(.5, .08, .32, .02), ['#59616a', '#4c545d', '#8f5a44'][i % 3], 'tile', 1.2 + rr() * 1.6, .34 + rr() * .1, -1.4 + rr() * 3, rr() * .4, rr() * 3, rr() * .4)); o.push(P(rock(.7, 3, 1), '#a0967e', 'stone', 1.4, .45, .5), P(rock(.5, 5, 1), st[1], 'stone', .5, .35, 1.2), P(rock(.42, 8, 1), st[0], 'stone', 2.6, .25, 2.5), P(rbox(.8, .8, .8, .04), '#7b6038', 'wood', -1.5, .7, -1.2, 0, .3, 0)); return o; },
  // the gun slit faces local z-, the steel door z+
  oiltank: () => { const c = '#8e8d84', d = '#7b7a72', k = '#121210', o = [P(prof([[-2.15, 0], [1.9, 0], [1.9, 2.1], [-1.5, 2.1]], 4.3, .1), c, 'concrete'), P(rbox(4.6, .55, 4.1, .16), d, 'concrete', 0, 2.3, .05), P(rbox(3.3, .26, .75, .06), d, 'concrete', 0, 1.9, -1.9), P(rbox(3.3, .3, .7, .06), d, 'concrete', 0, 1.02, -2), P(box(2.7, .6, .1), k, 'rubber', 0, 1.45, -1.93), P(cyl(.09, .12, 1.3, 10), '#2a2a28', 'steel', .35, 1.45, -2.4, 1.571, 0, 0), P(cyl(.15, .15, .18, 10), '#2a2a28', 'steel', .35, 1.45, -2.95, 1.571, 0, 0)];
    for (const sd of [-1, 1]) { o.push(P(rbox(.5, 1.7, .9, .08), d, 'concrete', sd * 1.75, .85, -1.8, -.28, 0, 0)); for (let i = 0; i < 4; i++) o.push(P(rock(.55 - i * .05, i + 3, 1), ['#6b5a3c', '#5f6438'][i % 2], 'soil', sd * 2.2, .2, -1.1 + i * .9)); }
    o.push(P(rbox(1.1, 1.65, .1, .03), '#4b4f45', 'concrete', -.8, .85, 1.95), P(box(.82, 1.45, .06), k, 'steel', -.8, .75, 2.02), P(box(.55, .1, .03), '#5a5b52', 'steel', -.8, 1.1, 2.07), P(cyl(.16, .16, .5, 10), '#4a4a44', 'steel', 1.2, 2.8, .9), P(cyl(.24, .24, .08, 10), '#3b3b36', 'steel', 1.2, 3.08, .9));
    // turf and netting over the roof, a shell scar
    for (let i = 0; i < 7; i++) o.push(P(rock(.8, i + 1, 2), ['#565a38', '#66603f', '#4c5234'][i % 3], 'soil', -1.3 + rr() * 2.6, 2.52, -1 + rr() * 2.1, 0, rr() * 6, 0, 1.25, .16 + i * .006, 1)); o.push(P(rock(.4, 9, 1), k, 'concrete', -1.35, 1.0, -1.9, 0, 0, 0, 1, .9, .35)); return o; },
  // tall at one corner only, so that it hides little of the battlefield
  derrick: () => { const st = ['#aaa18b', '#978e79', '#b7ae98'], k = '#15130f', o = [P(rbox(4.3, .35, 4.3, .05), '#6f685a', 'stone', 0, .1, 0)];
    // four walls of stone piers with broken tops, outer face at 1.75
    [[7.4, 6.6, 5.9, 4.6, 3.8], [3, 2.3, 1.5, 2.6, 3.4], [7.4, 6.8, 5.4, 4, 3], [4, 3.2, 2.2, 2.6, 3.2]].forEach((hs, w) => hs.forEach((h, i) => { const t = -1.36 + i * .68, x = w < 2 ? t : w === 2 ? -1.5 : 1.5, z = w > 1 ? t : w ? 1.5 : -1.5; o.push(P(rbox(w < 2 ? .7 : .5, h, w < 2 ? .5 : .7, .03), st[(i + w) % 3], 'stone', x, .2 + h / 2, z), P(rock(.3, i + w * 5, 0), st[(i + w + 1) % 3], 'stone', x, h + .2, z, 0, i, 0, 1, .55, 1)); }));
    for (const [x, z, h] of [[-1.7, -1.7, 7.8], [1.7, -1.7, 3.6], [-1.7, 1.7, 3], [1.7, 1.7, 3.3]]) o.push(P(rbox(.6, h, .6, .05), '#8b826d', 'stone', x, .2 + h / 2, z));
    // pointed windows and the door, ledges
    const arch = (x: number, y: number, z: number, ry: number, w: number, h: number) => o.push(...at([P(box(w, h, .04), k, 'rubber'), P(cyl(w / 2, w / 2, .04, 14), k, 'rubber', 0, h / 2, 0, 1.571, 0, 0), P(new T.TorusGeometry(w / 2 + .07, .08, 6, 12, Math.PI), '#7c735f', 'stone', 0, h / 2, .02)], x, y, z, ry));
    arch(-.34, 4.6, -1.76, Math.PI, .7, .9); arch(-1.76, 4.6, -.34, -Math.PI / 2, .7, .9); arch(-1.76, 1.9, -.34, -Math.PI / 2, .34, .6); arch(0, .95, 1.76, 0, .85, 1); arch(0, 2.1, -1.76, Math.PI, .34, .6);
    o.push(P(rbox(3.7, .18, .6, .03), '#8b826d', 'stone', 0, 3.3, -1.55), P(rbox(.6, .18, 3.7, .03), '#8b826d', 'stone', -1.55, 3.3, 0));
    // the fallen bell, beams and rubble
    o.push(P(lathe([[.001, .62], [.22, .58], [.3, .4], [.34, .14], [.48, 0]], 16), '#6f5a30', 'steel', .7, .65, .6, 1.2, 0, .5), P(box(2.6, .18, .18), '#4a3522', 'wood', .1, 1, .2, 0, .7, .3), P(box(2.2, .16, .16), '#55402a', 'wood', .3, .7, -.4, 0, -.5, -.22)); for (let i = 0; i < 14; i++) o.push(P(rock(.2 + rr() * .3, i, 1), st[i % 3], 'stone', -1.9 + rr() * 3.9, .3 + rr() * .15, -1.2 + rr() * 3.3, rr(), rr() * 6, rr())); return o; },
  rock: () => [P(rock(1.75, 1, 3), '#7f7c6e', 'stone', -.4, .55, .2, 0, .4, 0, 1.1, .85, .95), P(rock(1.25, 2, 3), '#8b8878', 'stone', 1.1, .4, -.5, .4, 0, 0), P(rock(.8, 3), '#74716a', 'stone', .7, .3, 1.1, 0, 1, 0), P(rock(.95, 4), '#6d6f58', 'stone', -1.4, .3, -1), P(rock(.4, 5, 1), '#8b8878', 'stone', 2, .1, .8), P(rock(.35, 6, 1), '#7f7c6e', 'stone', -1.9, .1, .9)],
  wreck: () => { const c = '#453c30', b = '#2c2521', o = [P(rbox(1.8, .3, 4.4, .05), b, 'rust', 0, .8, 0, 0, 0, .1), P(rbox(1.8, .9, 1.25, .12), c, 'rust', .02, 1.45, 1, .06, 0, .1), P(rbox(1.7, .1, 1.3, .04), '#6e4128', 'rust', -.05, 2.05, .95, .1, 0, .16), P(rbox(1.35, .65, 1, .12), '#3a332a', 'rust', .05, 1.15, 2.05, 0, 0, .1), P(rbox(1.9, .5, .08, .02), c, 'wood', .1, 1.3, -2.15, .2, 0, .1), P(rbox(.08, .55, 2.5, .02), c, 'wood', -.95, 1.35, -.95, 0, 0, .25), P(rbox(.08, .45, 1.6, .02), c, 'wood', 1.1, 1.1, -1.2, .1, 0, -.4)]; for (let i = 0; i < 3; i++) o.push(P(new T.TorusGeometry(.92, .035, 5, 10, Math.PI), '#3a352c', 'steel', .02, 1.55, -.4 - i * .7, 0, 0, .1)); for (const [x, z] of [[-1, 1.75], [1, 1.75], [-1, -1.3], [1.15, -1.6]]) o.push(P(new T.TorusGeometry(.4, .15, 8, 16), '#1c1917', 'rubber', x, .5, z, 0, 1.571, 0), P(cyl(.24, .24, .16, 12), '#453f35', 'rust', x, .5, z, 0, 0, 1.571)); for (let i = 0; i < 5; i++) o.push(P(box(.5, .32, .03), '#171513', 'canvas', (i % 2 ? .62 : -.6), 2.02 + (i % 3) * .12, -.4 - (i % 3) * .7, .3 * i, .2, (i % 2 ? -.8 : .8))); for (let i = 0; i < 7; i++) o.push(P(rock(.14 + rr() * .12, i, 0), '#1d1a17', 'rust', -1.4 + rr() * 2.8, .08, -2.4 + rr() * 4.8)); return o; },
  sandbags: () => { const o: Part[] = [], cs = ['#a8936a', '#96825b', '#b39e74', '#8d7a56'], g = ball(.5, HD ? 9 : 7, HD ? 6 : 4); { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (v: number) => Math.sign(v) * Math.pow(Math.abs(v) * 2, .72) / 2; p.setXYZ(i, k(x), k(y), k(z)); } g.computeVertexNormals(); smoothN(g); } for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - (r === 3 ? 2 : r % 2); i++) for (const s of r < 2 ? [-.24, .26] : [0]) o.push(P(g, cs[(i + r * 2 + (s > 0 ? 1 : 0)) % 4], 'sack', -2.42 + i * .96 + (r % 2 ? .46 : 0) + (r === 3 ? .9 : 0) + (rr() - .5) * .07, .13 + r * .265, s + (rr() - .5) * .07, (rr() - .5) * .16, (rr() - .5) * .2, (rr() - .5) * .1, .99, .34, r < 2 ? .56 : .66)); return o; },
  wall: () => { const o: Part[] = [], hs = [.95, 1, .9, .7, 1, 1.05, .95, .55, .8]; for (let i = 0; i < 9; i++) for (let y = 0, k = 0; y < hs[i] - .05; k++) { const h = .24 + rr() * .14; o.push(P(rock(.36, i + k * 3, 1), ['#8d8876', '#9b9683', '#7f7a69', '#898068'][(i * 3 + k) % 4], 'stone', -2.35 + i * .59 + (k % 2 ? .16 : 0) + (rr() - .5) * .08, y + h * .5, (rr() - .5) * .1, rr() * .3, rr() * 6, rr() * .3, 1.02, h * 1.5, .95)); y += h * .82; } for (let i = 0; i < 5; i++) o.push(P(rock(.22, i, 1), '#8c8772', 'stone', -2 + rr() * 4.4, .06, (rr() < .5 ? -1 : 1) * (.55 + rr() * .5))); return o; },
};
const ALLOBJ: Part[] = [];
{
  const all = ALLOBJ, G0 = (x: number, z: number) => hAt(x, z); C.obst.forEach(o => all.push(...at(M[o.k](), o.x, G0(o.x, o.z) - .03, o.z, o.z < 0 ? Math.PI : 0))); C.cover.forEach(([x, z, a, k]) => { const m = M[k](), c = Math.cos(a), s = Math.sin(a); m.forEach(p => { const lx = p.m.elements[12]; p.m.elements[13] += G0(x + c * lx, z + s * lx); }); all.push(...at(m, x, 0, z, -a)); });
  // landing craft
  const L = '#59665f', D2 = '#46524c', ship = [P(prof([[-3.9, .35], [-3.1, 0], [6.6, 0], [7.4, .8], [7.4, 2.5], [-3.4, 2.5], [-3.9, 2.2]], .32, .04), L, 'paint', -2.55, 0, 0), P(prof([[-3.9, .35], [-3.1, 0], [6.6, 0], [7.4, .8], [7.4, 2.5], [-3.4, 2.5], [-3.9, 2.2]], .32, .04), L, 'paint', 2.55, 0, 0), P(rbox(5, .3, 10.6, .05), D2, 'paint', 0, .3, 1.8), P(rbox(4.9, .18, 3.3, .05), '#6a756d', 'paint', 0, .28, -5, .2, 0, 0), P(rbox(5.2, 1.6, 2, .1), L, 'paint', 0, 2.1, 6.4), P(rbox(1.7, 1.4, 1.5, .12), D2, 'paint', 0, 3.5, 6.3), P(box(1.4, .3, .06), '#1c2426', 'glass', 0, 3.75, 5.53), P(cyl(.06, .08, 3.4, 8), '#3b413c', 'steel', .5, 5.6, 6.6), P(cyl(.3, .34, .5, 12), '#3b413c', 'paint', -1.6, 3.1, 6.3), P(cyl(.05, .06, 1.7, 8), '#2b2d2a', 'steel', -1.6, 3.5, 5.6, 1.4, 0, 0)];
  for (let i = 0; i < 9; i++) ship.push(P(box(.1, 2, .12), D2, 'paint', -2.76, 1.4, -2.4 + i * 1.05), P(box(.1, 2, .12), D2, 'paint', 2.76, 1.4, -2.4 + i * 1.05)); for (let i = 0; i < 7; i++) ship.push(P(box(4.5, .05, .1), '#58635b', 'paint', 0, .46, -2.6 + i * 1.1)); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) ship.push(P(new T.TorusGeometry(.36, .13, 7, 12), '#1d1b19', 'rubber', s * 2.86, 1.2, -1.6 + i * 2.2, 0, 1.571, 0));
  for (const sd of [-1, 1]) ship.push(...on(star(.62), sd * 2.84, 1.6, 4.3, 0, sd * Math.PI / 2));
  all.push(...at(ship, -9, -.42, 41.4, .12));
  // tents and crates
  const tent = new T.BufferGeometry(), tv: number[] = []; { const nX = 10, nZ = 6, f = (u: number, v: number) => { const x = (u - .5) * 4.4, e = Math.abs(x) / 2.2; return [x, 2.5 * (1 - Math.pow(e, 1.15)) - .22 * Math.sin(v * Math.PI) * (1 - e) - .05 * Math.sin(v * TAU * 3) * e, (v - .5) * 5.4]; }; for (let i = 0; i < nX; i++) for (let j = 0; j < nZ; j++) { const a = f(i / nX, j / nZ), b = f((i + 1) / nX, j / nZ), c = f(i / nX, (j + 1) / nZ), d = f((i + 1) / nX, (j + 1) / nZ); tv.push(...a, ...c, ...b, ...b, ...c, ...d); } tent.setAttribute('position', new T.Float32BufferAttribute(tv, 3)); tent.computeVertexNormals(); smoothN(tent); }
  const crate = (x: number, y: number, z: number, s: number, ry: number) => at([P(rbox(1, .8, 1, .03), '#8a6b40', 'wood', 0, .4, 0), ...[-.42, .42].flatMap(k => [P(box(.12, .84, 1.06), '#6f5431', 'wood', k, .4, 0), P(box(1.06, .12, .12), '#6f5431', 'wood', 0, .4 + k * .8, .5)])], x, y, z, ry, s);
  all.push(...at([P(tent, '#6f7550', 'canvas'), P(cyl(.05, .05, 2.6, 6), '#5a4128', 'wood', 0, 1.25, 2.72), P(cyl(.05, .05, 2.6, 6), '#5a4128', 'wood', 0, 1.25, -2.72)], 9, G0(9, 36.4), 36.4, .3), ...crate(4.2, G0(4.2, 38.6), 38.6, 1.1, .2), ...crate(5.6, G0(5.6, 38.9), 38.9, 1, .6), ...crate(4.8, G0(4.8, 38.7) + .86, 38.7, .85, .9)); for (let i = 0; i < 4; i++) all.push(...at([P(cyl(.36, .36, .95, 16), i % 2 ? '#5b6248' : '#7a4a30', 'paint', 0, .48, 0), P(new T.TorusGeometry(.365, .025, 5, 16), '#444', 'steel', 0, .32, 0, 1.571, 0, 0), P(new T.TorusGeometry(.365, .025, 5, 16), '#444', 'steel', 0, .64, 0, 1.571, 0, 0)], 6.6 + (i % 2) * .8, G0(7, 32), 31.6 + (i > 1 ? .8 : 0), i));
  // headquarters bunker
  const B = '#8f8b7a', by = G0(0, -40) - .1; all.push(P(prof([[-3, 0], [3.2, 0], [2.6, 2.7], [-2.6, 2.7]], 9.6, .12), B, 'concrete', 0, by, -40.2), P(rbox(10.2, .6, 6.2, .16), '#7e7a6a', 'concrete', 0, by + 2.95, -40.2), P(rbox(6.4, .5, 1, .05), '#141310', 'rubber', 0, by + 1.95, -37.75), P(rbox(3.4, 1.3, 3.2, .16), B, 'concrete', 0, by + 3.8, -40.8), P(cyl(.07, .09, 2.2, 8), '#2a2a28', 'steel', -1.4, by + 1.95, -36.9, 1.571, 0, 0), P(cyl(.07, .09, 2.2, 8), '#2a2a28', 'steel', 1.4, by + 1.95, -36.9, 1.571, 0, 0));
  for (let i = 0; i < 22; i++) all.push(P(rock(.4, i, 1), i % 2 ? '#6f7048' : '#7c7b5c', 'stone', -5 + i * .47, by + 3.2, -37.6 + rr() * .4)); const k7 = M.sandbags(), k8 = M.sandbags(); all.push(...at(k7, -7.6, G0(-7.6, -36), -36), ...at(k8, 7.6, G0(7.6, -36), -36), ...at(M.oiltank(), 13, G0(13, -41), -41, Math.PI, 1.2), ...at(M.oiltank(), -14, G0(-14, -42), -42, Math.PI, 1.1));
  // power poles and small debris
  for (const [x, z, r] of [[-27, 20, .05], [-27.5, 2, -.08], [-26.5, -18, .12], [27.5, 22, -.05], [27, -2, .1], [28, -22, -.22]]) all.push(...at([P(cyl(.11, .15, 7, 8), '#5b4a37', 'wood', 0, 3.4, 0, 0, 0, r), P(box(1.9, .12, .12), '#4f3f2e', 'wood', -r * 6.2, 6.3, 0, 0, 0, r), ...[-.8, 0, .8].map(k => P(cyl(.06, .08, .2, 6), '#cfd4cf', 'glass', -r * 6.4 + k, 6.48 + k * r, 0))], x, G0(x, z), z, .4)); for (let i = 0; i < 46; i++) { const x = (rr() - .5) * 56, z = (rr() - .5) * 64; if (roadAt(x, z) < .75) all.push(P(rock(.12 + rr() * .2, i, 1), '#837d6b', 'stone', x, G0(x, z) + .03, z, 0, rr() * 6, 0, 1, .7, 1)); }
  const zone = new Map<string, Part[]>(); for (const p of all) { const e = p.m.elements, k = Math.floor((e[12] + 60) / 20) + ',' + Math.floor((e[14] + 60) / 20); zone.has(k) ? zone.get(k)!.push(p) : zone.set(k, [p]); } for (const ps of zone.values()) { const m = new T.Mesh(merge(ps, { ao: .9, gy: hAt }), VM); m.castShadow = m.receiveShadow = true; propG.add(m); }
}

// --- plants: every leaf is a model that sways in the wind ---
const leafGeo = () => ({ p: [] as number[], n: [] as number[], w: [] as number[], s: [] as number[], tri(a: number[], b: number[], c: number[], n: number[], w: number[], s: number[]) { this.p.push(...a, ...b, ...c); this.n.push(...n, ...n, ...n); this.w.push(...w); this.s.push(...s); }, done() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('wind', new T.Float32BufferAttribute(this.w, 1)); g.setAttribute('shade', new T.Float32BufferAttribute(this.s, 1)); return g; } });
const nrm = (v: number[]) => { const l = Math.hypot(...v) || 1; return v.map(t => t / l); };
let grassI: T.Group; {
  // bushes and leafy trees
  const clump = (n: number, r: number, seed: number, low = .1) => { const f = leafGeo(), big = HD ? 1 : 1.35; if (!HD) n = n * .55 | 0; for (let i = 0; i < n; i++) { const a = nh(i, seed) * TAU, e = low + (1 - low) * nh(i, seed + 1), y = e, c = Math.sqrt(1 - y * y), d = [Math.cos(a) * c, y, Math.sin(a) * c], k = r * (.5 + .5 * nh(i, seed + 2)), L = r * (.42 + .3 * nh(i, seed + 4)) * big, s = nrm([-d[2] + nh(i, 5) - .5, .35 * (nh(i, 6) - .5), d[0] + nh(i, 7) - .5]), B2 = d.map(v => v * k), T2 = [B2[0] + d[0] * L, B2[1] + d[1] * L * .5 - L * .28, B2[2] + d[2] * L], q = [0, 1, 2].map(j => (B2[j] + T2[j]) / 2 + s[j] * L * .27 + (j === 1 ? .04 * r : 0)), p2 = [0, 1, 2].map(j => (B2[j] + T2[j]) / 2 - s[j] * L * .27 + (j === 1 ? .04 * r : 0)), N = nrm([d[0], d[1] + .55, d[2]]), sh = .45 + .75 * k / r * (.55 + .45 * y); f.tri(B2, q, T2, N, [.03, .1, .16], [sh * .7, sh, sh * 1.15]); f.tri(B2, T2, p2, N, [.03, .16, .1], [sh * .7, sh * 1.15, sh * .95]); } return f.done(); };
  const bushG = merge([P(clump(70, 1, 11), '#51702f', 'leaf', 0, .05, 0, 0, 0, 0, 1.15, .85, 1.15), P(clump(30, .7, 17), '#64843a', 'leaf', .7, .05, .35)]);
  const treeG = merge([limb([0, -.3, 0], [.25, 4.2, 0], .24, '#5b4b3a', 'trunk', 7), limb([.25, 3.4, 0], [1.6, 5.6, .5], .12, '#5b4b3a', 'trunk', 6), limb([.25, 3.6, 0], [-1.3, 5.4, -.6], .12, '#5b4b3a', 'trunk', 6), P(clump(90, 2.1, 21, -.25), '#41622a', 'leaf', .3, 6, 0), P(clump(70, 1.7, 25, -.2), '#4b6d2e', 'leaf', 1.9, 5.3, .7), P(clump(70, 1.7, 29, -.2), '#3c5a27', 'leaf', -1.6, 5.1, -.8), P(clump(50, 1.4, 33, -.2), '#557632', 'leaf', .2, 5.2, 1.7)]);
  // apple trees in the orchards, and the hedgerows that divide the fields. Both stay outside the battlefield: the sim knows no cover there
  const appleG = merge([limb([0, -.3, 0], [.1, 1.5, 0], .2, '#5b4a38', 'trunk', 7), limb([.1, 1.3, 0], [.85, 2.4, .35], .09, '#5b4a38', 'trunk', 5), limb([.1, 1.35, 0], [-.75, 2.3, -.3], .09, '#5b4a38', 'trunk', 5), P(clump(80, 1.5, 41, -.35), '#4f7a30', 'leaf', 0, 2.75, 0), P(clump(45, 1.1, 43, -.3), '#5f8a38', 'leaf', .8, 2.45, .55), P(clump(45, 1.1, 47, -.3), '#456e2c', 'leaf', -.75, 2.55, -.5), ...Array.from({ length: 16 }, (_, i) => { const a = nh(i, 51) * TAU, y = nh(i, 52) * 1.3 - .45, k = Math.sqrt(Math.max(0, 1 - y * y / 1.8)) * 1.7; return P(new T.IcosahedronGeometry(.11, 0), i % 4 ? '#b5362a' : '#c9a132', 'wood', Math.cos(a) * k, 2.75 + y, Math.sin(a) * k); })]);
  const hedgeG = merge([P(rock(1, 4, 1), '#4a3b26', 'soil', 0, .05, 0, 0, 0, 0, 1, .55, 2.3), ...[-1.25, 0, 1.25].map((z, i) => P(clump(55, 1, 61 + i, -.1), ['#3d5f27', '#486b2b', '#355422'][i], 'leaf', i === 1 ? .1 : -.08, .45 + (i === 1 ? .25 : 0), z, 0, 0, 0, 1.15, 1.2, 1.05))]);
  const bush: P2[] = [], tree: P2[] = [], apple: P2[] = [], hedge: [x: number, z: number, a: number][] = [], near = (x: number, z: number, r: number) => C.points.every(p => hyp(p.x - x, p.z - z) > 8.5) && C.cover.every(c => hyp(c[0] - x, c[1] - z) > r) && C.obst.every(o => hyp(o.x - x, o.z - z) > r + 1.5) && CR.every(c => hyp(c[0] - x, c[1] - z) > c[2] + 1) && roadAt(x, z) < .3;
  for (let i = 0; i < 92; i++) { const n = i % 3 === 0, s = rr() < .5 ? -1 : 1; tree.push(n ? [(rr() - .5) * 90, -58 - rr() * 18] /* far back, so they stay out of view when the scenery is turned */ : [s * (33 + rr() * 26), -62 + rr() * 84]); } for (let i = 0; i < 110; i++) { const x = (rr() - .5) * 54, z = -32 + rr() * 60; if (near(x, z, 3)) bush.push([x, z]); } for (let i = 0; i < 170; i++) bush.push([(rr() < .5 ? -1 : 1) * (26.8 + rr() * 16), -58 + rr() * 88]);
  const CROSS = [-30, -10, 10]; // z of the hedgerows that run away from the battlefield
  for (const s of [-1, 1]) {
    for (let z = -44; z < 22; z += 3.5) hedge.push([s * 30.4, z, 0]); for (const z of CROSS) for (let x = 33.5; x < 52; x += 3.5) hedge.push([s * x, z, Math.PI / 2]);
    for (let x = 34; x < 50; x += 5) for (let z = -41; z < 19; z += 5) if (CROSS.every(c => Math.abs(c - z) > 2.4)) apple.push([s * (x + rr() * 1.4), z + rr() * 1.4]);
  }
  for (let x = -28; x <= 28; x += 3.5) hedge.push([x, -48, Math.PI / 2]);
  const O = new T.Object3D(), tint = new T.Color();
  interface Plant { x: number; y: number; z: number; a: number; s: number; c: P3; rx?: number; rz?: number }
  // the bounds get a margin because leaves sway in the wind
  const veg = (geo: T.BufferGeometry, list: Plant[], cell: number, sh: boolean, parent: T.Object3D = plantG) => { const cs = new Map<string, Plant[]>(); list.forEach(o => { const k = Math.floor(o.x / cell) + ',' + Math.floor(o.z / cell); cs.has(k) ? cs.get(k)!.push(o) : cs.set(k, [o]); }); for (const l of cs.values()) { const gg = new T.BufferGeometry(); for (const k in geo.attributes) gg.setAttribute(k, geo.attributes[k]); const m = new T.InstancedMesh(gg, VL, l.length); l.forEach((o, i) => { O.position.set(o.x, o.y, o.z); O.rotation.set(o.rx || 0, o.a, o.rz || 0); O.scale.setScalar(o.s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, tint.setRGB(...o.c)); }); m.computeBoundingSphere(); m.boundingSphere!.radius += 1.5; m.userData.n = l.length; m.castShadow = sh; m.receiveShadow = true; parent.add(m); } };
  const mk = (a: P2[], s0: number, s1: number) => a.map(([x, z]): Plant => { const v = .78 + rr() * .42; return { x, y: hAt(x, z) - .08, z, a: rr() * 6.3, rx: (rr() - .5) * .14, rz: (rr() - .5) * .14, s: s0 + rr() * s1, c: [v * (1 + rr() * .22), v, v * .92] }; });
  veg(appleG, mk(apple, .85, .35), 30, true); veg(hedgeG, hedge.map(([x, z, a]): Plant => { const v = .8 + rr() * .3; return { x, y: hAt(x, z) - .1, z, a, s: .95 + rr() * .2, c: [v, v, v * .92] }; }), 30, true); veg(bushG, mk(bush, .55, .75), 30, true); veg(treeG, mk(tree, .9, .7), 30, true);
  // grass
  const gb = leafGeo(); for (let i = 0; i < 9; i++) { const a = nh(i, 3) * TAU, r = nh(i, 4) * .22, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .26 + nh(i, 6) * .34, b = nh(i, 8) * TAU, w = .035, ln = .1 + nh(i, 9) * .2, c = Math.cos(b), s = Math.sin(b); gb.tri([x - c * w, 0, z - s * w], [x + c * w, 0, z + s * w], [x - s * ln, h, z + c * ln], nrm([-s * .25, 1, c * .25]), [0, 0, .17], [.5, .5, 1.35]); }
  const N = HD ? QS.high.grass : QS.mid.grass * 1.6 | 0, gl: Plant[] = []; for (let t = 0; gl.length < N && t < N * 5; t++) { const x = (rr() - .5) * 76, z = -52 + rr() * 82; if (roadAt(x, z) > .22 || rr() > .25 + 1.1 * nf(x * .2, z * .2) || z > 25 + nh(x, 1) * 5 || CR.some(c => hyp(c[0] - x, c[1] - z) < c[2] * 1.1) || C.obst.some(o => Math.abs(x - o.x) < o.w && Math.abs(z - o.z) < o.d)) continue; const d = nf(x * .37 + 9, z * .37), v = .7 + rr() * .5; gl.push({ x, y: hAt(x, z) - .02, z, a: rr() * 6.3, s: (HD ? .8 : .95) + rr() * .9, c: [v * (1 + d * .55), v, v * (.95 - d * .3)] }); }
  grassI = new T.Group(); veg(merge([P(gb.done(), '#76883a', 'grass')]), gl, 13, false, grassI);
}
// point flags: waving cloth
const flags = C.points.map(p => { const g = new T.Group(), y = hAt(p.x, p.z), pole = new T.Mesh(merge([P(cyl(.06, .09, 7.2, 10), '#a49c88', 'wood', 0, 3.5, 0), P(ball(.13, 10, 8), '#c9a040', 'steel', 0, 7.15, 0), P(rock(.4, 3, 2), '#7f7a69', 'stone', .1, .05, .1)]), VM), cg = new T.PlaneGeometry(2.3, 1.4, 14, 6).translate(1.2, 0, 0), n = cg.attributes.position.count, wa = new Float32Array(n), cl = new T.Mesh(merge([(() => { for (let i = 0; i < n; i++) wa[i] = 0; const q = P(cg, '#ffffff', 'canvas'); return q; })()]), uber({ two: 1, rim: .15 })); cl.material.color = new T.Color(); pole.castShadow = cl.castShadow = true; pole.receiveShadow = true; g.add(pole, cl); g.position.set(p.x, y, p.z); flagG.add(g); cl.userData.p = (cl.geometry.attributes.position.array as Float32Array).slice(); return cl; });

// --- soldiers, machine guns, tanks ---
const SK = '#b98a66';
// u jacket, d trousers, h helmet, w webbing, g gaiters or boots, f foot, t and t2 tank paint.
// The team picks the army, the side picks the blue or red trim on helmets and turrets
const LOOK: Record<Team, Record<'u' | 'd' | 'h' | 'w' | 'g' | 'f' | 't' | 't2', string>> = {
  america: { u: '#6b6238', d: '#5b5534', h: '#4b4d2c', w: '#a8986a', g: '#978a62', f: '#4a2f1d', t: '#596030', t2: '#4a5029' }, // olive drab
  germany: { u: '#76766a', d: '#65655a', h: '#575950', w: '#2b241e', g: '#1f1b18', f: '#1c1917', t: '#a69158', t2: '#897842' }, // field grey, dark yellow tanks
};
// Helmet profiles. The German one reaches lower at the sides and back
const M1 = [[.001, .235], [.09, .228], [.165, .19], [.205, .115], [.215, .02], [.232, -.034], [.224, -.048], [.2, -.02]];
const STAHL = [[.001, .232], [.1, .222], [.175, .18], [.208, .1], [.214, .01], [.22, -.04], [.272, -.105], [.262, -.12], [.2, -.03]];
function helmet(de: boolean) {
  const g = lathe(de ? STAHL : M1, HD ? 16 : 10); if (!de) return g;
  // cut high above the face
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), f = p.getZ(i) / (hyp(p.getX(i), p.getZ(i)) || 1); if (y < .01 && f > 0) p.setY(i, y + Math.min(1, f * 1.3) ** 2 * .09); } g.computeVertexNormals(); return smoothN(g);
}
// Soldier parts for the rig in soldier.ts. The torso keeps standing coordinates (feet at y 0); limbs hang down -y from their joint, the head sits on the neck, the rifle points z+ from the grip
const LIMB = { thigh: .37, shin: .36, arm: .3, fore: .3, ankle: .09 };
function manKit(team: Team, s: number) {
  const c = LOOK[team], de = team === 'germany';
  const gear = de ? [
    // triple ammo pouches, Y straps, gas mask canister, bread bag and mess kit
    ...[-.19, -.13, -.07, .07, .13, .19].map(x => P(rbox(.052, .12, .065, .012), c.w, 'cloth', x, .92, .17)), P(box(.042, .5, .02), c.w, 'cloth', -.12, 1.2, .157, 0, 0, -.12), P(box(.042, .5, .02), c.w, 'cloth', .12, 1.2, .157, 0, 0, .12),
    P(cyl(.072, .072, .34, 10), '#66726a', 'paint', -.02, .97, -.21, 0, 0, 1.35), ...[-.12, 0, .12].map(x => P(cyl(.077, .077, .02, 10), '#4a544e', 'paint', x - .02, .97 + x * .22, -.21, 0, 0, 1.35)), P(rbox(.2, .15, .08, .03), '#6b6248', 'cloth', .17, .86, -.16), P(rbox(.17, .19, .09, .04), '#4a5348', 'paint', .04, 1.24, -.2),
  ] : [
    // cartridge belt pouches, suspenders, haversack with a bedroll, canteen
    ...[-.15, -.05, .07, .17].map(x => P(rbox(.085, .11, .07, .02), c.w, 'cloth', x, .92, .17)), P(box(.05, .5, .02), c.w, 'cloth', -.13, 1.2, .155, 0, 0, .1), P(box(.05, .5, .02), c.w, 'cloth', .13, 1.2, .155, 0, 0, -.1),
    P(rbox(.36, .36, .19, .06), '#7d7450', 'cloth', 0, 1.22, -.24), P(caps(.075, .34, 8), '#8f845c', 'cloth', 0, 1.45, -.24, 0, 0, 1.571), P(cyl(.07, .07, .2, 10), '#5a6040', 'paint', -.2, .88, -.17), P(rbox(.13, .16, .08, .02), c.w, 'cloth', .19, .86, -.15),
  ];
  return {
    body: merge([P(rbox(.5, .5, .3, .11), c.u, 'cloth', 0, 1.2, 0), P(rbox(.44, .24, .28, .1), c.u, 'cloth', 0, .9, 0), P(rbox(.47, .075, .31, .02), c.w, 'cloth', 0, .93, 0), ...gear, P(cyl(.065, .075, .14, 8), SK, 'skin', 0, 1.47, .01)]),
    head: merge([P(ball(.128, HD ? 10 : 7, HD ? 7 : 5), SK, 'skin', 0, .12, .015, 0, 0, 0, .95, 1.12, 1.02), P(ball(.03, 6, 5), SK, 'skin', 0, .115, .145), P(helmet(de), c.h, 'paint', 0, .16, -.01, -.05, 0, 0, .84, .98, .98), P(new T.TorusGeometry(.19, .022, 4, HD ? 16 : 10), SC[s], 'cloth', 0, .212, -.01, 1.52, 0, 0, .93, .98, 1)]),
    arm: merge([limb([0, .01, 0], [0, -LIMB.arm, 0], .076, c.u, 'cloth')]),
    fore: merge([limb([0, 0, 0], [0, -.24, 0], .06, c.u, 'cloth'), P(ball(.055, 7, 6), SK, 'skin', 0, -LIMB.fore, 0, 0, 0, 0, .85, 1.15, 1)]),
    thigh: merge([limb([0, .03, 0], [0, -LIMB.thigh, 0], .098, c.d, 'cloth', 8)]),
    // canvas leggings over brown shoes, or tall black boots
    shin: merge([limb([0, 0, 0], [0, -.32, 0], .074, c.d, 'cloth', 8), P(cyl(.086, .078, de ? .3 : .2, 8), c.g, de ? 'rubber' : 'cloth', 0, de ? -.2 : -.23, 0), P(rbox(.13, .12, .29, .045), c.f, 'cloth', 0, -LIMB.shin - .03, .05)]),
  };
}
const rifleG = merge([P(rbox(.055, .13, .34, .02), '#5d3d22', 'wood', 0, -.05, -.15, .22, 0, 0), P(rbox(.055, .075, .62, .02), '#67452a', 'wood', 0, 0, .25), P(cyl(.017, .017, .55, 6), '#26282a', 'steel', 0, .025, .7, 1.571, 0, 0), P(box(.03, .05, .16), '#26282a', 'steel', 0, .05, .03), P(cyl(.009, .013, .2, 5), '#9aa0a2', 'steel', 0, 0, .99, 1.571, 0, 0)]);
const mgG = merge(at([P(rbox(.13, .15, .72, .03), '#2f302e', 'steel', 0, .64, .15), P(cyl(.058, .058, .78, 12), '#2a2b2a', 'steel', 0, .66, .85, 1.571, 0, 0), ...[0, 1, 2, 3, 4].map(i => P(new T.TorusGeometry(.06, .011, 4, 10), '#3b3c3a', 'steel', 0, .66, .56 + i * .14)), P(cyl(.035, .025, .16, 8), '#1c1d1c', 'steel', 0, .66, 1.3, 1.571, 0, 0), P(rbox(.07, .15, .3, .03), '#5d3d22', 'wood', 0, .6, -.34), P(rbox(.22, .19, .28, .02), '#4c5138', 'paint', .21, .58, .18), P(rbox(.05, .03, .2, .01), '#b08d3c', 'steel', .11, .7, .18)], 0, -.64, 0)), triG = merge([limb([0, .55, .25], [.42, 0, .75], .024, '#3a3b38', 'steel', 5), limb([0, .55, .25], [-.42, 0, .75], .024, '#3a3b38', 'steel', 5), limb([0, .55, .15], [0, 0, -.55], .024, '#3a3b38', 'steel', 5)]);
const trackPath = (t: number) => { const L = [[2.15, .62], [1.75, .13], [-1.7, .13], [-2.2, .6], [-1.95, .96], [1.85, .98]], n = L.length; let s = 0; const d = L.map((a, i) => { const b = L[(i + 1) % n]; return hyp(b[0] - a[0], b[1] - a[1]); }), tot = d.reduce((a, b) => a + b); t = t % 1 * tot; for (let i = 0; i < n; i++) { if (t <= s + d[i]) { const a = L[i], b = L[(i + 1) % n], k = (t - s) / d[i]; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[1] - a[1], b[0] - a[0])]; } s += d[i]; } return [...L[0], 0]; };
// Running gear, drawn by tank.ts: one link (outside is y+) and one wheel (axis x)
const linkG = merge([{ ...P(box(.52, .065, .24), '#3a3630', 'track'), ao: .7 }, { ...P(box(.5, .05, .06), '#5a554b', 'track', 0, .04, 0), ao: .7 }]);
// America drives the M4 Sherman, Germany the Panzer IV. Both share the running gear
function tankKit(team: Team, s: number) {
  const c = LOOK[team], de = team === 'germany', b = SC[s], K = '#262624';
  const hull = [
    ...de ? [
      // flat upright plates and side skirts
      P(prof([[-2.2, .55], [-1.9, .38], [1.9, .38], [2.3, .72], [2.3, 1.02], [-2.3, 1.1]], 1.72, .05), c.t, 'paint'), P(prof([[-2.25, 1.02], [1.76, 1.02], [1.64, 1.46], [-1.98, 1.46]], 2.75, .03), c.t, 'paint'), P(rbox(.5, .14, .06, .02), K, 'steel', -.6, 1.3, 1.76),
      ...[-.5, -.25, 0, .25, .5].map(x => P(rbox(.23, .09, .32, .02), '#3d3a34', 'track', x, 1.08, 2.04)),
    ] : [
      // sloped glacis, rounded transmission cover, bogie brackets
      P(prof([[-2.2, .55], [-1.9, .38], [1.75, .38], [2.32, .82], [1.35, 1.42], [-1.95, 1.42], [-2.3, 1.1]], 1.72, .05), c.t, 'paint'), P(prof([[-2.25, 1.02], [2.1, 1.02], [1.35, 1.44], [-1.98, 1.44]], 2.75, .04), c.t, 'paint'), P(cyl(.34, .34, 1.7, 16), c.t2, 'paint', 0, .74, 1.98, 0, 0, 1.571),
      ...[-.5, -.25, 0, .25, .5].map(x => P(rbox(.23, .09, .32, .02), '#3d3a34', 'track', x, .98, 2.1, -.95, 0, 0)), ...on(star(.27), 0, 1.3, 1.72, -1.07),
    ],
    P(rbox(1.35, .1, 1, .04), c.t2, 'paint', 0, 1.47, -1.45), ...[0, 1, 2, 3, 4, 5].map(i => P(box(1.2, .05, .07), '#2c2a25', 'paint', 0, 1.53, -1.85 + i * .16)), P(rbox(.55, .34, .3, .08), c.t2, 'paint', -.45, 1.34, 1.42, -.5, 0, 0), P(ball(.15, 10, 8), c.t2, 'paint', .5, 1.22, 1.72), P(cyl(.03, .03, .5, 6), K, 'steel', .5, 1.24, 1.98, 1.571, 0, 0), ...[-.95, .95].map(x => P(cyl(.09, .09, .1, 10), '#d8d3bd', 'glass', x, 1.35, de ? 1.72 : 1.6, 1.571, 0, 0)), P(rbox(.8, .34, .5, .04), '#75653e', 'wood', -.75, 1.64, -1.95), P(caps(.13, 1.1, 8), '#6d6a4a', 'canvas', .5, 1.62, -2.05, 0, 0, 1.571), P(rbox(.24, .36, .16, .03), c.t2, 'paint', 1.25, 1.62, -.9), P(rbox(.24, .36, .16, .03), c.t2, 'paint', 1.25, 1.62, -1.12), P(cyl(.07, .07, .8, 8), '#4a3a30', 'rust', -.9, 1.15, -2.35, 1.571, 0, 0), P(cyl(.025, .025, 2.6, 6), '#5a5a55', 'steel', -1.2, 1.5, .1, 1.571, 0, 0), P(box(.09, .03, 1.5), '#6b4a2c', 'wood', 1.15, 1.47, .6)];
  for (const sd of [-1, 1]) {
    hull.push(P(rbox(.62, .06, 4.55, .02), c.t2, 'paint', sd * 1.18, 1.08, -.05)); for (const z of [-1, .1, 1.1]) hull.push(P(cyl(.1, .1, .26, 10), '#3a362f', 'rubber', sd * 1.18, .87, z, 0, 0, 1.571));
    if (!de) for (const z of [-1.12, 0, 1.12]) hull.push(P(rbox(.14, .34, .5, .05), c.t2, 'paint', sd * 1.42, .72, z), P(rbox(.1, .12, .84, .03), c.t2, 'paint', sd * 1.43, .52, z));
    // one skirt plate is gone on the right side
    else { for (let i = 0; i < 5; i++) if (sd < 0 || i !== 3) hull.push(P(rbox(.05, .56, .82, .01), i % 2 ? c.t2 : c.t, 'paint', sd * 1.55, .88, -1.72 + i * .86, 0, 0, sd * .03)); hull.push(...on(cross(.44), sd * 1.59, .9, 0, 0, sd * Math.PI / 2)); }
  }
  const turret = [P(cyl(.95, .98, .14, 22), '#33312b', 'paint', 0, 1.47, 0), P(cyl(.012, .02, 2.3, 5), '#222', 'steel', .78, 3.1, -1, .08, 0, -.06), P(cyl(.27, .27, .07, 14), c.t2, 'paint', .42, 2.2, -.3)];
  if (de) {
    // angular turret, tall cupola and spaced armour around the sides and back
    turret.push(P(prof([[-1.15, 0], [.75, 0], [1, .3], [.7, .68], [-1.05, .68], [-1.35, .3]], 1.85, .07), c.t, 'paint', 0, 1.52, 0), P(rbox(1.35, .48, .75, .1), c.t, 'paint', 0, 1.88, -1.15), P(rbox(.66, .5, .34, .06), c.t2, 'paint', 0, 1.82, 1.02), P(cyl(.3, .34, .36, 16), c.t2, 'paint', -.3, 2.36, -.55), P(cyl(.27, .27, .07, 16), c.t, 'paint', -.3, 2.57, -.55),
      P(rbox(2.3, .56, .05, .01), c.t2, 'paint', 0, 1.86, -1.66), P(box(2.3, .1, .07), b, 'paint', 0, 2.17, -1.66), ...on(cross(.42), 0, 1.86, -1.69, 0, Math.PI));
    for (const sd of [-1, 1]) turret.push(P(rbox(.05, .56, 1.5, .01), c.t2, 'paint', sd * 1.14, 1.86, -.9), P(box(.07, .1, 1.5), b, 'paint', sd * 1.14, 2.17, -.9), ...on(cross(.46), sd * 1.18, 1.86, -.8, 0, sd * Math.PI / 2));
    for (let k = 0; k < 14; k++) turret.push(P(ball(.03, 5, 4), c.t2, 'paint', (k % 2 ? 1 : -1) * .95, 1.66 + (k > 6 ? .42 : 0), -1 + (k % 7) * .26));
  } else {
    // cast, rounded turret with a star on the roof and both sides
    turret.push(P(lathe([[1.08, 0], [1.14, .1], [1.1, .32], [.95, .55], [.7, .68], [.001, .72]], 22), c.t, 'paint', 0, 1.5, -.05, 0, 0, 0, .95, 1, 1.12), P(rbox(1.15, .48, .75, .1), c.t, 'paint', 0, 1.88, -1.15), P(rbox(.95, .52, .34, .16), c.t2, 'paint', 0, 1.82, 1.02), P(cyl(.36, .4, .24, 16), c.t2, 'paint', -.36, 2.24, -.32), P(cyl(.33, .33, .07, 16), c.t, 'paint', -.36, 2.4, -.32), ...[0, 1, 2, 3, 4, 5].map(k => P(box(.14, .08, .04), '#11181a', 'glass', -.36 + Math.sin(k * 1.047) * .385, 2.27, -.32 + Math.cos(k * 1.047) * .385, 0, k * 1.047, 0)),
      P(rbox(.8, .1, .06, .02), b, 'paint', 0, 2.05, -1.54), ...on(star(.3), .12, 2.235, .42, -Math.PI / 2), P(cyl(.03, .03, .8, 6), K, 'steel', .05, 2.5, .15, 1.571, 0, 0), P(rbox(.1, .13, .36, .03), '#2f302e', 'steel', .05, 2.48, -.28), P(cyl(.025, .025, .3, 6), '#333', 'steel', .05, 2.34, -.2));
    for (const sd of [-1, 1]) turret.push(P(rbox(.05, .3, .55, .02), b, 'paint', sd * .6, 1.9, -1.2), ...on(star(.25), sd * 1.075, 1.82, 0, 0, sd * Math.PI / 2, sd * .12));
  }
  turret.push(P(rbox(1.25, .32, .42, .05), '#6d6a4a', 'canvas', 0, 1.86, de ? -1.9 : -1.72));
  // short 75 mm gun, or the long one with a muzzle brake
  const gun = de ? [P(cyl(.07, .09, 2.5, 12), c.t, 'paint', 0, 1.85, 2.55, 1.571, 0, 0), ...[3.82, 4.04].map(z => P(cyl(.13, .13, .12, 12), '#33332f', 'steel', 0, 1.85, z, 1.571, 0, 0)), P(cyl(.085, .085, .14, 12), '#1a1a18', 'rubber', 0, 1.85, 3.93, 1.571, 0, 0)]
    : [P(cyl(.09, .11, 1.8, 12), c.t, 'paint', 0, 1.85, 2.3, 1.571, 0, 0), P(cyl(.125, .125, .2, 12), '#33332f', 'steel', 0, 1.85, 3.24, 1.571, 0, 0), P(cyl(.08, .08, .04, 12), '#1a1a18', 'rubber', 0, 1.85, 3.35, 1.571, 0, 0)];
  return {
    hull: merge(hull, { ao: .8 }), turret: merge(turret), barrel: merge([P(cyl(.12, .16, .5, 12), c.t2, 'paint', 0, 1.84, 1.3, 1.571, 0, 0), ...gun]),
    wheel: merge([P(cyl(.33, .33, .3, 18), '#2a2622', 'rubber', 0, 0, 0, 0, 0, 1.571), ...[-1, 1].flatMap(sd => [P(lathe([[.001, .19], [.09, .19], [.12, .15], [.25, .12], [.27, .16], [.27, 0]], 14), c.t2, 'paint', 0, 0, 0, 0, 0, -sd * 1.571), ...[0, 1, 2, 3, 4].map(k => P(box(.05, .07, .1), '#1c1a17', 'rubber', sd * .14, Math.cos(k * 1.2566) * .18, Math.sin(k * 1.2566) * .18, k * 1.2566))])].map(p => ({ ...p, ao: .75 }))),
  };
}
// Side 0 is the player's team, side 1 the other
const kits = (t: Team) => ([t, t === 'germany' ? 'america' : 'germany'] satisfies Team[]).map((team, s) => ({ ...manKit(team, s), ...tankKit(team, s) }));
let worn = app.team; const KIT = kits(worn), hullG = KIT.map(k => k.hull), turG = KIT.map(k => k.turret), barG = KIT.map(k => k.barrel);
const MEN = 90, men = (part: 'body' | 'head' | 'arm' | 'fore' | 'thigh' | 'shin', n = 1) => KIT.map(k => inst(k[part], VS, MEN * n)), manI = { body: men('body'), head: men('head'), arm: men('arm', 2), fore: men('fore', 2), thigh: men('thigh', 2), shin: men('shin', 2) }, rifleI = inst(rifleG, VS, MEN * 2), mgI = inst(mgG, VS, 12), triI = inst(triG, VS, 12);
const TANKS = 16, linkI = inst(linkG, VT, TANKS * 76), wheelI = KIT.map(k => inst(k.wheel, VS, TANKS * 14)), WRECK = uber({ mud: 1, rim: .02 }); WRECK.color.setRGB(.13, .11, .1);
// Swap the models of both sides. Instanced meshes take the new geometry at once, tanks from their next build
function dress(t: Team) {
  if (t === worn) return; worn = t; const swap = (m: T.InstancedMesh, g: T.BufferGeometry) => { m.geometry.dispose(); m.geometry = g; };
  kits(t).forEach((k, s) => { for (const p of Object.keys(manI) as (keyof typeof manI)[]) swap(manI[p][s], k[p]); swap(wheelI[s], k.wheel); for (const [list, g] of [[hullG, k.hull], [turG, k.turret], [barG, k.barrel]] as const) { list[s].dispose(); list[s] = g; } });
}
const debI = inst(merge([P(rock(1, 2, 1), '#5a4630', 'soil')]), VM, 160), traI = inst(box(.05, .05, 1), new T.MeshBasicMaterial({ color: 0xffffff }), 90, false), nadeI = inst(merge([P(ball(.12, 10, 8), '#39402c', 'paint', 0, 0, 0, 0, 0, 0, 1, 1.35, 1), P(cyl(.04, .05, .12, 8), '#777', 'steel', 0, .19, 0)]), VS, 16); traI.receiveShadow = false; traI.material.color.setRGB(14, 7.5, 2.2);
// fog of war (applied in the final composite)
const fogC = document.createElement('canvas'); fogC.width = 60; fogC.height = 88; const fg = fogC.getContext('2d')!, fogT = new T.CanvasTexture(fogC);
function fogPaint() { if (app.mode === 'menu') return; fg.fillStyle = '#fff'; fg.fillRect(0, 0, 60, 88); const eye = (x: number, z: number, r: number) => { const k = fg.createRadialGradient(x + 30, z + 44, r * .7, x + 30, z + 44, r); k.addColorStop(0, '#000'); k.addColorStop(1, '#0000'); fg.fillStyle = k; fg.beginPath(); fg.arc(x + 30, z + 44, r, 0, TAU); fg.fill(); }; for (const u of app.G.units) if (!u.s) eye(u.x, u.z, U[u.k].see); eye(C.base[0].x, C.base[0].z, 22); fogT.needsUpdate = true; }

// --- teams ---
// The scenery is built once with the beach to the south (z+), where America starts. For Germany it is turned half around, so the enemy comes from the beach.
// Obstacles and cover are point symmetric, so the turned models still stand where the sim has them. The sim never learns about teams
function turn(f: number) {
  if (UU.uTurn.value === f) return; UU.uTurn.value = f;
  // The ground and water shaders take the vertex position as the world position, so their geometry turns, not the object
  groundM.geometry.rotateY(Math.PI); waterM.geometry.rotateY(Math.PI); for (const g of [propG, plantG, grassI]) g.rotation.y = f > 0 ? 0 : Math.PI;
  flags.forEach((cl, i) => { cl.parent!.position.y = hAt(C.points[i].x, C.points[i].z); });
}
// Call with no tanks on the field: their meshes keep the geometry they were built with
function setTeam(t: Team) { app.team = t; turn(t === 'germany' ? -1 : 1); dress(t); }
setTeam(app.team);

export { setTeam, propG, plantG, flagG, troopG, tankG, grassI, waterM, groundM, fogT, hAt, foot, WRECK, LIMB, MEN, manI, rifleI, triI, TANKS, linkI, wheelI, trackPath, barG, hullG, VT, turG, mgI, debI, traI, nadeI, flags, fogPaint };
