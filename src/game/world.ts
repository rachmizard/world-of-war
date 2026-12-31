import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AUTO, C, SC, TAU, U, cam3, clamp, field, hyp, lerp, reseed, rr } from './core.ts';
import { app, store } from './state.ts';
import type { Team } from './state.ts';
import { Sim } from '../sim.ts';
import type { Obstacle, Road } from '../maps.ts';
import {
  QS,
  UU,
  WY,
  groundMat,
  groundReach,
  sandEdge,
  smooth,
  uber,
  waterMat,
} from './materials.ts';
import { inland, inlandModels } from './scenery/inland.ts';
import {
  bluff,
  bluffRise,
  cropAt,
  isInVillage,
  isOnBluff,
  landAt,
  roadWidthOnBluff,
  trenches,
  withTrenches,
} from './scenery/inlandGround.ts';
import { supplyModels } from './supplyModels.ts';
import { nestModels } from './nestModels.ts';
import { dropModels } from './dropModels.ts';
import { DECK_HEIGHT, landingSite, shingleBankHeight, shore, shoreModel } from './scenery/shore.ts';

// ===== WORLD: contoured terrain and models =====
const { width, depth, halfWidth, halfDepth } = field;
const [southHq, northHq] = field.headquarters;
const { strongpoints } = field;
const METRES_PER_SCENERY_SET = 88;
const scenerySets = depth / METRES_PER_SCENERY_SET;
const thinnedScenerySets = Math.sqrt(scenerySets);
// small screens use lighter models
const HD = (store.get('gfx') || 'auto') === 'auto' ? AUTO === 'high' : store.get('gfx') === 'high';
// src/scene/Scene.tsx puts these groups in the scene
const propG = new T.Group();
const plantG = new T.Group();
const flagG = new T.Group();
const troopG = new T.Group();
const tankG = new T.Group();
// noise for the ground shape
const nh = (x: number, y: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const n2 = (x: number, y: number) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  let f = x - i;
  let g = y - j;
  f = f * f * (3 - 2 * f);
  g = g * g * (3 - 2 * g);
  return lerp(lerp(nh(i, j), nh(i + 1, j), f), lerp(nh(i, j + 1), nh(i + 1, j + 1), f), g);
};
const nf = (x: number, y: number) =>
  n2(x, y) * 0.55 + n2(x * 2.1 + 5, y * 2.1) * 0.3 + n2(x * 4.3, y * 4.3 + 9) * 0.15;
const CR: [x: number, z: number, r: number, d: number][] = [];
{
  const ok = (x: number, z: number, r: number) =>
    strongpoints.every((p) => hyp(p.x - x, p.z - z) > r + 2) &&
    field.cover.every((c) => hyp(c[0] - x, c[1] - z) > r + 2.4) &&
    field.obstacles.every((o) => hyp(o.x - x, o.z - z) > r + 3) &&
    field.headquarters.every((b) => hyp(b.x - x, b.z - z) > 9) &&
    z < halfDepth - 15;
  for (let i = 0, t = 0; i < 40 * scenerySets && t < 900 * scenerySets; t++) {
    const holdsWater = i < 11 * scenerySets;
    const r = holdsWater ? 1.9 + rr() * 1.1 : 0.7 + rr() * 1.3;
    const x = (rr() - 0.5) * (width - 6);
    const z = (rr() - 0.5) * (depth - 20);
    if (ok(x, z, r) && CR.every((c) => hyp(c[0] - x, c[1] - z) > (c[2] + r) * 1.15)) {
      CR.push([x, z, r, holdsWater ? 0.78 + rr() * 0.3 : r * 0.3]);
      i++;
    }
  }
}
const LEVELLED_FOR_HOUSES = 0.45;
function hill(x: number, z: number) {
  const e = Math.max(Math.abs(x) - (halfWidth + 1), 0);
  const f = Math.max(-z - (halfDepth + 2), 0);
  const v =
    (e * 0.2 + e * e * 0.006 + f * 0.16 + f * f * 0.005) *
    (0.55 + 0.9 * nf(x * 0.06, z * 0.06)) *
    (1 - smooth(sandEdge - 11, sandEdge + 13, z)) *
    (isInVillage(z) ? LEVELLED_FOR_HOUSES : 1);
  return 11 * (1 - Math.exp(-v / 11));
}
const waterline = halfDepth - 11;
const DRY_ABOVE_WATER = 0.15;
function height(x: number, z: number) {
  let h =
    (nf(x * 0.13 + 3, z * 0.13) - 0.5) *
    0.75 *
    (1 - smooth(sandEdge - 3, sandEdge + 7, z) * 0.8) *
    (0.35 + 0.65 * smooth(4, 10, Math.min(...strongpoints.map((p) => hyp(p.x - x, p.z - z)))));
  if (z > waterline) h -= ((z - waterline) / 8.5) ** 1.5 * 0.46;
  h = Math.max(h, -5);
  for (const [a, b, r, d] of CR) {
    const q = hyp(x - a, z - b) / r;
    if (q < 1.7)
      h +=
        q < 1
          ? -d * (1 - q * q) * (1 - 0.25 * q) + 0.14 * q * q * Math.min(1, r * 0.7)
          : 0.14 * Math.min(1, r * 0.7) * (1 - (q - 1) / 0.7);
  }
  h += hill(x, z) + shingleBankHeight(z) + bluffRise(z);
  return withTrenches(x, z, h, WY + DRY_ABOVE_WATER);
}
const HX = groundReach.x * 4 + 1;
const HZ = groundReach.z * 4 + 1;
const HG = new Float32Array(HX * HZ);
for (let j = 0; j < HZ; j++)
  for (let i = 0; i < HX; i++)
    HG[i + j * HX] = height(i * 0.5 - groundReach.x, j * 0.5 - groundReach.z);
function hAt(x: number, z: number) {
  const sceneryX = x * UU.uTurn.value;
  const sceneryZ = z * UU.uTurn.value;
  const u = clamp((sceneryX + groundReach.x) * 2, 0, HX - 1.01);
  const v = clamp((sceneryZ + groundReach.z) * 2, 0, HZ - 1.01);
  const i = u | 0;
  const j = v | 0;
  const f = u - i;
  const g = v - j;
  const k = i + j * HX;
  return lerp(lerp(HG[k], HG[k + 1], f), lerp(HG[k + HX], HG[k + HX + 1], f), g);
}
const riseAt = (z: number) => bluffRise(z * UU.uTurn.value);
const foot = (x: number, z: number) => Math.max(hAt(x, z), WY - 0.3); // foot height: shallow water only reaches the calf

// ground mix map: R road, G crater, B baked contact shadow
let roadAt: (x: number, z: number) => number;
{
  const PIXELS_PER_METRE = 8;
  const W = groundReach.x * 2 * PIXELS_PER_METRE;
  const H = groundReach.z * 2 * PIXELS_PER_METRE;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  const X = (x: number) => ((x + groundReach.x) / (groundReach.x * 2)) * W;
  const Z = (z: number) => ((z + groundReach.z) / (groundReach.z * 2)) * H;
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const road = (w: number, c: string, { from, bends }: Road) => {
    g.strokeStyle = c;
    g.lineWidth = w * PIXELS_PER_METRE;
    g.beginPath();
    g.moveTo(X(from[0]), Z(from[1]));
    for (const [controlX, controlZ, x, z] of bends)
      g.quadraticCurveTo(X(controlX), Z(controlZ), X(x), Z(z));
    g.stroke();
  };
  const NARROWING_STEP = 2;
  const inBand = (south: number, north: number, paint: () => void) => {
    g.save();
    g.beginPath();
    g.rect(0, Z(north), W, Z(south) - Z(north));
    g.clip();
    paint();
    g.restore();
  };
  for (const [w, c] of [
    [5.6, '#380000'],
    [4.4, '#480000'],
    [3.2, '#500000'],
    [2, '#300000'],
  ] as [number, string][])
    for (const path of field.roads) {
      inBand(halfDepth, bluff.south, () => road(w * path.relativeWidth, c, path));
      inBand(bluff.north, -halfDepth, () => road(w * path.relativeWidth, c, path));
      for (let z = bluff.south; z > bluff.north; z -= NARROWING_STEP)
        inBand(z, z - NARROWING_STEP, () =>
          road(w * path.relativeWidth * roadWidthOnBluff(z - NARROWING_STEP / 2), c, path),
        );
    }
  for (const [w, c] of [
    [4, '#580000'],
    [1.7, '#00b800'],
  ] as [number, string][])
    for (const line of trenches) {
      g.strokeStyle = c;
      g.lineWidth = w * PIXELS_PER_METRE;
      g.beginPath();
      line.forEach(([x, z]) => g.lineTo(X(x), Z(z)));
      g.stroke();
    }
  const blob = (x: number, z: number, rx: number, rz: number, a: number, c: string) => {
    g.save();
    g.translate(X(x), Z(z));
    g.rotate(a);
    g.scale(rx * PIXELS_PER_METRE, rz * PIXELS_PER_METRE);
    const q = g.createRadialGradient(0, 0, 0.1, 0, 0, 1);
    q.addColorStop(0, c);
    q.addColorStop(0.55, c);
    q.addColorStop(1, '#000');
    g.fillStyle = q;
    g.beginPath();
    g.arc(0, 0, 1, 0, TAU);
    g.fill();
    g.restore();
  };
  for (const p of strongpoints) blob(p.x, p.z, 7.5, 7, 0, '#c00000');
  for (const b of field.headquarters) blob(b.x, b.z, 11, 8, 0, '#900000');
  for (const [x, z, r] of CR) blob(x, z, r * 1.45, r * 1.45, 0, '#00d800');
  for (const o of field.obstacles) {
    blob(o.x, o.z, o.w * 1.75, o.d * 1.75, 0, '#0000b0');
    blob(o.x, o.z, o.w * 1.7, o.d * 1.7, 0, '#600000');
  }
  for (const [x, z, a] of field.cover) blob(x, z, 3.5, 1.35, a, '#0000b8');
  const d = g.getImageData(0, 0, W, H).data;
  roadAt = (x, z) => {
    const i = (clamp(X(x) | 0, 0, W - 1) + clamp(Z(z) | 0, 0, H - 1) * W) * 4;
    return Math.max(d[i], d[i + 1]) / 255;
  };
  const t = new T.CanvasTexture(cv);
  t.wrapS = T.ClampToEdgeWrapping;
  t.wrapT = T.ClampToEdgeWrapping;
  t.flipY = true;
  UU.uMask.value = t;
}
// ground mesh is dense on the battlefield and sparse outside. Water uses the same mesh so the edges fit
const groundM = new T.Group();
const groundSurface = new T.BufferGeometry();
const GROUND_STRIP_METRES = 20;
let waterM: T.Mesh;
const view = new T.Frustum();
const viewProjection = new T.Matrix4();
const surroundings = new T.Sphere();
const aimView = () =>
  view.setFromProjectionMatrix(
    viewProjection.multiplyMatrices(cam3.projectionMatrix, cam3.matrixWorldInverse),
  );
function isInView(x: number, y: number, z: number, reachMetres: number) {
  surroundings.center.set(x, y, z);
  surroundings.radius = reachMetres;
  if (view.intersectsSphere(surroundings)) return true;
  const heightInMirror = 2 * WY - y;
  surroundings.center.y = heightInMirror;
  return view.intersectsSphere(surroundings);
}
function cullGround() {
  aimView();
  for (const strip of groundM.children as T.Mesh[])
    strip.visible = view.intersectsBox(strip.geometry.boundingBox!);
}
const WATER_PATCH_METRES = 4;
const waterPatches: T.Box3[] = [];
const patchInWorld = new T.Box3();
function eachWaterPatchInView(visit: (patch: T.Box3) => void) {
  for (const patch of waterPatches) {
    patchInWorld.copy(patch);
    if (UU.uTurn.value < 0) {
      patchInWorld.min.set(-patch.max.x, patch.min.y, -patch.max.z);
      patchInWorld.max.set(-patch.min.x, patch.max.y, -patch.min.z);
    }
    if (view.intersectsBox(patchInWorld)) visit(patchInWorld);
  }
}
{
  const axis = (a: number, b: number, st: number, far: number, n: number) => {
    const o: number[] = [];
    for (let i = n; i > 0; i--) o.push(a - far * (i / n) ** 2.2);
    for (let v = a; v <= b + 1e-6; v += st) o.push(v);
    for (let i = 1; i <= n; i++) o.push(b + far * (i / n) ** 2.2);
    return o;
  };
  const gs = HD ? 0.5 : 0.75;
  const xs = axis(-halfWidth - 3, halfWidth + 3, gs, 130, HD ? 26 : 16);
  const zs = axis(-halfDepth - 6, halfDepth + 14, gs, 120, HD ? 24 : 15);
  const nx = xs.length;
  const nz = zs.length;
  const pos = new Float32Array(nx * nz * 3);
  const land = new Float32Array(nx * nz * 4);
  const wp: number[] = [];
  const wd: number[] = [];
  const wi: number[] = [];
  const wm = new Map<number, number>();
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = (i + j * nx) * 3;
      pos[k] = xs[i];
      pos[k + 1] = height(xs[i], zs[j]);
      pos[k + 2] = zs[j];
      land.set(landAt(xs[i], zs[j]), (i + j * nx) * 4);
    }
  const wv = (v: number) => {
    if (!wm.has(v)) {
      wm.set(v, wd.length);
      wp.push(pos[v * 3], WY, pos[v * 3 + 2]);
      wd.push(WY - pos[v * 3 + 1]);
    }
    return wm.get(v)!;
  };
  const strips: number[][] = [];
  const idx: number[] = [];
  let stripStart = -Infinity;
  for (let j = 0; j < nz - 1; j++) {
    if (zs[j] - stripStart >= GROUND_STRIP_METRES) {
      stripStart = zs[j];
      strips.push([]);
    }
    for (let i = 0; i < nx - 1; i++) {
      const a = i + j * nx;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      for (const t of [
        [a, c, b],
        [b, c, d],
      ]) {
        idx.push(...t);
        strips.at(-1)!.push(...t);
        if (t.some((v) => pos[v * 3 + 1] < WY)) wi.push(...t.map(wv));
      }
    }
  }
  groundSurface.setAttribute('position', new T.BufferAttribute(pos, 3));
  groundSurface.setIndex(idx);
  groundSurface.computeVertexNormals();
  groundSurface.setAttribute('land', new T.BufferAttribute(land, 4));
  const material = groundMat();
  const vertexAt = new T.Vector3();
  for (const strip of strips) {
    const g = new T.BufferGeometry();
    for (const [name, attribute] of Object.entries(groundSurface.attributes))
      g.setAttribute(name, attribute);
    g.setIndex(strip);
    g.boundingBox = new T.Box3();
    for (const vertex of strip) g.boundingBox.expandByPoint(vertexAt.fromArray(pos, vertex * 3));
    const mesh = new T.Mesh(g, material);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    groundM.add(mesh);
  }
  const patchByCell = new Map<string, T.Box3>();
  const corner = new T.Vector3();
  for (let i = 0; i < wi.length; i += 3) {
    const first = wi[i] * 3;
    const cell = `${Math.floor(wp[first] / WATER_PATCH_METRES)},${Math.floor(wp[first + 2] / WATER_PATCH_METRES)}`;
    const patch = patchByCell.get(cell) ?? new T.Box3();
    patchByCell.set(cell, patch);
    for (const vertex of wi.slice(i, i + 3)) patch.expandByPoint(corner.fromArray(wp, vertex * 3));
  }
  waterPatches.push(...patchByCell.values());
  const w = new T.BufferGeometry();
  w.setAttribute('position', new T.Float32BufferAttribute(wp, 3));
  w.setAttribute('dep', new T.Float32BufferAttribute(wd, 1));
  w.setIndex(wi);
  waterM = new T.Mesh(w, waterMat);
  waterM.frustumCulled = false;
  waterM.renderOrder = 1;
}

// --- model tools: each part has its own material [layer, roughness, metalness, SSS] ---
type P3 = [number, number, number];
type P2 = [number, number];
interface Part {
  geo: T.BufferGeometry;
  col: string;
  mat: Mat;
  m: T.Matrix4;
  ao?: number;
  em?: number;
}
const MT = {
  cloth: [5, 0.92, 0, 0.05],
  skin: [5, 0.5, 0, 0.5],
  paint: [4, 0.58, 0.25, 0],
  steel: [4, 0.34, 0.95, 0],
  rust: [4, 0.8, 0.4, 0],
  track: [4, 0.55, 0.75, 0],
  rubber: [1, 0.92, 0, 0],
  wood: [6, 0.74, 0, 0],
  stone: [3, 0.9, 0, 0],
  concrete: [3, 0.82, 0, 0],
  sack: [5, 0.96, 0, 0.12],
  leaf: [7, 0.5, 0, 0.85],
  grass: [7, 0.7, 0, 0.8],
  trunk: [6, 0.9, 0, 0],
  canvas: [5, 0.9, 0, 0.4],
  tile: [9, 0.72, 0, 0],
  brick: [9, 0.85, 0, 0],
  soil: [1, 0.95, 0, 0],
  glass: [8, 0.06, 0.3, 0],
};
type Mat = keyof typeof MT;
const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d);
const cyl = (a: number, b: number, h: number, n = 12, open?: number) =>
  new T.CylinderGeometry(a, b, h, n, 1, !!open);
const ball = (r: number, w = 12, h = 8) => new T.SphereGeometry(r, w, h);
const lathe = (pts: number[][], n = 12) =>
  new T.LatheGeometry(
    pts.map((p) => new T.Vector2(...(p as P2))),
    n,
  );
const caps = (r: number, l: number, n = 8) => {
  const p: P2[] = [];
  const k = 2;
  for (let i = 0; i <= k; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 2 / k;
    p.push([Math.max(0.0001, Math.cos(a) * r), Math.sin(a) * r - l / 2]);
  }
  for (let i = 0; i <= k; i++) {
    const a = (i * Math.PI) / 2 / k;
    p.push([Math.max(0.0001, Math.cos(a) * r), Math.sin(a) * r + l / 2]);
  }
  return lathe(p, HD ? n : Math.min(n, 6));
};
// rounded box with smooth normals
function rbox(w: number, h: number, d: number, r = 0.06) {
  if (Math.max(w, h, d) < (HD ? 0.2 : 0.42)) return new T.BoxGeometry(w, h, d);
  const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const s = [w / 2, h / 2, d / 2];
  const bevel = Math.min(r, ...s);
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)].map((t, k) =>
      Math.abs(t) > 0.4 ? Math.sign(t) * s[k] : Math.sign(t) * (s[k] - bevel),
    );
    const c = v.map((t, k) => clamp(t, -(s[k] - bevel), s[k] - bevel));
    const e = v.map((t, k) => t - c[k]);
    const l = Math.hypot(...e) || 1;
    p.setXYZ(i, ...(c.map((t, k) => t + (e[k] / l) * bevel) as P3));
    n.setXYZ(i, ...(e.map((t) => t / l) as P3));
  }
  return g;
}
// rock: a sphere dented by noise
function rock(r: number, s = 1, d = 2) {
  const detail = HD ? d : Math.max(d - 1, r < 0.3 ? 0 : 1);
  const g = new T.IcosahedronGeometry(r, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r;
    const y = p.getY(i) / r;
    const z = p.getZ(i) / r;
    const k =
      0.74 +
      0.5 *
        (n2(x * 1.7 + s * 7, y * 1.7 + z * 1.3 + s) * 0.65 + n2(x * 4 + z * 3 + s, y * 4) * 0.35);
    p.setXYZ(i, x * r * k, y * r * k, z * r * k);
  }
  g.computeVertexNormals();
  return smoothN(g);
}
function smoothN(g: T.BufferGeometry) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const m = new Map<string, P3>();
  const K = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 200)).join();
  for (let i = 0; i < p.count; i++) {
    const k = K(i);
    const a: P3 = m.get(k) || [0, 0, 0];
    a[0] += n.getX(i);
    a[1] += n.getY(i);
    a[2] += n.getZ(i);
    m.set(k, a);
  }
  for (let i = 0; i < p.count; i++) {
    const a = m.get(K(i))!;
    const l = Math.hypot(...a) || 1;
    n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
  return g;
}
const prof = (pts: number[][], w: number, bev = 0.05) => {
  const s = new T.Shape();
  pts.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
  const g = new T.ExtrudeGeometry(s, {
    depth: w - bev * 2,
    bevelEnabled: true,
    bevelSize: bev,
    bevelThickness: bev,
    bevelSegments: 1,
    steps: 1,
  });
  g.translate(0, 0, -w / 2 + bev);
  g.rotateY(-Math.PI / 2);
  return g;
}; // side profile (z forward, y up)
const mtx = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new T.Matrix4().compose(
    new T.Vector3(x, y, z),
    new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
    new T.Vector3(sx, sy, sz),
  );
const P = (geo: T.BufferGeometry, col: string, mat: Mat, ...a: number[]): Part => ({
  geo,
  col,
  mat,
  m: mtx(...a),
});
const at = (ps: Part[], x: number, y: number, z: number, ry = 0, s = 1) => {
  const m = mtx(x, y, z, 0, ry, 0, s, s, s);
  return ps.map((p) => ({ ...p, m: m.clone().multiply(p.m) }));
};
const limb = (a: P3, b: P3, r: number, col: string, mat: Mat, n = 6): Part => {
  const A = new T.Vector3(...a);
  const B = new T.Vector3(...b);
  const l = A.distanceTo(B);
  return {
    geo: n < 6 || r < 0.05 ? cyl(r, r, l, 5, 1) : caps(r, l, n),
    col,
    mat,
    m: new T.Matrix4().compose(
      A.clone().add(B).multiplyScalar(0.5),
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()),
      new T.Vector3(1, 1, 1),
    ),
  };
};
function joinParts(
  ps: Part[],
  {
    ao: darkBelowMetres,
    gy: groundHeight,
  }: { ao?: number; gy?: (x: number, z: number) => number } = {},
) {
  let n = 0;
  const gs = ps.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    g.applyMatrix4(p.m);
    n += g.attributes.position.count;
    return g;
  });
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const am = new Float32Array(n * 4);
  const an = new Float32Array(n * 2);
  const c = new T.Color();
  let k = 0;
  gs.forEach((g, i) => {
    const p = ps[i];
    const a = g.attributes.position.array;
    const b = g.attributes.normal.array;
    const w = g.attributes.wind?.array;
    const cc = g.attributes.shade?.array;
    const mt = MT[p.mat];
    const v = 1 + (rr() - 0.5) * 0.16;
    c.set(p.col).convertSRGBToLinear();
    const L = a.length / 3;
    pos.set(a, k * 3);
    nor.set(b, k * 3);
    for (let j = 0; j < L; j++) {
      const s = v * (cc ? cc[j] : 1);
      const q = (k + j) * 3;
      col[q] = c.r * s;
      col[q + 1] = c.g * s;
      col[q + 2] = c.b * s;
      am.set(mt, (k + j) * 4);
      const y = a[j * 3 + 1] - (groundHeight ? groundHeight(a[j * 3], a[j * 3 + 2]) : 0);
      an[(k + j) * 2] = darkBelowMetres ? 0.4 + 0.6 * smooth(0, darkBelowMetres, y) : (p.ao ?? 1);
      an[(k + j) * 2 + 1] = w ? w[j] : p.em || 0;
    }
    k += L;
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  g.setAttribute('aM', new T.BufferAttribute(am, 4));
  g.setAttribute('aN', new T.BufferAttribute(an, 2));
  return g;
}
const HASH_MULTIPLIER = 0x9e3779b1;
const HASH_SHIFT = 15;
const hashWord = (hash: number, word: number) => {
  const mixed = Math.imul(hash ^ word, HASH_MULTIPLIER);
  return mixed ^ (mixed >>> HASH_SHIFT);
};
function shareEqualVertices(geometry: T.BufferGeometry) {
  const attributes = Object.entries(geometry.attributes).map(([name, attribute]) => {
    const values = attribute.array as Float32Array;
    return { name, values, bits: new Uint32Array(values.buffer), size: attribute.itemSize };
  });
  const cornerCount = geometry.attributes.position.count;
  const slotCount = 2 ** Math.ceil(Math.log2(cornerCount * 2));
  const vertexInSlot = new Int32Array(slotCount).fill(-1);
  const cornerOfVertex = new Uint32Array(cornerCount);
  const vertexOfCorner = new Uint32Array(cornerCount);
  let vertexCount = 0;
  const hashOf = (corner: number) => {
    let hash = 0;
    for (const { bits, size } of attributes)
      for (let i = corner * size; i < (corner + 1) * size; i++) hash = hashWord(hash, bits[i]);
    return hash >>> 0;
  };
  const areEqual = (a: number, b: number) => {
    for (const { bits, size } of attributes)
      for (let i = 0; i < size; i++) if (bits[a * size + i] !== bits[b * size + i]) return false;
    return true;
  };
  for (let corner = 0; corner < cornerCount; corner++) {
    let slot = hashOf(corner) % slotCount;
    while (vertexInSlot[slot] >= 0 && !areEqual(cornerOfVertex[vertexInSlot[slot]], corner))
      slot = (slot + 1) % slotCount;
    if (vertexInSlot[slot] < 0) {
      vertexInSlot[slot] = vertexCount;
      cornerOfVertex[vertexCount++] = corner;
    }
    vertexOfCorner[corner] = vertexInSlot[slot];
  }
  const shared = new T.BufferGeometry();
  for (const { name, values, size } of attributes) {
    const kept = new Float32Array(vertexCount * size);
    for (let vertex = 0; vertex < vertexCount; vertex++) {
      const from = cornerOfVertex[vertex] * size;
      kept.set(values.subarray(from, from + size), vertex * size);
    }
    shared.setAttribute(name, new T.BufferAttribute(kept, size));
  }
  const fitsShortIndex = vertexCount <= 0xffff;
  shared.setIndex(
    new T.BufferAttribute(fitsShortIndex ? new Uint16Array(vertexOfCorner) : vertexOfCorner, 1),
  );
  return shared;
}
const merge = (...parts: Parameters<typeof joinParts>) => shareEqualVertices(joinParts(...parts));
const VM = uber({ mud: 1, rim: 0.05 });
const VS = uber({ rim: 0.24, two: 1, rust: 0.1 });
const VT = uber({ mud: 1, rim: 0.26, env: 1.1, rust: 0.16 });
const VL = uber({ wind: 1, two: 1, rim: 0.05, env: 0.6 });
const inst = <M extends T.Material>(g: T.BufferGeometry, m: M, n: number, sh = true) => {
  const k = new T.InstancedMesh(g, m, n);
  k.count = 0;
  k.castShadow = sh;
  k.receiveShadow = true;
  k.frustumCulled = false;
  troopG.add(k);
  return k;
};

// --- markings: a flat sign faces z+ before it is turned onto a surface ---
const on = (ps: Part[], x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
  const m = mtx(x, y, z, 0, 0, rz).multiply(mtx(0, 0, 0, rx, ry, 0));
  return ps.map((p) => ({ ...p, m: m.clone().multiply(p.m) }));
};
const WHITE = '#e6e3d6';
const star = (r: number) => {
  const sh = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.4 : r;
    const x = Math.sin(a) * q;
    const y = Math.cos(a) * q;
    if (i) sh.lineTo(x, y);
    else sh.moveTo(x, y);
  }
  return [P(new T.ShapeGeometry(sh), WHITE, 'paint')];
}; // Allied white star
const cross = (s: number) => [
  P(box(s, s * 0.38, 0.01), WHITE, 'paint'),
  P(box(s * 0.38, s, 0.01), WHITE, 'paint'),
  P(box(s, s * 0.2, 0.01), '#141414', 'paint', 0, 0, 0.008),
  P(box(s * 0.2, s, 0.01), '#141414', 'paint', 0, 0, 0.008),
]; // German Balkenkreuz

// --- buildings and cover ---
// The keys are the sim's obstacle and cover kinds (CFG in sim.ts). What players see: house is a stone farmhouse, oiltank a concrete bunker, derrick a ruined church tower, wreck a burnt-out truck
const sackGeometry = (() => {
  const g = ball(0.5, HD ? 9 : 7, HD ? 6 : 4);
  const p = g.attributes.position;
  const squared = (v: number) => (Math.sign(v) * (Math.abs(v) * 2) ** 0.72) / 2;
  for (let i = 0; i < p.count; i++)
    p.setXYZ(i, squared(p.getX(i)), squared(p.getY(i)), squared(p.getZ(i)));
  g.computeVertexNormals();
  return smoothN(g);
})();
const sack = () => sackGeometry;
const M: Record<string, (halfWidth: number, halfDepth: number) => Part[]> = {
  house: () => {
    const st = ['#b4a98f', '#a2977f', '#c0b59a'];
    const wood = '#5a3f27';
    const o = [P(rbox(5.4, 0.35, 4.6, 0.05), '#6f685a', 'stone', 0, 0.12, 0)];
    const wall = (x: number, z: number, l: number, ry: number, hs: number[]) =>
      hs.forEach((h, i) =>
        o.push(
          P(
            rbox(l / hs.length + 0.01, h, 0.34, 0.03),
            st[i % 3],
            'stone',
            x + Math.cos(ry) * (-l / 2 + ((i + 0.5) * l) / hs.length),
            0.2 + h / 2,
            z - Math.sin(ry) * (-l / 2 + ((i + 0.5) * l) / hs.length),
            0,
            ry,
            0,
          ),
        ),
      );
    wall(0, -2, 5, 0, [2.8, 2.8, 2.8, 2.8, 2.8, 2.5, 1.7, 1.2]);
    wall(-2.35, 0, 4, 1.571, [2.8, 2.8, 2.8, 2.8, 2.8, 2.8]);
    wall(2.35, 0, 4, 1.571, [0.9, 0.6, 1.1, 1.6, 1.3, 1]);
    wall(-1.7, 2, 1.5, 0, [2.8, 2.8, 2.4]);
    wall(1.6, 2, 1.6, 0, [0.5, 1.1, 1.5]);
    // corner stones, the gable that still stands, its chimney
    for (const z of [-2, 2])
      for (let i = 0; i < 6; i++)
        o.push(
          P(
            rbox(i % 2 ? 0.62 : 0.42, 0.4, 0.42, 0.03),
            '#8b826d',
            'stone',
            -2.36 + (i % 2 ? 0.1 : 0),
            0.42 + i * 0.46,
            z,
          ),
        );
    o.push(
      P(
        prof(
          [
            [-2.15, 0],
            [2.15, 0],
            [0, 1.2],
          ],
          0.34,
          0.02,
        ),
        st[0],
        'stone',
        -2.35,
        2.98,
        0,
      ),
      P(rbox(0.5, 1.35, 0.7, 0.04), '#8f5a44', 'brick', -2.3, 4.2, 0),
      P(rbox(0.62, 0.12, 0.82, 0.02), '#6f685a', 'stone', -2.3, 4.9, 0),
    );
    // slate roof over the left part, bare rafters on the burnt end
    for (const sd of [-1, 1])
      for (let i = 0; i < 7; i++)
        if (sd < 0 ? i < 6 : i < 4)
          o.push(
            P(
              rbox(0.52, 0.1, 2.62, 0.03),
              ['#59616a', '#4c545d', '#656c72'][i % 3],
              'tile',
              -2.3 + i * 0.5,
              3.55,
              sd * 1.12,
              sd * 0.5,
              0,
              0,
            ),
          );
    for (let i = 0; i < 6; i++)
      o.push(
        P(
          box(0.13, 0.13, 5),
          wood,
          'wood',
          -2.4 + i * 0.95,
          2.95 - (i > 3 ? (i - 3) * 0.32 : 0),
          0,
          i > 3 ? 0.12 : 0,
          0,
          i > 3 ? 0.15 : 0,
        ),
      );
    o.push(P(box(4.4, 0.16, 0.16), '#4d3521', 'wood', -0.35, 4.12, 0, 0, 0, -0.03));
    // windows with shutters on three walls, the door hanging open
    const casement = (x: number, z: number, ry: number) =>
      o.push(
        ...at(
          [
            P(box(0.66, 0.86, 0.05), '#14120f', 'rubber'),
            P(rbox(0.86, 0.12, 0.12, 0.02), '#8b826d', 'stone', 0, 0.5, 0.02),
            P(rbox(0.86, 0.1, 0.16, 0.02), '#8b826d', 'stone', 0, -0.48, 0.04),
            P(box(0.04, 0.86, 0.02), wood, 'wood', 0, 0, 0.03),
            ...[-1, 1].map((k) =>
              P(rbox(0.3, 0.86, 0.05, 0.01), '#5d7378', 'wood', k * 0.5, 0, 0.04, 0, -k * 0.25, 0),
            ),
          ],
          x,
          1.75,
          z,
          ry,
        ),
      );
    casement(-1.6, 2.19, 0);
    casement(-1.3, -2.19, Math.PI);
    casement(0.35, -2.19, Math.PI);
    casement(-2.54, -0.9, -Math.PI / 2);
    casement(-2.54, 0.9, -Math.PI / 2);
    o.push(P(rbox(0.95, 1.9, 0.09, 0.02), '#4b3a28', 'wood', -0.55, 1.15, 2.25, -0.2, 0.5, 0));
    for (let i = 0; i < 7; i++)
      o.push(
        P(
          rbox(0.5, 0.08, 0.32, 0.02),
          ['#59616a', '#4c545d', '#8f5a44'][i % 3],
          'tile',
          1.2 + rr() * 1.6,
          0.34 + rr() * 0.1,
          -1.4 + rr() * 3,
          rr() * 0.4,
          rr() * 3,
          rr() * 0.4,
        ),
      );
    o.push(
      P(rock(0.7, 3, 1), '#a0967e', 'stone', 1.4, 0.45, 0.5),
      P(rock(0.5, 5, 1), st[1], 'stone', 0.5, 0.35, 1.2),
      P(rock(0.42, 8, 1), st[0], 'stone', 2.6, 0.25, 2.5),
      P(rbox(0.8, 0.8, 0.8, 0.04), '#7b6038', 'wood', -1.5, 0.7, -1.2, 0, 0.3, 0),
    );
    return o;
  },
  // the gun slit faces local z-, the steel door z+
  oiltank: () => {
    const c = '#8e8d84';
    const d = '#7b7a72';
    const k = '#121210';
    const o = [
      P(
        prof(
          [
            [-2.15, 0],
            [1.9, 0],
            [1.9, 2.1],
            [-1.5, 2.1],
          ],
          4.3,
          0.1,
        ),
        c,
        'concrete',
      ),
      P(rbox(4.6, 0.55, 4.1, 0.16), d, 'concrete', 0, 2.3, 0.05),
      P(rbox(3.3, 0.26, 0.75, 0.06), d, 'concrete', 0, 1.9, -1.9),
      P(rbox(3.3, 0.3, 0.7, 0.06), d, 'concrete', 0, 1.02, -2),
      P(box(2.7, 0.6, 0.1), k, 'rubber', 0, 1.45, -1.93),
      P(cyl(0.09, 0.12, 1.3, 10), '#2a2a28', 'steel', 0.35, 1.45, -2.4, 1.571, 0, 0),
      P(cyl(0.15, 0.15, 0.18, 10), '#2a2a28', 'steel', 0.35, 1.45, -2.95, 1.571, 0, 0),
    ];
    for (const sd of [-1, 1]) {
      o.push(P(rbox(0.5, 1.7, 0.9, 0.08), d, 'concrete', sd * 1.75, 0.85, -1.8, -0.28, 0, 0));
      for (let i = 0; i < 4; i++)
        o.push(
          P(
            rock(0.55 - i * 0.05, i + 3, 1),
            ['#6b5a3c', '#5f6438'][i % 2],
            'soil',
            sd * 2.2,
            0.2,
            -1.1 + i * 0.9,
          ),
        );
    }
    o.push(
      P(rbox(1.1, 1.65, 0.1, 0.03), '#4b4f45', 'concrete', -0.8, 0.85, 1.95),
      P(box(0.82, 1.45, 0.06), k, 'steel', -0.8, 0.75, 2.02),
      P(box(0.55, 0.1, 0.03), '#5a5b52', 'steel', -0.8, 1.1, 2.07),
      P(cyl(0.16, 0.16, 0.5, 10), '#4a4a44', 'steel', 1.2, 2.8, 0.9),
      P(cyl(0.24, 0.24, 0.08, 10), '#3b3b36', 'steel', 1.2, 3.08, 0.9),
    );
    // turf and netting over the roof, a shell scar
    for (let i = 0; i < 7; i++)
      o.push(
        P(
          rock(0.8, i + 1, 2),
          ['#565a38', '#66603f', '#4c5234'][i % 3],
          'soil',
          -1.3 + rr() * 2.6,
          2.52,
          -1 + rr() * 2.1,
          0,
          rr() * 6,
          0,
          1.25,
          0.16 + i * 0.006,
          1,
        ),
      );
    o.push(P(rock(0.4, 9, 1), k, 'concrete', -1.35, 1.0, -1.9, 0, 0, 0, 1, 0.9, 0.35));
    return o;
  },
  // tall at one corner only, so that it hides little of the battlefield
  derrick: () => {
    const st = ['#aaa18b', '#978e79', '#b7ae98'];
    const k = '#15130f';
    const o = [P(rbox(4.3, 0.35, 4.3, 0.05), '#6f685a', 'stone', 0, 0.1, 0)];
    // four walls of stone piers with broken tops, outer face at 1.75
    [
      [7.4, 6.6, 5.9, 4.6, 3.8],
      [3, 2.3, 1.5, 2.6, 3.4],
      [7.4, 6.8, 5.4, 4, 3],
      [4, 3.2, 2.2, 2.6, 3.2],
    ].forEach((hs, w) =>
      hs.forEach((h, i) => {
        const t = -1.36 + i * 0.68;
        const x = [t, t, -1.5, 1.5][w];
        const z = [-1.5, 1.5, t, t][w];
        o.push(
          P(
            rbox(w < 2 ? 0.7 : 0.5, h, w < 2 ? 0.5 : 0.7, 0.03),
            st[(i + w) % 3],
            'stone',
            x,
            0.2 + h / 2,
            z,
          ),
          P(
            rock(0.3, i + w * 5, 0),
            st[(i + w + 1) % 3],
            'stone',
            x,
            h + 0.2,
            z,
            0,
            i,
            0,
            1,
            0.55,
            1,
          ),
        );
      }),
    );
    for (const [x, z, h] of [
      [-1.7, -1.7, 7.8],
      [1.7, -1.7, 3.6],
      [-1.7, 1.7, 3],
      [1.7, 1.7, 3.3],
    ])
      o.push(P(rbox(0.6, h, 0.6, 0.05), '#8b826d', 'stone', x, 0.2 + h / 2, z));
    // pointed windows and the door, ledges
    const arch = (x: number, y: number, z: number, ry: number, w: number, h: number) =>
      o.push(
        ...at(
          [
            P(box(w, h, 0.04), k, 'rubber'),
            P(cyl(w / 2, w / 2, 0.04, 14), k, 'rubber', 0, h / 2, 0, 1.571, 0, 0),
            P(
              new T.TorusGeometry(w / 2 + 0.07, 0.08, 6, 12, Math.PI),
              '#7c735f',
              'stone',
              0,
              h / 2,
              0.02,
            ),
          ],
          x,
          y,
          z,
          ry,
        ),
      );
    arch(-0.34, 4.6, -1.76, Math.PI, 0.7, 0.9);
    arch(-1.76, 4.6, -0.34, -Math.PI / 2, 0.7, 0.9);
    arch(-1.76, 1.9, -0.34, -Math.PI / 2, 0.34, 0.6);
    arch(0, 0.95, 1.76, 0, 0.85, 1);
    arch(0, 2.1, -1.76, Math.PI, 0.34, 0.6);
    o.push(
      P(rbox(3.7, 0.18, 0.6, 0.03), '#8b826d', 'stone', 0, 3.3, -1.55),
      P(rbox(0.6, 0.18, 3.7, 0.03), '#8b826d', 'stone', -1.55, 3.3, 0),
    );
    // the fallen bell, beams and rubble
    o.push(
      P(
        lathe(
          [
            [0.001, 0.62],
            [0.22, 0.58],
            [0.3, 0.4],
            [0.34, 0.14],
            [0.48, 0],
          ],
          16,
        ),
        '#6f5a30',
        'steel',
        0.7,
        0.65,
        0.6,
        1.2,
        0,
        0.5,
      ),
      P(box(2.6, 0.18, 0.18), '#4a3522', 'wood', 0.1, 1, 0.2, 0, 0.7, 0.3),
      P(box(2.2, 0.16, 0.16), '#55402a', 'wood', 0.3, 0.7, -0.4, 0, -0.5, -0.22),
    );
    for (let i = 0; i < 14; i++)
      o.push(
        P(
          rock(0.2 + rr() * 0.3, i, 1),
          st[i % 3],
          'stone',
          -1.9 + rr() * 3.9,
          0.3 + rr() * 0.15,
          -1.2 + rr() * 3.3,
          rr(),
          rr() * 6,
          rr(),
        ),
      );
    return o;
  },
  rock: () => [
    P(rock(1.75, 1, 3), '#7f7c6e', 'stone', -0.4, 0.55, 0.2, 0, 0.4, 0, 1.1, 0.85, 0.95),
    P(rock(1.25, 2, 3), '#8b8878', 'stone', 1.1, 0.4, -0.5, 0.4, 0, 0),
    P(rock(0.8, 3), '#74716a', 'stone', 0.7, 0.3, 1.1, 0, 1, 0),
    P(rock(0.95, 4), '#6d6f58', 'stone', -1.4, 0.3, -1),
    P(rock(0.4, 5, 1), '#8b8878', 'stone', 2, 0.1, 0.8),
    P(rock(0.35, 6, 1), '#7f7c6e', 'stone', -1.9, 0.1, 0.9),
  ],
  wreck: () => {
    const c = '#453c30';
    const b = '#2c2521';
    const o = [
      P(rbox(1.8, 0.3, 4.4, 0.05), b, 'rust', 0, 0.8, 0, 0, 0, 0.1),
      P(rbox(1.8, 0.9, 1.25, 0.12), c, 'rust', 0.02, 1.45, 1, 0.06, 0, 0.1),
      P(rbox(1.7, 0.1, 1.3, 0.04), '#6e4128', 'rust', -0.05, 2.05, 0.95, 0.1, 0, 0.16),
      P(rbox(1.35, 0.65, 1, 0.12), '#3a332a', 'rust', 0.05, 1.15, 2.05, 0, 0, 0.1),
      P(rbox(1.9, 0.5, 0.08, 0.02), c, 'wood', 0.1, 1.3, -2.15, 0.2, 0, 0.1),
      P(rbox(0.08, 0.55, 2.5, 0.02), c, 'wood', -0.95, 1.35, -0.95, 0, 0, 0.25),
      P(rbox(0.08, 0.45, 1.6, 0.02), c, 'wood', 1.1, 1.1, -1.2, 0.1, 0, -0.4),
    ];
    for (let i = 0; i < 3; i++)
      o.push(
        P(
          new T.TorusGeometry(0.92, 0.035, 5, 10, Math.PI),
          '#3a352c',
          'steel',
          0.02,
          1.55,
          -0.4 - i * 0.7,
          0,
          0,
          0.1,
        ),
      );
    for (const [x, z] of [
      [-1, 1.75],
      [1, 1.75],
      [-1, -1.3],
      [1.15, -1.6],
    ])
      o.push(
        P(new T.TorusGeometry(0.4, 0.15, 8, 16), '#1c1917', 'rubber', x, 0.5, z, 0, 1.571, 0),
        P(cyl(0.24, 0.24, 0.16, 12), '#453f35', 'rust', x, 0.5, z, 0, 0, 1.571),
      );
    for (let i = 0; i < 5; i++)
      o.push(
        P(
          box(0.5, 0.32, 0.03),
          '#171513',
          'canvas',
          i % 2 ? 0.62 : -0.6,
          2.02 + (i % 3) * 0.12,
          -0.4 - (i % 3) * 0.7,
          0.3 * i,
          0.2,
          i % 2 ? -0.8 : 0.8,
        ),
      );
    for (let i = 0; i < 7; i++)
      o.push(
        P(
          rock(0.14 + rr() * 0.12, i, 0),
          '#1d1a17',
          'rust',
          -1.4 + rr() * 2.8,
          0.08,
          -2.4 + rr() * 4.8,
        ),
      );
    return o;
  },
  sandbags: () => {
    const o: Part[] = [];
    const cs = ['#a8936a', '#96825b', '#b39e74', '#8d7a56'];
    const g = sack();
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < 6 - (r === 3 ? 2 : r % 2); i++)
        for (const s of r < 2 ? [-0.24, 0.26] : [0])
          o.push(
            P(
              g,
              cs[(i + r * 2 + (s > 0 ? 1 : 0)) % 4],
              'sack',
              -2.42 + i * 0.96 + (r % 2 ? 0.46 : 0) + (r === 3 ? 0.9 : 0) + (rr() - 0.5) * 0.07,
              0.13 + r * 0.265,
              s + (rr() - 0.5) * 0.07,
              (rr() - 0.5) * 0.16,
              (rr() - 0.5) * 0.2,
              (rr() - 0.5) * 0.1,
              0.99,
              0.34,
              r < 2 ? 0.56 : 0.66,
            ),
          );
    return o;
  },
  wall: () => {
    const o: Part[] = [];
    const hs = [0.95, 1, 0.9, 0.7, 1, 1.05, 0.95, 0.55, 0.8];
    for (let i = 0; i < 9; i++)
      for (let y = 0, k = 0; y < hs[i] - 0.05; k++) {
        const h = 0.24 + rr() * 0.14;
        o.push(
          P(
            rock(0.36, i + k * 3, 1),
            ['#8d8876', '#9b9683', '#7f7a69', '#898068'][(i * 3 + k) % 4],
            'stone',
            -2.35 + i * 0.59 + (k % 2 ? 0.16 : 0) + (rr() - 0.5) * 0.08,
            y + h * 0.5,
            (rr() - 0.5) * 0.1,
            rr() * 0.3,
            rr() * 6,
            rr() * 0.3,
            1.02,
            h * 1.5,
            0.95,
          ),
        );
        y += h * 0.82;
      }
    for (let i = 0; i < 5; i++)
      o.push(
        P(
          rock(0.22, i, 1),
          '#8c8772',
          'stone',
          -2 + rr() * 4.4,
          0.06,
          (rr() < 0.5 ? -1 : 1) * (0.55 + rr() * 0.5),
        ),
      );
    return o;
  },
};
const sceneryKit = { P, at, on, box, cyl, rock, prof, rbox, lathe, sack, hAt, rr };
Object.assign(M, inlandModels(sceneryKit));
const modelKit = { ...sceneryKit, limb, star, cross };
const SCATTER_SEED = {
  shore: 1000,
  inland: 2000,
  plants: 3000,
  army: 4000,
  supply: 5000,
  nests: 6000,
  drops: 7000,
};
type SceneryKit = typeof sceneryKit;
type ModelKit = typeof modelKit;
const burningBunkers = [
  { sceneryX: 13, sceneryZ: northHq.z - 4, size: 1.2 },
  { sceneryX: -14, sceneryZ: northHq.z - 5, size: 1.1 },
];
const SMALLEST_SHADOW_RADIUS = 0.35;
const castsVisibleShadow = ({ geo, m }: Part) => {
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  return geo.boundingSphere!.radius * m.getMaxScaleOnAxis() > SMALLEST_SHADOW_RADIUS;
};
const countCorners = (parts: Part[]) =>
  parts.reduce((sum, { geo }) => sum + (geo.index ?? geo.attributes.position).count, 0);
const FACES_THE_SEA = ['casemate', 'lookout', 'haystack'];
function facing({ k, z, w, d }: Obstacle) {
  if (FACES_THE_SEA.includes(k)) return 0;
  if (k === 'rock' && d > w) return Math.PI / 2;
  return z < 0 ? Math.PI : 0;
}
const ALLOBJ: Part[] = [];
{
  const all = ALLOBJ;
  const G0 = (x: number, z: number) => hAt(x, z);
  const modelAt = (kind: string, z: number, obstacleHalfWidth = 0, obstacleHalfDepth = 0) =>
    shoreModel(sceneryKit, kind, z) ?? M[kind](obstacleHalfWidth, obstacleHalfDepth);
  field.obstacles.forEach((o) =>
    all.push(...at(modelAt(o.k, o.z, o.w, o.d), o.x, G0(o.x, o.z) - 0.03, o.z, facing(o))),
  );
  field.cover.forEach(([x, z, a, k]) => {
    const m = modelAt(k, z);
    const c = Math.cos(a);
    const s = Math.sin(a);
    m.forEach((p) => {
      const lx = p.m.elements[12];
      p.m.elements[13] += G0(x + c * lx, z + s * lx);
    });
    all.push(...at(m, x, 0, z, -a));
  });
  // landing craft
  const L = '#59665f';
  const D2 = '#46524c';
  const ship = [
    P(
      prof(
        [
          [-3.9, 0.35],
          [-3.1, 0],
          [6.6, 0],
          [7.4, 0.8],
          [7.4, 2.5],
          [-3.4, 2.5],
          [-3.9, 2.2],
        ],
        0.32,
        0.04,
      ),
      L,
      'paint',
      -2.55,
      0,
      0,
    ),
    P(
      prof(
        [
          [-3.9, 0.35],
          [-3.1, 0],
          [6.6, 0],
          [7.4, 0.8],
          [7.4, 2.5],
          [-3.4, 2.5],
          [-3.9, 2.2],
        ],
        0.32,
        0.04,
      ),
      L,
      'paint',
      2.55,
      0,
      0,
    ),
    P(rbox(5, 0.3, 10.6, 0.05), D2, 'paint', 0, 0.3, 1.8),
    P(rbox(4.9, 0.18, 3.3, 0.05), '#6a756d', 'paint', 0, 0.28, -5, 0.2, 0, 0),
    P(rbox(5.2, 1.6, 2, 0.1), L, 'paint', 0, 2.1, 6.4),
    P(rbox(1.7, 1.4, 1.5, 0.12), D2, 'paint', 0, 3.5, 6.3),
    P(box(1.4, 0.3, 0.06), '#1c2426', 'glass', 0, 3.75, 5.53),
    P(cyl(0.06, 0.08, 3.4, 8), '#3b413c', 'steel', 0.5, 5.6, 6.6),
    P(cyl(0.3, 0.34, 0.5, 12), '#3b413c', 'paint', -1.6, 3.1, 6.3),
    P(cyl(0.05, 0.06, 1.7, 8), '#2b2d2a', 'steel', -1.6, 3.5, 5.6, 1.4, 0, 0),
  ];
  for (let i = 0; i < 9; i++)
    ship.push(
      P(box(0.1, 2, 0.12), D2, 'paint', -2.76, 1.4, -2.4 + i * 1.05),
      P(box(0.1, 2, 0.12), D2, 'paint', 2.76, 1.4, -2.4 + i * 1.05),
    );
  for (let i = 0; i < 7; i++)
    ship.push(P(box(4.5, 0.05, 0.1), '#58635b', 'paint', 0, 0.46, -2.6 + i * 1.1));
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      ship.push(
        P(
          new T.TorusGeometry(0.36, 0.13, 7, 12),
          '#1d1b19',
          'rubber',
          s * 2.86,
          1.2,
          -1.6 + i * 2.2,
          0,
          1.571,
          0,
        ),
      );
  for (const sd of [-1, 1])
    ship.push(...on(star(0.62), sd * 2.84, 1.6, 4.3, 0, (sd * Math.PI) / 2));
  all.push(...at(ship, landingSite.craft.x, -0.42, landingSite.craft.z, 0.12));
  const { pontoon } = landingSite;
  const tent = new T.BufferGeometry();
  const tv: number[] = [];
  {
    const nX = 10;
    const nZ = 6;
    const f = (u: number, v: number) => {
      const x = (u - 0.5) * 4.4;
      const e = Math.abs(x) / 2.2;
      return [
        x,
        2.5 * (1 - e ** 1.15) -
          0.22 * Math.sin(v * Math.PI) * (1 - e) -
          0.05 * Math.sin(v * TAU * 3) * e,
        (v - 0.5) * 5.4,
      ];
    };
    for (let i = 0; i < nX; i++)
      for (let j = 0; j < nZ; j++) {
        const a = f(i / nX, j / nZ);
        const b = f((i + 1) / nX, j / nZ);
        const c = f(i / nX, (j + 1) / nZ);
        const d = f((i + 1) / nX, (j + 1) / nZ);
        tv.push(...a, ...c, ...b, ...b, ...c, ...d);
      }
    tent.setAttribute('position', new T.Float32BufferAttribute(tv, 3));
    tent.computeVertexNormals();
    smoothN(tent);
  }
  const crate = (x: number, y: number, z: number, s: number, ry: number) =>
    at(
      [
        P(rbox(1, 0.8, 1, 0.03), '#8a6b40', 'wood', 0, 0.4, 0),
        ...[-0.42, 0.42].flatMap((k) => [
          P(box(0.12, 0.84, 1.06), '#6f5431', 'wood', k, 0.4, 0),
          P(box(1.06, 0.12, 0.12), '#6f5431', 'wood', 0, 0.4 + k * 0.8, 0.5),
        ]),
      ],
      x,
      y,
      z,
      ry,
      s,
    );
  all.push(
    ...at(
      [
        P(tent, '#6f7550', 'canvas'),
        P(cyl(0.05, 0.05, 2.6, 6), '#5a4128', 'wood', 0, 1.25, 2.72),
        P(cyl(0.05, 0.05, 2.6, 6), '#5a4128', 'wood', 0, 1.25, -2.72),
      ],
      landingSite.tent.x,
      G0(landingSite.tent.x, landingSite.tent.z),
      landingSite.tent.z,
      0.3,
    ),
    ...crate(pontoon.x - 1.4, DECK_HEIGHT, pontoon.z - 1.9, 1.1, 0.2),
    ...crate(pontoon.x, DECK_HEIGHT, pontoon.z - 1.6, 1, 0.6),
    ...crate(pontoon.x - 0.8, DECK_HEIGHT + 0.86, pontoon.z - 1.8, 0.85, 0.9),
  );
  for (let i = 0; i < 4; i++)
    all.push(
      ...at(
        [
          P(cyl(0.36, 0.36, 0.95, 16), i % 2 ? '#5b6248' : '#7a4a30', 'paint', 0, 0.48, 0),
          P(new T.TorusGeometry(0.365, 0.025, 5, 16), '#444', 'steel', 0, 0.32, 0, 1.571, 0, 0),
          P(new T.TorusGeometry(0.365, 0.025, 5, 16), '#444', 'steel', 0, 0.64, 0, 1.571, 0, 0),
        ],
        pontoon.x + 1 + (i % 2) * 0.8,
        DECK_HEIGHT,
        pontoon.z + 0.6 + (i > 1 ? 0.8 : 0),
        i,
      ),
    );
  // headquarters bunker
  const B = '#8f8b7a';
  const by = G0(0, northHq.z - 3) - 0.1;
  all.push(
    P(
      prof(
        [
          [-3, 0],
          [3.2, 0],
          [2.6, 2.7],
          [-2.6, 2.7],
        ],
        9.6,
        0.12,
      ),
      B,
      'concrete',
      0,
      by,
      northHq.z - 3.2,
    ),
    P(rbox(10.2, 0.6, 6.2, 0.16), '#7e7a6a', 'concrete', 0, by + 2.95, northHq.z - 3.2),
    P(rbox(6.4, 0.5, 1, 0.05), '#141310', 'rubber', 0, by + 1.95, northHq.z - 0.75),
    P(rbox(3.4, 1.3, 3.2, 0.16), B, 'concrete', 0, by + 3.8, northHq.z - 3.8),
    P(cyl(0.07, 0.09, 2.2, 8), '#2a2a28', 'steel', -1.4, by + 1.95, northHq.z + 0.1, 1.571, 0, 0),
    P(cyl(0.07, 0.09, 2.2, 8), '#2a2a28', 'steel', 1.4, by + 1.95, northHq.z + 0.1, 1.571, 0, 0),
  );
  for (let i = 0; i < 22; i++)
    all.push(
      P(
        rock(0.4, i, 1),
        i % 2 ? '#6f7048' : '#7c7b5c',
        'stone',
        -5 + i * 0.47,
        by + 3.2,
        northHq.z - 0.6 + rr() * 0.4,
      ),
    );
  const k7 = M.sandbags(0, 0);
  const k8 = M.sandbags(0, 0);
  all.push(
    ...at(k7, -7.6, G0(-7.6, northHq.z + 1), northHq.z + 1),
    ...at(k8, 7.6, G0(7.6, northHq.z + 1), northHq.z + 1),
    ...burningBunkers.flatMap(({ sceneryX, sceneryZ, size }) =>
      at(M.oiltank(0, 0), sceneryX, G0(sceneryX, sceneryZ), sceneryZ, Math.PI, size),
    ),
  );
  for (let i = 0; i < 46 * scenerySets; i++) {
    const x = (rr() - 0.5) * (width - 4);
    const z = (rr() - 0.5) * (depth - 24);
    if (roadAt(x, z) < 0.75)
      all.push(
        P(
          rock(0.12 + rr() * 0.2, i, 1),
          '#837d6b',
          'stone',
          x,
          G0(x, z) + 0.03,
          z,
          0,
          rr() * 6,
          0,
          1,
          0.7,
          1,
        ),
      );
  }
  reseed(SCATTER_SEED.shore);
  all.push(...shore(sceneryKit));
  reseed(SCATTER_SEED.inland);
  all.push(...inland(sceneryKit));
  const zone = new Map<string, Part[]>();
  for (const p of all) {
    const e = p.m.elements;
    const k = `${Math.floor((e[12] + 60) / 20)},${Math.floor((e[14] + 60) / 20)}`;
    if (zone.has(k)) zone.get(k)!.push(p);
    else zone.set(k, [p]);
  }
  for (const ps of zone.values()) {
    const casters = ps.filter(castsVisibleShadow);
    const others = ps.filter((part) => !castsVisibleShadow(part));
    const geometry = merge([...casters, ...others], { ao: 0.9, gy: hAt });
    const m = new T.Mesh(geometry, VM);
    m.onBeforeShadow = () => geometry.setDrawRange(0, countCorners(casters));
    m.onAfterShadow = () => geometry.setDrawRange(0, Infinity);
    m.castShadow = true;
    m.receiveShadow = true;
    propG.add(m);
  }
}

// --- plants: every leaf is a model that sways in the wind ---
const leafGeo = () => ({
  p: [] as number[],
  n: [] as number[],
  w: [] as number[],
  s: [] as number[],
  tri(a: number[], b: number[], c: number[], n: number[], w: number[], s: number[]) {
    this.p.push(...a, ...b, ...c);
    this.n.push(...n, ...n, ...n);
    this.w.push(...w);
    this.s.push(...s);
  },
  done() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('wind', new T.Float32BufferAttribute(this.w, 1));
    g.setAttribute('shade', new T.Float32BufferAttribute(this.s, 1));
    return g;
  },
});
const nrm = (v: number[]) => {
  const l = Math.hypot(...v) || 1;
  return v.map((t) => t / l);
};
type DrawRange = [start: number, count: number];
interface DetailedPlant {
  geometry: T.BufferGeometry;
  near: DrawRange;
  far: DrawRange;
  shadow: DrawRange;
}
const inOneVersion = (geometry: T.BufferGeometry): DetailedPlant => {
  const all: DrawRange = [0, geometry.index!.count];
  return { geometry, near: all, far: all, shadow: all };
};
const NEAR_PLANTS_WITHIN = 24;
const cameraOnField = new T.Vector3();
let grassI: T.Group;
reseed(SCATTER_SEED.plants);
{
  // bushes and leafy trees
  interface Foliage {
    share: number;
    size: number;
  }
  const NEAR: Foliage = HD ? { share: 1, size: 1 } : { share: 0.55, size: 1.35 };
  const FAR: Foliage = HD ? { share: 0.42, size: 1.5 } : { share: 0.28, size: 1.85 };
  const clump = (
    leaves: number,
    r: number,
    seed: number,
    { share, size: big }: Foliage,
    low = 0.1,
  ) => {
    const f = leafGeo();
    const n = (leaves * share) | 0;
    for (let i = 0; i < n; i++) {
      const a = nh(i, seed) * TAU;
      const e = low + (1 - low) * nh(i, seed + 1);
      const y = e;
      const c = Math.sqrt(1 - y * y);
      const d = [Math.cos(a) * c, y, Math.sin(a) * c];
      const k = r * (0.5 + 0.5 * nh(i, seed + 2));
      const L = r * (0.42 + 0.3 * nh(i, seed + 4)) * big;
      const s = nrm([-d[2] + nh(i, 5) - 0.5, 0.35 * (nh(i, 6) - 0.5), d[0] + nh(i, 7) - 0.5]);
      const B2 = d.map((v) => v * k);
      const T2 = [B2[0] + d[0] * L, B2[1] + d[1] * L * 0.5 - L * 0.28, B2[2] + d[2] * L];
      const q = [0, 1, 2].map(
        (j) => (B2[j] + T2[j]) / 2 + s[j] * L * 0.27 + (j === 1 ? 0.04 * r : 0),
      );
      const p2 = [0, 1, 2].map(
        (j) => (B2[j] + T2[j]) / 2 - s[j] * L * 0.27 + (j === 1 ? 0.04 * r : 0),
      );
      const N = nrm([d[0], d[1] + 0.55, d[2]]);
      const sh = 0.45 + ((0.75 * k) / r) * (0.55 + 0.45 * y);
      f.tri(B2, q, T2, N, [0.03, 0.1, 0.16], [sh * 0.7, sh, sh * 1.15]);
      f.tri(B2, T2, p2, N, [0.03, 0.16, 0.1], [sh * 0.7, sh * 1.15, sh * 0.95]);
    }
    return f.done();
  };
  const SHADOW_SHARE_OF_CLUMP = 0.9;
  const shadowOf = (r: number, x: number, y: number, z: number, tallness = 1, depthShare = 1) =>
    P(
      new T.IcosahedronGeometry(r * SHADOW_SHARE_OF_CLUMP, 0),
      '#000000',
      'leaf',
      x,
      y,
      z,
      0,
      0,
      0,
      1,
      tallness,
      depthShare,
    );
  const stem = (from: P3, to: P3, r: number, foliage: Foliage, sides: number) =>
    limb(from, to, r, '#5b4a39', 'trunk', foliage === NEAR ? sides : 5);
  const detailed = (model: (foliage: Foliage) => Part[], shadow: Part[]): DetailedPlant => {
    const versions = [merge(model(NEAR)), merge(model(FAR)), merge(shadow)];
    const [near, far, shade] = versions.map((version) => version.index!.count);
    return {
      geometry: mergeGeometries(versions),
      near: [0, near],
      far: [near, far],
      shadow: [near + far, shade],
    };
  };
  const bushG = detailed(
    (foliage) => [
      P(clump(70, 1, 11, foliage), '#51702f', 'leaf', 0, 0.05, 0, 0, 0, 0, 1.15, 0.85, 1.15),
      P(clump(30, 0.7, 17, foliage), '#64843a', 'leaf', 0.7, 0.05, 0.35),
    ],
    [shadowOf(1.1, 0.15, 0.25, 0.1, 0.8)],
  );
  const treeG = detailed(
    (foliage) => [
      stem([0, -0.3, 0], [0.25, 4.2, 0], 0.24, foliage, 7),
      stem([0.25, 3.4, 0], [1.6, 5.6, 0.5], 0.12, foliage, 6),
      stem([0.25, 3.6, 0], [-1.3, 5.4, -0.6], 0.12, foliage, 6),
      P(clump(90, 2.1, 21, foliage, -0.25), '#41622a', 'leaf', 0.3, 6, 0),
      P(clump(70, 1.7, 25, foliage, -0.2), '#4b6d2e', 'leaf', 1.9, 5.3, 0.7),
      P(clump(70, 1.7, 29, foliage, -0.2), '#3c5a27', 'leaf', -1.6, 5.1, -0.8),
      P(clump(50, 1.4, 33, foliage, -0.2), '#557632', 'leaf', 0.2, 5.2, 1.7),
    ],
    [
      stem([0, -0.3, 0], [0.25, 4.2, 0], 0.24, FAR, 5),
      shadowOf(2.1, 0.3, 6.2, 0),
      shadowOf(1.7, 1.9, 5.5, 0.7),
      shadowOf(1.7, -1.6, 5.3, -0.8),
      shadowOf(1.4, 0.2, 5.4, 1.7),
    ],
  );
  const APPLES_NEAR = 16;
  const APPLES_FAR = 6;
  const appleG = detailed(
    (foliage) => [
      stem([0, -0.3, 0], [0.1, 1.5, 0], 0.2, foliage, 7),
      stem([0.1, 1.3, 0], [0.85, 2.4, 0.35], 0.09, foliage, 5),
      stem([0.1, 1.35, 0], [-0.75, 2.3, -0.3], 0.09, foliage, 5),
      P(clump(80, 1.5, 41, foliage, -0.35), '#4f7a30', 'leaf', 0, 2.75, 0),
      P(clump(45, 1.1, 43, foliage, -0.3), '#5f8a38', 'leaf', 0.8, 2.45, 0.55),
      P(clump(45, 1.1, 47, foliage, -0.3), '#456e2c', 'leaf', -0.75, 2.55, -0.5),
      ...Array.from({ length: foliage === NEAR ? APPLES_NEAR : APPLES_FAR }, (_, i) => {
        const a = nh(i, 51) * TAU;
        const y = nh(i, 52) * 1.3 - 0.45;
        const k = Math.sqrt(Math.max(0, 1 - (y * y) / 1.8)) * 1.7;
        return P(
          new T.OctahedronGeometry(0.13, 0),
          i % 4 ? '#b5362a' : '#c9a132',
          'wood',
          Math.cos(a) * k,
          2.75 + y,
          Math.sin(a) * k,
        );
      }),
    ],
    [
      stem([0, -0.3, 0], [0.1, 1.5, 0], 0.2, FAR, 5),
      shadowOf(1.6, 0, 2.8, 0),
      shadowOf(1.1, 0.8, 2.5, 0.55),
      shadowOf(1.1, -0.75, 2.6, -0.5),
    ],
  );
  const hedgeG = detailed(
    (foliage) => [
      P(rock(1, 4, foliage === NEAR ? 1 : 0), '#4a3b26', 'soil', 0, 0.05, 0, 0, 0, 0, 1, 0.55, 2.3),
      ...[-1.25, 0, 1.25].map((z, i) =>
        P(
          clump(55, 1, 61 + i, foliage, -0.1),
          ['#3d5f27', '#486b2b', '#355422'][i],
          'leaf',
          i === 1 ? 0.1 : -0.08,
          0.45 + (i === 1 ? 0.25 : 0),
          z,
          0,
          0,
          0,
          1.15,
          1.2,
          1.05,
        ),
      ),
    ],
    [shadowOf(1.2, 0, 0.6, 0, 1, 2)],
  );
  const bush: P2[] = [];
  const tree: P2[] = [];
  const apple: P2[] = [];
  const hedge: [x: number, z: number, a: number][] = [];
  const near = (x: number, z: number, r: number) =>
    strongpoints.every((p) => hyp(p.x - x, p.z - z) > 8.5) &&
    field.cover.every((c) => hyp(c[0] - x, c[1] - z) > r) &&
    field.obstacles.every((o) => hyp(o.x - x, o.z - z) > r + 1.5) &&
    CR.every((c) => hyp(c[0] - x, c[1] - z) > c[2] + 1) &&
    roadAt(x, z) < 0.3;
  const outOfViewWhenTurned = -halfDepth - 14;
  const treesBeyondTheNorthernEdge = 31;
  const treesBesideTheField = 61 * thinnedScenerySets;
  const isOpenGround = (z: number) => isOnBluff(z) || isInVillage(z);
  for (let i = 0; i < treesBeyondTheNorthernEdge; i++)
    tree.push([(rr() - 0.5) * (width + 30), outOfViewWhenTurned - rr() * 18]);
  for (let i = 0; i < treesBesideTheField; i++) {
    const x = (rr() < 0.5 ? -1 : 1) * (halfWidth + 3 + rr() * 26);
    const z = -halfDepth - 18 + rr() * (sandEdge + halfDepth + 13);
    if (!isOpenGround(z)) tree.push([x, z]);
  }
  for (let i = 0; i < 110 * thinnedScenerySets; i++) {
    const x = (rr() - 0.5) * (width - 6);
    const z = 12 - halfDepth + rr() * (sandEdge + halfDepth - 11);
    if (near(x, z, 3) && !isInVillage(z) && !cropAt(x, z)) bush.push([x, z]);
  }
  for (let i = 0; i < 170 * thinnedScenerySets; i++) {
    const x = (rr() < 0.5 ? -1 : 1) * (halfWidth - 3.2 + rr() * 16);
    const z = -halfDepth - 14 + rr() * (sandEdge + halfDepth + 17);
    if (!isInVillage(z)) bush.push([x, z]);
  }
  const hedgerowsLeavingTheField: number[] = [];
  for (let z = 14 - halfDepth; z < sandEdge - 11; z += 20)
    if (!isOpenGround(z)) hedgerowsLeavingTheField.push(z);
  for (const s of [-1, 1]) {
    for (let z = -halfDepth; z < sandEdge - 5; z += 3.5)
      if (!isOpenGround(z)) hedge.push([s * (halfWidth + 0.4), z, 0]);
    for (const z of hedgerowsLeavingTheField)
      for (let x = halfWidth + 3.5; x < halfWidth + 22; x += 3.5)
        hedge.push([s * x, z, Math.PI / 2]);
    for (let x = halfWidth + 4; x < halfWidth + 20; x += 5)
      for (let z = 3 - halfDepth; z < sandEdge - 8; z += 5)
        if (!isOpenGround(z) && hedgerowsLeavingTheField.every((c) => Math.abs(c - z) > 2.4))
          apple.push([s * (x + rr() * 1.4), z + rr() * 1.4]);
  }
  for (let x = 2 - halfWidth; x <= halfWidth - 2; x += 3.5)
    hedge.push([x, -halfDepth - 4, Math.PI / 2]);
  const O = new T.Object3D();
  const tint = new T.Color();
  interface Plant {
    x: number;
    y: number;
    z: number;
    a: number;
    s: number;
    c: P3;
    rx?: number;
    rz?: number;
  }
  // the bounds get a margin because leaves sway in the wind
  const veg = (
    { geometry: geo, near: nearRange, far: farRange, shadow: shadowRange }: DetailedPlant,
    list: Plant[],
    cell: number,
    sh: boolean,
    parent: T.Object3D = plantG,
  ) => {
    const cs = new Map<string, Plant[]>();
    list.forEach((o) => {
      const k = `${Math.floor(o.x / cell)},${Math.floor(o.z / cell)}`;
      if (cs.has(k)) cs.get(k)!.push(o);
      else cs.set(k, [o]);
    });
    for (const l of cs.values()) {
      const gg = new T.BufferGeometry();
      for (const k of Object.keys(geo.attributes)) gg.setAttribute(k, geo.attributes[k]);
      gg.setIndex(geo.index);
      const m = new T.InstancedMesh(gg, VL, l.length);
      l.forEach((o, i) => {
        O.position.set(o.x, o.y, o.z);
        O.rotation.set(o.rx || 0, o.a, o.rz || 0);
        O.scale.setScalar(o.s);
        O.updateMatrix();
        m.setMatrixAt(i, O.matrix);
        m.setColorAt(i, tint.setRGB(...o.c));
      });
      m.computeBoundingSphere();
      m.boundingSphere!.radius += 1.5;
      m.userData.n = l.length;
      m.onBeforeRender = (_renderer, _scene, camera) => {
        const isClose =
          camera === cam3 &&
          m.boundingSphere!.distanceToPoint(m.worldToLocal(cameraOnField.copy(camera.position))) <
            NEAR_PLANTS_WITHIN;
        gg.setDrawRange(...(isClose ? nearRange : farRange));
      };
      m.onBeforeShadow = () => gg.setDrawRange(...shadowRange);
      m.castShadow = sh;
      m.receiveShadow = true;
      parent.add(m);
    }
  };
  const mk = (a: P2[], s0: number, s1: number) =>
    a.map(([x, z]): Plant => {
      const v = 0.78 + rr() * 0.42;
      return {
        x,
        y: hAt(x, z) - 0.08,
        z,
        a: rr() * 6.3,
        rx: (rr() - 0.5) * 0.14,
        rz: (rr() - 0.5) * 0.14,
        s: s0 + rr() * s1,
        c: [v * (1 + rr() * 0.22), v, v * 0.92],
      };
    });
  veg(appleG, mk(apple, 0.85, 0.35), 30, true);
  veg(
    hedgeG,
    hedge.map(([x, z, a]): Plant => {
      const v = 0.8 + rr() * 0.3;
      return { x, y: hAt(x, z) - 0.1, z, a, s: 0.95 + rr() * 0.2, c: [v, v, v * 0.92] };
    }),
    30,
    true,
  );
  veg(bushG, mk(bush, 0.55, 0.75), 30, true);
  veg(treeG, mk(tree, 0.9, 0.7), 30, true);
  // grass
  const gb = leafGeo();
  for (let i = 0; i < 9; i++) {
    const a = nh(i, 3) * TAU;
    const r = nh(i, 4) * 0.22;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = 0.26 + nh(i, 6) * 0.34;
    const b = nh(i, 8) * TAU;
    const w = 0.035;
    const ln = 0.1 + nh(i, 9) * 0.2;
    const c = Math.cos(b);
    const s = Math.sin(b);
    gb.tri(
      [x - c * w, 0, z - s * w],
      [x + c * w, 0, z + s * w],
      [x - s * ln, h, z + c * ln],
      nrm([-s * 0.25, 1, c * 0.25]),
      [0, 0, 0.17],
      [0.5, 0.5, 1.35],
    );
  }
  const RIPE_WHEAT: P3 = [3.1, 1.75, 0.95];
  const DRY_TURF: P3 = [1.75, 1.2, 1.05];
  const grassTint = (x: number, z: number, brightness: number, dryness: number): P3 => {
    const dried: P3 = [1 + dryness * 0.55, 1, 0.95 - dryness * 0.3];
    let land: P3 = [1, 1, 1];
    if (isOnBluff(z)) land = DRY_TURF;
    if (cropAt(x, z) === 'wheat') land = RIPE_WHEAT;
    return dried.map((share, i) => share * land[i] * brightness) as P3;
  };
  const N = Math.round((HD ? QS.high.grass : QS.mid.grass * 1.6) * scenerySets);
  const gl: Plant[] = [];
  for (let t = 0; gl.length < N && t < N * 5; t++) {
    const x = (rr() - 0.5) * (width + 16);
    const z = -halfDepth - 8 + rr() * (sandEdge + halfDepth + 11);
    if (
      roadAt(x, z) > 0.22 ||
      cropAt(x, z) === 'plough' ||
      rr() > 0.25 + 1.1 * nf(x * 0.2, z * 0.2) ||
      z > sandEdge - 2 + nh(x, 1) * 5 ||
      CR.some((c) => hyp(c[0] - x, c[1] - z) < c[2] * 1.1) ||
      field.obstacles.some((o) => Math.abs(x - o.x) < o.w && Math.abs(z - o.z) < o.d)
    )
      continue;
    const d = nf(x * 0.37 + 9, z * 0.37);
    const v = 0.7 + rr() * 0.5;
    gl.push({
      x,
      y: hAt(x, z) - 0.02,
      z,
      a: rr() * 6.3,
      s: (HD ? 0.8 : 0.95) + rr() * 0.9,
      c: grassTint(x, z, v, d),
    });
  }
  grassI = new T.Group();
  veg(inOneVersion(merge([P(gb.done(), '#76883a', 'grass')])), gl, 13, false, grassI);
}
reseed(SCATTER_SEED.army);
const flags = strongpoints.map((p) => {
  const g = new T.Group();
  const y = hAt(p.x, p.z);
  const pole = new T.Mesh(
    merge([
      P(cyl(0.06, 0.09, 7.2, 10), '#a49c88', 'wood', 0, 3.5, 0),
      P(ball(0.13, 10, 8), '#c9a040', 'steel', 0, 7.15, 0),
      P(rock(0.4, 3, 2), '#7f7a69', 'stone', 0.1, 0.05, 0.1),
    ]),
    VM,
  );
  const cg = new T.PlaneGeometry(2.3, 1.4, 14, 6).translate(1.2, 0, 0);
  const n = cg.attributes.position.count;
  const wa = new Float32Array(n);
  const cl = new T.Mesh(
    joinParts([
      (() => {
        for (let i = 0; i < n; i++) wa[i] = 0;
        const q = P(cg, '#ffffff', 'canvas');
        return q;
      })(),
    ]),
    uber({ two: 1, rim: 0.15 }),
  );
  cl.material.color = new T.Color();
  pole.castShadow = true;
  cl.castShadow = true;
  pole.receiveShadow = true;
  g.add(pole, cl);
  g.position.set(p.x, y, p.z);
  flagG.add(g);
  cl.userData.p = (cl.geometry.attributes.position.array as Float32Array).slice();
  return cl;
});

// --- soldiers, machine guns, tanks ---
const SK = '#b98a66';
// u jacket, d trousers, h helmet, w webbing, g gaiters or boots, f foot, t and t2 tank paint.
// The team picks the army, the side picks the blue or red trim on helmets and turrets
const LOOK: Record<Team, Record<'u' | 'd' | 'h' | 'w' | 'g' | 'f' | 't' | 't2', string>> = {
  america: {
    u: '#6b6238',
    d: '#5b5534',
    h: '#4b4d2c',
    w: '#a8986a',
    g: '#978a62',
    f: '#4a2f1d',
    t: '#596030',
    t2: '#4a5029',
  }, // olive drab
  germany: {
    u: '#76766a',
    d: '#65655a',
    h: '#575950',
    w: '#2b241e',
    g: '#1f1b18',
    f: '#1c1917',
    t: '#a69158',
    t2: '#897842',
  }, // field grey, dark yellow tanks
};
// Helmet profiles. The German one reaches lower at the sides and back
const M1 = [
  [0.001, 0.235],
  [0.09, 0.228],
  [0.165, 0.19],
  [0.205, 0.115],
  [0.215, 0.02],
  [0.232, -0.034],
  [0.224, -0.048],
  [0.2, -0.02],
];
const STAHL = [
  [0.001, 0.232],
  [0.1, 0.222],
  [0.175, 0.18],
  [0.208, 0.1],
  [0.214, 0.01],
  [0.22, -0.04],
  [0.272, -0.105],
  [0.262, -0.12],
  [0.2, -0.03],
];
function helmet(de: boolean) {
  const g = lathe(de ? STAHL : M1, HD ? 16 : 10);
  if (!de) return g;
  // cut high above the face
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const f = p.getZ(i) / (hyp(p.getX(i), p.getZ(i)) || 1);
    if (y < 0.01 && f > 0) p.setY(i, y + Math.min(1, f * 1.3) ** 2 * 0.09);
  }
  g.computeVertexNormals();
  return smoothN(g);
}
// Soldier parts for the rig in soldier.ts. The torso keeps standing coordinates (feet at y 0); limbs hang down -y from their joint, the head sits on the neck, the rifle points z+ from the grip
const LIMB = { thigh: 0.37, shin: 0.36, arm: 0.3, fore: 0.3, ankle: 0.09 };
function manKit(team: Team, s: number) {
  const c = LOOK[team];
  const de = team === 'germany';
  const gear = de
    ? [
        // triple ammo pouches, Y straps, gas mask canister, bread bag and mess kit
        ...[-0.19, -0.13, -0.07, 0.07, 0.13, 0.19].map((x) =>
          P(rbox(0.052, 0.12, 0.065, 0.012), c.w, 'cloth', x, 0.92, 0.17),
        ),
        P(box(0.042, 0.5, 0.02), c.w, 'cloth', -0.12, 1.2, 0.157, 0, 0, -0.12),
        P(box(0.042, 0.5, 0.02), c.w, 'cloth', 0.12, 1.2, 0.157, 0, 0, 0.12),
        P(cyl(0.072, 0.072, 0.34, 10), '#66726a', 'paint', -0.02, 0.97, -0.21, 0, 0, 1.35),
        ...[-0.12, 0, 0.12].map((x) =>
          P(
            cyl(0.077, 0.077, 0.02, 10),
            '#4a544e',
            'paint',
            x - 0.02,
            0.97 + x * 0.22,
            -0.21,
            0,
            0,
            1.35,
          ),
        ),
        P(rbox(0.2, 0.15, 0.08, 0.03), '#6b6248', 'cloth', 0.17, 0.86, -0.16),
        P(rbox(0.17, 0.19, 0.09, 0.04), '#4a5348', 'paint', 0.04, 1.24, -0.2),
      ]
    : [
        // cartridge belt pouches, suspenders, haversack with a bedroll, canteen
        ...[-0.15, -0.05, 0.07, 0.17].map((x) =>
          P(rbox(0.085, 0.11, 0.07, 0.02), c.w, 'cloth', x, 0.92, 0.17),
        ),
        P(box(0.05, 0.5, 0.02), c.w, 'cloth', -0.13, 1.2, 0.155, 0, 0, 0.1),
        P(box(0.05, 0.5, 0.02), c.w, 'cloth', 0.13, 1.2, 0.155, 0, 0, -0.1),
        P(rbox(0.36, 0.36, 0.19, 0.06), '#7d7450', 'cloth', 0, 1.22, -0.24),
        P(caps(0.075, 0.34, 8), '#8f845c', 'cloth', 0, 1.45, -0.24, 0, 0, 1.571),
        P(cyl(0.07, 0.07, 0.2, 10), '#5a6040', 'paint', -0.2, 0.88, -0.17),
        P(rbox(0.13, 0.16, 0.08, 0.02), c.w, 'cloth', 0.19, 0.86, -0.15),
      ];
  return {
    body: merge([
      P(rbox(0.5, 0.5, 0.3, 0.11), c.u, 'cloth', 0, 1.2, 0),
      P(rbox(0.44, 0.24, 0.28, 0.1), c.u, 'cloth', 0, 0.9, 0),
      P(rbox(0.47, 0.075, 0.31, 0.02), c.w, 'cloth', 0, 0.93, 0),
      ...gear,
      P(cyl(0.065, 0.075, 0.14, 8), SK, 'skin', 0, 1.47, 0.01),
    ]),
    head: merge([
      P(
        ball(0.128, HD ? 10 : 7, HD ? 7 : 5),
        SK,
        'skin',
        0,
        0.12,
        0.015,
        0,
        0,
        0,
        0.95,
        1.12,
        1.02,
      ),
      P(ball(0.03, 6, 5), SK, 'skin', 0, 0.115, 0.145),
      P(helmet(de), c.h, 'paint', 0, 0.16, -0.01, -0.05, 0, 0, 0.84, 0.98, 0.98),
      P(
        new T.TorusGeometry(0.19, 0.022, 4, HD ? 16 : 10),
        SC[s],
        'cloth',
        0,
        0.212,
        -0.01,
        1.52,
        0,
        0,
        0.93,
        0.98,
        1,
      ),
    ]),
    arm: merge([limb([0, 0.01, 0], [0, -LIMB.arm, 0], 0.076, c.u, 'cloth')]),
    fore: merge([
      limb([0, 0, 0], [0, -0.24, 0], 0.06, c.u, 'cloth'),
      P(ball(0.055, 7, 6), SK, 'skin', 0, -LIMB.fore, 0, 0, 0, 0, 0.85, 1.15, 1),
    ]),
    thigh: merge([limb([0, 0.03, 0], [0, -LIMB.thigh, 0], 0.098, c.d, 'cloth', 8)]),
    // canvas leggings over brown shoes, or tall black boots
    shin: merge([
      limb([0, 0, 0], [0, -0.32, 0], 0.074, c.d, 'cloth', 8),
      P(
        cyl(0.086, 0.078, de ? 0.3 : 0.2, 8),
        c.g,
        de ? 'rubber' : 'cloth',
        0,
        de ? -0.2 : -0.23,
        0,
      ),
      P(rbox(0.13, 0.12, 0.29, 0.045), c.f, 'cloth', 0, -LIMB.shin - 0.03, 0.05),
    ]),
  };
}
const rifleG = merge([
  P(rbox(0.055, 0.13, 0.34, 0.02), '#5d3d22', 'wood', 0, -0.05, -0.15, 0.22, 0, 0),
  P(rbox(0.055, 0.075, 0.62, 0.02), '#67452a', 'wood', 0, 0, 0.25),
  P(cyl(0.017, 0.017, 0.55, 6), '#26282a', 'steel', 0, 0.025, 0.7, 1.571, 0, 0),
  P(box(0.03, 0.05, 0.16), '#26282a', 'steel', 0, 0.05, 0.03),
  P(cyl(0.009, 0.013, 0.2, 5), '#9aa0a2', 'steel', 0, 0, 0.99, 1.571, 0, 0),
]);
const mgG = merge(
  at(
    [
      P(rbox(0.13, 0.15, 0.72, 0.03), '#2f302e', 'steel', 0, 0.64, 0.15),
      P(cyl(0.058, 0.058, 0.78, 12), '#2a2b2a', 'steel', 0, 0.66, 0.85, 1.571, 0, 0),
      ...[0, 1, 2, 3, 4].map((i) =>
        P(new T.TorusGeometry(0.06, 0.011, 4, 10), '#3b3c3a', 'steel', 0, 0.66, 0.56 + i * 0.14),
      ),
      P(cyl(0.035, 0.025, 0.16, 8), '#1c1d1c', 'steel', 0, 0.66, 1.3, 1.571, 0, 0),
      P(rbox(0.07, 0.15, 0.3, 0.03), '#5d3d22', 'wood', 0, 0.6, -0.34),
      P(rbox(0.22, 0.19, 0.28, 0.02), '#4c5138', 'paint', 0.21, 0.58, 0.18),
      P(rbox(0.05, 0.03, 0.2, 0.01), '#b08d3c', 'steel', 0.11, 0.7, 0.18),
    ],
    0,
    -0.64,
    0,
  ),
);
const triG = merge([
  limb([0, 0.55, 0.25], [0.42, 0, 0.75], 0.024, '#3a3b38', 'steel', 5),
  limb([0, 0.55, 0.25], [-0.42, 0, 0.75], 0.024, '#3a3b38', 'steel', 5),
  limb([0, 0.55, 0.15], [0, 0, -0.55], 0.024, '#3a3b38', 'steel', 5),
]);
const trackPath = (laps: number) => {
  const L = [
    [2.15, 0.62],
    [1.75, 0.13],
    [-1.7, 0.13],
    [-2.2, 0.6],
    [-1.95, 0.96],
    [1.85, 0.98],
  ];
  const n = L.length;
  let s = 0;
  const d = L.map((a, i) => {
    const b = L[(i + 1) % n];
    return hyp(b[0] - a[0], b[1] - a[1]);
  });
  const tot = d.reduce((a, b) => a + b);
  const t = (laps % 1) * tot;
  for (let i = 0; i < n; i++) {
    if (t <= s + d[i]) {
      const a = L[i];
      const b = L[(i + 1) % n];
      const k = (t - s) / d[i];
      return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[1] - a[1], b[0] - a[0])];
    }
    s += d[i];
  }
  return [...L[0], 0];
};
// Running gear, drawn by tank.ts: one link (outside is y+) and one wheel (axis x)
const linkG = merge([
  { ...P(box(0.52, 0.065, 0.24), '#3a3630', 'track'), ao: 0.7 },
  { ...P(box(0.5, 0.05, 0.06), '#5a554b', 'track', 0, 0.04, 0), ao: 0.7 },
]);
// America drives the M4 Sherman, Germany the Panzer IV. Both share the running gear
function tankKit(team: Team, s: number) {
  const c = LOOK[team];
  const de = team === 'germany';
  const b = SC[s];
  const K = '#262624';
  const hull = [
    ...(de
      ? [
          // flat upright plates and side skirts
          P(
            prof(
              [
                [-2.2, 0.55],
                [-1.9, 0.38],
                [1.9, 0.38],
                [2.3, 0.72],
                [2.3, 1.02],
                [-2.3, 1.1],
              ],
              1.72,
              0.05,
            ),
            c.t,
            'paint',
          ),
          P(
            prof(
              [
                [-2.25, 1.02],
                [1.76, 1.02],
                [1.64, 1.46],
                [-1.98, 1.46],
              ],
              2.75,
              0.03,
            ),
            c.t,
            'paint',
          ),
          P(rbox(0.5, 0.14, 0.06, 0.02), K, 'steel', -0.6, 1.3, 1.76),
          ...[-0.5, -0.25, 0, 0.25, 0.5].map((x) =>
            P(rbox(0.23, 0.09, 0.32, 0.02), '#3d3a34', 'track', x, 1.08, 2.04),
          ),
        ]
      : [
          // sloped glacis, rounded transmission cover, bogie brackets
          P(
            prof(
              [
                [-2.2, 0.55],
                [-1.9, 0.38],
                [1.75, 0.38],
                [2.32, 0.82],
                [1.35, 1.42],
                [-1.95, 1.42],
                [-2.3, 1.1],
              ],
              1.72,
              0.05,
            ),
            c.t,
            'paint',
          ),
          P(
            prof(
              [
                [-2.25, 1.02],
                [2.1, 1.02],
                [1.35, 1.44],
                [-1.98, 1.44],
              ],
              2.75,
              0.04,
            ),
            c.t,
            'paint',
          ),
          P(cyl(0.34, 0.34, 1.7, 16), c.t2, 'paint', 0, 0.74, 1.98, 0, 0, 1.571),
          ...[-0.5, -0.25, 0, 0.25, 0.5].map((x) =>
            P(rbox(0.23, 0.09, 0.32, 0.02), '#3d3a34', 'track', x, 0.98, 2.1, -0.95, 0, 0),
          ),
          ...on(star(0.27), 0, 1.3, 1.72, -1.07),
        ]),
    P(rbox(1.35, 0.1, 1, 0.04), c.t2, 'paint', 0, 1.47, -1.45),
    ...[0, 1, 2, 3, 4, 5].map((i) =>
      P(box(1.2, 0.05, 0.07), '#2c2a25', 'paint', 0, 1.53, -1.85 + i * 0.16),
    ),
    P(rbox(0.55, 0.34, 0.3, 0.08), c.t2, 'paint', -0.45, 1.34, 1.42, -0.5, 0, 0),
    P(ball(0.15, 10, 8), c.t2, 'paint', 0.5, 1.22, 1.72),
    P(cyl(0.03, 0.03, 0.5, 6), K, 'steel', 0.5, 1.24, 1.98, 1.571, 0, 0),
    ...[-0.95, 0.95].map((x) =>
      P(cyl(0.09, 0.09, 0.1, 10), '#d8d3bd', 'glass', x, 1.35, de ? 1.72 : 1.6, 1.571, 0, 0),
    ),
    P(rbox(0.8, 0.34, 0.5, 0.04), '#75653e', 'wood', -0.75, 1.64, -1.95),
    P(caps(0.13, 1.1, 8), '#6d6a4a', 'canvas', 0.5, 1.62, -2.05, 0, 0, 1.571),
    P(rbox(0.24, 0.36, 0.16, 0.03), c.t2, 'paint', 1.25, 1.62, -0.9),
    P(rbox(0.24, 0.36, 0.16, 0.03), c.t2, 'paint', 1.25, 1.62, -1.12),
    P(cyl(0.07, 0.07, 0.8, 8), '#4a3a30', 'rust', -0.9, 1.15, -2.35, 1.571, 0, 0),
    P(cyl(0.025, 0.025, 2.6, 6), '#5a5a55', 'steel', -1.2, 1.5, 0.1, 1.571, 0, 0),
    P(box(0.09, 0.03, 1.5), '#6b4a2c', 'wood', 1.15, 1.47, 0.6),
  ];
  for (const sd of [-1, 1]) {
    hull.push(P(rbox(0.62, 0.06, 4.55, 0.02), c.t2, 'paint', sd * 1.18, 1.08, -0.05));
    for (const z of [-1, 0.1, 1.1])
      hull.push(P(cyl(0.1, 0.1, 0.26, 10), '#3a362f', 'rubber', sd * 1.18, 0.87, z, 0, 0, 1.571));
    if (!de)
      for (const z of [-1.12, 0, 1.12])
        hull.push(
          P(rbox(0.14, 0.34, 0.5, 0.05), c.t2, 'paint', sd * 1.42, 0.72, z),
          P(rbox(0.1, 0.12, 0.84, 0.03), c.t2, 'paint', sd * 1.43, 0.52, z),
        );
    // one skirt plate is gone on the right side
    else {
      for (let i = 0; i < 5; i++)
        if (sd < 0 || i !== 3)
          hull.push(
            P(
              rbox(0.05, 0.56, 0.82, 0.01),
              i % 2 ? c.t2 : c.t,
              'paint',
              sd * 1.55,
              0.88,
              -1.72 + i * 0.86,
              0,
              0,
              sd * 0.03,
            ),
          );
      hull.push(...on(cross(0.44), sd * 1.59, 0.9, 0, 0, (sd * Math.PI) / 2));
    }
  }
  const turret = [
    P(cyl(0.95, 0.98, 0.14, 22), '#33312b', 'paint', 0, 1.47, 0),
    P(cyl(0.012, 0.02, 2.3, 5), '#222', 'steel', 0.78, 3.1, -1, 0.08, 0, -0.06),
    P(cyl(0.27, 0.27, 0.07, 14), c.t2, 'paint', 0.42, 2.2, -0.3),
  ];
  if (de) {
    // angular turret, tall cupola and spaced armour around the sides and back
    turret.push(
      P(
        prof(
          [
            [-1.15, 0],
            [0.75, 0],
            [1, 0.3],
            [0.7, 0.68],
            [-1.05, 0.68],
            [-1.35, 0.3],
          ],
          1.85,
          0.07,
        ),
        c.t,
        'paint',
        0,
        1.52,
        0,
      ),
      P(rbox(1.35, 0.48, 0.75, 0.1), c.t, 'paint', 0, 1.88, -1.15),
      P(rbox(0.66, 0.5, 0.34, 0.06), c.t2, 'paint', 0, 1.82, 1.02),
      P(cyl(0.3, 0.34, 0.36, 16), c.t2, 'paint', -0.3, 2.36, -0.55),
      P(cyl(0.27, 0.27, 0.07, 16), c.t, 'paint', -0.3, 2.57, -0.55),
      P(rbox(2.3, 0.56, 0.05, 0.01), c.t2, 'paint', 0, 1.86, -1.66),
      P(box(2.3, 0.1, 0.07), b, 'paint', 0, 2.17, -1.66),
      ...on(cross(0.42), 0, 1.86, -1.69, 0, Math.PI),
    );
    for (const sd of [-1, 1])
      turret.push(
        P(rbox(0.05, 0.56, 1.5, 0.01), c.t2, 'paint', sd * 1.14, 1.86, -0.9),
        P(box(0.07, 0.1, 1.5), b, 'paint', sd * 1.14, 2.17, -0.9),
        ...on(cross(0.46), sd * 1.18, 1.86, -0.8, 0, (sd * Math.PI) / 2),
      );
    for (let k = 0; k < 14; k++)
      turret.push(
        P(
          ball(0.03, 5, 4),
          c.t2,
          'paint',
          (k % 2 ? 1 : -1) * 0.95,
          1.66 + (k > 6 ? 0.42 : 0),
          -1 + (k % 7) * 0.26,
        ),
      );
  } else {
    // cast, rounded turret with a star on the roof and both sides
    turret.push(
      P(
        lathe(
          [
            [1.08, 0],
            [1.14, 0.1],
            [1.1, 0.32],
            [0.95, 0.55],
            [0.7, 0.68],
            [0.001, 0.72],
          ],
          22,
        ),
        c.t,
        'paint',
        0,
        1.5,
        -0.05,
        0,
        0,
        0,
        0.95,
        1,
        1.12,
      ),
      P(rbox(1.15, 0.48, 0.75, 0.1), c.t, 'paint', 0, 1.88, -1.15),
      P(rbox(0.95, 0.52, 0.34, 0.16), c.t2, 'paint', 0, 1.82, 1.02),
      P(cyl(0.36, 0.4, 0.24, 16), c.t2, 'paint', -0.36, 2.24, -0.32),
      P(cyl(0.33, 0.33, 0.07, 16), c.t, 'paint', -0.36, 2.4, -0.32),
      ...[0, 1, 2, 3, 4, 5].map((k) =>
        P(
          box(0.14, 0.08, 0.04),
          '#11181a',
          'glass',
          -0.36 + Math.sin(k * 1.047) * 0.385,
          2.27,
          -0.32 + Math.cos(k * 1.047) * 0.385,
          0,
          k * 1.047,
          0,
        ),
      ),
      P(rbox(0.8, 0.1, 0.06, 0.02), b, 'paint', 0, 2.05, -1.54),
      ...on(star(0.3), 0.12, 2.235, 0.42, -Math.PI / 2),
      P(cyl(0.03, 0.03, 0.8, 6), K, 'steel', 0.05, 2.5, 0.15, 1.571, 0, 0),
      P(rbox(0.1, 0.13, 0.36, 0.03), '#2f302e', 'steel', 0.05, 2.48, -0.28),
      P(cyl(0.025, 0.025, 0.3, 6), '#333', 'steel', 0.05, 2.34, -0.2),
    );
    for (const sd of [-1, 1])
      turret.push(
        P(rbox(0.05, 0.3, 0.55, 0.02), b, 'paint', sd * 0.6, 1.9, -1.2),
        ...on(star(0.25), sd * 1.075, 1.82, 0, 0, (sd * Math.PI) / 2, sd * 0.12),
      );
  }
  turret.push(P(rbox(1.25, 0.32, 0.42, 0.05), '#6d6a4a', 'canvas', 0, 1.86, de ? -1.9 : -1.72));
  // short 75 mm gun, or the long one with a muzzle brake
  const gun = de
    ? [
        P(cyl(0.07, 0.09, 2.5, 12), c.t, 'paint', 0, 1.85, 2.55, 1.571, 0, 0),
        ...[3.82, 4.04].map((z) =>
          P(cyl(0.13, 0.13, 0.12, 12), '#33332f', 'steel', 0, 1.85, z, 1.571, 0, 0),
        ),
        P(cyl(0.085, 0.085, 0.14, 12), '#1a1a18', 'rubber', 0, 1.85, 3.93, 1.571, 0, 0),
      ]
    : [
        P(cyl(0.09, 0.11, 1.8, 12), c.t, 'paint', 0, 1.85, 2.3, 1.571, 0, 0),
        P(cyl(0.125, 0.125, 0.2, 12), '#33332f', 'steel', 0, 1.85, 3.24, 1.571, 0, 0),
        P(cyl(0.08, 0.08, 0.04, 12), '#1a1a18', 'rubber', 0, 1.85, 3.35, 1.571, 0, 0),
      ];
  return {
    hull: merge(hull, { ao: 0.8 }),
    turret: merge(turret),
    barrel: merge([P(cyl(0.12, 0.16, 0.5, 12), c.t2, 'paint', 0, 1.84, 1.3, 1.571, 0, 0), ...gun]),
    wheel: merge(
      [
        P(cyl(0.33, 0.33, 0.3, 18), '#2a2622', 'rubber', 0, 0, 0, 0, 0, 1.571),
        ...[-1, 1].flatMap((sd) => [
          P(
            lathe(
              [
                [0.001, 0.19],
                [0.09, 0.19],
                [0.12, 0.15],
                [0.25, 0.12],
                [0.27, 0.16],
                [0.27, 0],
              ],
              14,
            ),
            c.t2,
            'paint',
            0,
            0,
            0,
            0,
            0,
            -sd * 1.571,
          ),
          ...[0, 1, 2, 3, 4].map((k) =>
            P(
              box(0.05, 0.07, 0.1),
              '#1c1a17',
              'rubber',
              sd * 0.14,
              Math.cos(k * 1.2566) * 0.18,
              Math.sin(k * 1.2566) * 0.18,
              k * 1.2566,
            ),
          ),
        ]),
      ].map((p) => ({ ...p, ao: 0.75 })),
    ),
  };
}
// Side 0 is the player's team, side 1 the other
const teamsOf = (t: Team) => [t, t === 'germany' ? 'america' : 'germany'] satisfies Team[];
const kits = (t: Team) =>
  teamsOf(t).map((team, s) => ({
    ...manKit(team, s),
    ...tankKit(team, s),
  }));
const supplyParts = supplyModels(modelKit);
const nestParts = nestModels(modelKit);
const dropParts = dropModels(modelKit);
function withSeed<Model>(seed: number, build: () => Model) {
  const seedOfTheArmy = reseed(seed);
  const model = build();
  reseed(seedOfTheArmy);
  return model;
}
const supplyKits = (t: Team) =>
  withSeed(SCATTER_SEED.supply, () =>
    teamsOf(t).map((team, side) => ({
      truck: merge(supplyParts.truck(team, side, LOOK[team]), { ao: 0.7 }),
      crate: merge(supplyParts.crate(team, side, LOOK[team]), { ao: 0.4 }),
      garrison: merge(supplyParts.garrison(team, side, LOOK[team]), { ao: 0.6 }),
      flag: merge(supplyParts.flag(team, side)),
    })),
  );
const nestKits = (t: Team) =>
  withSeed(SCATTER_SEED.nests, () =>
    teamsOf(t).map((team, side) => ({
      intact: merge(nestParts.intact(team, side), { ao: 0.7 }),
      ruined: merge(nestParts.ruined(team), { ao: 0.5 }),
    })),
  );
const dropKits = (t: Team) =>
  withSeed(SCATTER_SEED.drops, () =>
    teamsOf(t).map((team, side) => ({
      parachute: merge(dropParts.parachute(side)),
      aircraft: merge(dropParts.aircraft(team, side)),
    })),
  );
let worn = app.team;
const KIT = kits(worn);
const hullG = KIT.map((k) => k.hull);
const turG = KIT.map((k) => k.turret);
const barG = KIT.map((k) => k.barrel);
const MOST_CORPSES = 44;
const MOST_NESTS = Math.max(...field.nests.map((places) => places.length));
const CREW_PER_NEST = 2;
const MEN = C.popMax * U.inf.men + MOST_CORPSES + MOST_NESTS * CREW_PER_NEST;
const men = (part: 'body' | 'head' | 'arm' | 'fore' | 'thigh' | 'shin', n = 1) =>
  KIT.map((k) => inst(k[part], VS, MEN * n));
const manI = {
  body: men('body'),
  head: men('head'),
  arm: men('arm', 2),
  fore: men('fore', 2),
  thigh: men('thigh', 2),
  shin: men('shin', 2),
};
const rifleI = inst(rifleG, VS, MEN * 2);
const MOST_SQUADS = C.popMax * 2;
const MOST_GUNS = MOST_SQUADS + field.nests.flat().length;
const mgI = inst(mgG, VS, MOST_GUNS);
const triI = inst(triG, VS, MOST_GUNS);
const MOST_WRECKS = 4;
const TANKS = MOST_SQUADS + MOST_WRECKS;
const linkI = inst(linkG, VT, TANKS * 76);
const wheelI = KIT.map((k) => inst(k.wheel, VS, TANKS * 14));
const SUPPLY_KIT = supplyKits(worn);
const TRUCKS_AND_WRECKS = 4;
const MOST_WHEELS = 6;
const truckI = SUPPLY_KIT.map(({ truck }) => inst(truck, VT, TRUCKS_AND_WRECKS));
const crateI = SUPPLY_KIT.map(({ crate }) => inst(crate, VS, field.sectors.length + 1));
const MOST_GARRISONS_AND_RUBBLE = field.sectors.length * 2;
const garrisonI = SUPPLY_KIT.map(({ garrison }) => inst(garrison, VS, MOST_GARRISONS_AND_RUBBLE));
const garrisonFlagI = SUPPLY_KIT.map(({ flag }) => inst(flag, VS, field.sectors.length));
const truckWheelI = inst(
  withSeed(SCATTER_SEED.supply, () => merge(supplyParts.wheel())),
  VS,
  2 * TRUCKS_AND_WRECKS * MOST_WHEELS,
);
const NEST_KIT = nestKits(worn);
const nestI = NEST_KIT.map(({ intact }) => inst(intact, VM, MOST_NESTS));
const ruinedNestI = NEST_KIT.map(({ ruined }) => inst(ruined, VM, MOST_NESTS));
const DROP_KIT = dropKits(worn);
const MOST_PARACHUTES = 4;
const parachuteI = DROP_KIT.map(({ parachute }) => inst(parachute, VS, MOST_PARACHUTES));
const aircraftI = DROP_KIT.map(({ aircraft }) => inst(aircraft, VS, 1));
const WRECK = uber({ mud: 1, rim: 0.02 });
WRECK.color.setRGB(0.13, 0.11, 0.1);
// Swap the models of both sides. Instanced meshes take the new geometry at once, tanks from their next build
function dress(t: Team) {
  if (t === worn) return;
  worn = t;
  const swap = (m: T.InstancedMesh, g: T.BufferGeometry) => {
    m.geometry.dispose();
    m.geometry = g;
  };
  supplyKits(t).forEach(({ truck, crate, garrison, flag }, side) => {
    swap(garrisonI[side], garrison);
    swap(garrisonFlagI[side], flag);
    swap(truckI[side], truck);
    swap(crateI[side], crate);
  });
  dropKits(t).forEach(({ parachute, aircraft }, side) => {
    swap(parachuteI[side], parachute);
    swap(aircraftI[side], aircraft);
  });
  nestKits(t).forEach(({ intact, ruined }, side) => {
    swap(nestI[side], intact);
    swap(ruinedNestI[side], ruined);
  });
  kits(t).forEach((k, s) => {
    for (const p of Object.keys(manI) as (keyof typeof manI)[]) swap(manI[p][s], k[p]);
    swap(wheelI[s], k.wheel);
    for (const [list, g] of [
      [hullG, k.hull],
      [turG, k.turret],
      [barG, k.barrel],
    ] as const) {
      list[s].dispose();
      list[s] = g;
    }
  });
}
const debI = inst(merge([P(rock(1, 2, 1), '#5a4630', 'soil')]), VM, 160);
const traI = inst(box(0.05, 0.05, 1), new T.MeshBasicMaterial({ color: 0xffffff }), 90, false);
const nadeI = inst(
  merge([
    P(ball(0.12, 10, 8), '#39402c', 'paint', 0, 0, 0, 0, 0, 0, 1, 1.35, 1),
    P(cyl(0.04, 0.05, 0.12, 8), '#777', 'steel', 0, 0.19, 0),
  ]),
  VS,
  16,
);
traI.receiveShadow = false;
traI.material.color.setRGB(14, 7.5, 2.2);
// fog of war (applied in the final composite)
const fogC = document.createElement('canvas');
fogC.width = width;
fogC.height = depth;
const fg = fogC.getContext('2d')!;
const fogT = new T.CanvasTexture(fogC);
function fogPaint() {
  if (app.mode === 'menu') return;
  fg.fillStyle = '#fff';
  fg.fillRect(0, 0, width, depth);
  const eye = (x: number, z: number, r: number) => {
    const u = x + halfWidth;
    const v = z + halfDepth;
    const k = fg.createRadialGradient(u, v, r * 0.7, u, v, r);
    k.addColorStop(0, '#000');
    k.addColorStop(1, '#0000');
    fg.fillStyle = k;
    fg.beginPath();
    fg.arc(u, v, r, 0, TAU);
    fg.fill();
  };
  for (const u of app.G.units) if (!u.s) eye(u.x, u.z, U[u.k].see);
  const [truck] = app.G.trucks;
  if (Sim.isOnTheRoad(truck)) eye(truck.x, truck.z, C.truck.see);
  eye(southHq.x, southHq.z, 22);
  for (const nest of Sim.nestsOf(app.G, 0)) eye(nest.x, nest.z, C.nest.see);
  fogT.needsUpdate = true;
}

// --- teams ---
// The scenery is built once with the beach to the south (z+), where America starts. For Germany it is turned half around, so the enemy comes from the beach.
// Obstacles and cover are point symmetric, so the turned models still stand where the sim has them. The sim never learns about teams
function turn(f: number) {
  if (UU.uTurn.value === f) return;
  UU.uTurn.value = f;
  // The ground and water shaders take the vertex position as the world position, so their geometry turns, not the object
  groundSurface.rotateY(Math.PI);
  for (const strip of groundM.children as T.Mesh[]) {
    const { min, max } = strip.geometry.boundingBox!;
    [min.x, max.x] = [-max.x, -min.x];
    [min.z, max.z] = [-max.z, -min.z];
  }
  waterM.geometry.rotateY(Math.PI);
  for (const g of [propG, plantG, grassI]) g.rotation.y = f > 0 ? 0 : Math.PI;
  flags.forEach((cl, i) => {
    cl.parent!.position.y = hAt(strongpoints[i].x, strongpoints[i].z);
  });
}
// Call with no tanks on the field: their meshes keep the geometry they were built with
function setTeam(t: Team) {
  app.team = t;
  turn(t === 'germany' ? -1 : 1);
  dress(t);
}
setTeam(app.team);

export {
  burningBunkers,
  setTeam,
  propG,
  plantG,
  flagG,
  troopG,
  tankG,
  grassI,
  waterM,
  aimView,
  cullGround,
  isInView,
  waterPatches,
  eachWaterPatchInView,
  groundM,
  fogT,
  hAt,
  foot,
  riseAt,
  WRECK,
  LIMB,
  MEN,
  MOST_CORPSES,
  MOST_GUNS,
  MOST_SQUADS,
  manI,
  rifleI,
  triI,
  TANKS,
  linkI,
  wheelI,
  TRUCKS_AND_WRECKS,
  truckI,
  crateI,
  garrisonI,
  garrisonFlagI,
  truckWheelI,
  nestI,
  ruinedNestI,
  parachuteI,
  aircraftI,
  teamsOf,
  trackPath,
  barG,
  hullG,
  VT,
  turG,
  mgI,
  debI,
  traI,
  nadeI,
  flags,
  fogPaint,
};
export type { ModelKit, Part, SceneryKit };
