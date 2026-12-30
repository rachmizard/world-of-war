import * as T from 'three';
import { $, V, cam, cam3, clamp, field, lerp, ren, stageState, sun } from './core.ts';
import { app } from './state.ts';
import { SUN, WY } from './materials.ts';
import { hAt, riseAt } from './world.ts';
import { q, resize } from './pipeline.ts';
import { j2 } from './fx.ts';

// --- camera ---
const ov = $<HTMLCanvasElement>('ov');
const g2 = ov.getContext('2d')!;
const RC = new T.Raycaster();
const NDC = new T.Vector2();
const PL = new T.Plane(new T.Vector3(0, 1, 0), 0);
const HIGHEST_GROUND = 14;
const RAY_STEP = 0.5;
const RAY_HALVINGS = 8;
const covered = { right: 0, bottom: 0 };
let vw = 1;
let vh = 1;
let dpr = 1;
function size() {
  vw = ov.clientWidth || 1;
  vh = ov.clientHeight || 1;
  dpr = Math.min(2, devicePixelRatio || 1);
  const p = Math.min(devicePixelRatio || 1, q.pr) * app.qual;
  const s = stageState.getState();
  s.setDpr(p);
  s.setSize(vw, vh);
  resize(ren.domElement.width, ren.domElement.height);
  ov.width = vw * dpr;
  ov.height = vh * dpr;
  cam3.aspect = vw / vh;
  cam3.fov = vw < vh ? 58 : 44;
  cam3.updateProjectionMatrix();
}
// The tilt follows the zoom: LOW and close to the soldiers when zoomed in, HIGH and easy to read when zoomed out. Angles below the horizon
const RAD = Math.PI / 180;
const HMIN = 16;
const HMAX = 78;
const LOW = 40;
const HIGH = 55;
const FAR = 64; // FAR: metres past the centre that still get shadows
const tilt = (h: number) => lerp(LOW, HIGH, (h - HMIN) / (HMAX - HMIN)) * RAD;
const SX = new T.Vector3(SUN.z, 0, -SUN.x).normalize();
const SY = new T.Vector3().crossVectors(SUN, SX).normalize();
interface Shot {
  eye: T.Vector3Tuple;
  target: T.Vector3Tuple;
  fov: number;
  shift: [number, number];
  reach: number;
}
const film: { shot: Shot | null } = { shot: null };
function aimSun(x: number, z: number, extent: number) {
  const shadowCamera = sun.shadow.camera;
  if (shadowCamera.right !== extent) {
    shadowCamera.left = -extent;
    shadowCamera.bottom = -extent;
    shadowCamera.right = extent;
    shadowCamera.top = extent;
    shadowCamera.updateProjectionMatrix();
    sun.shadow.radius = 1 / (2 * extent);
    sun.shadow.normalBias = 0.03 + extent * 0.0006;
  }
  const texel = (2 * extent) / q.sh;
  const snap = (v: number) => Math.round(v / texel) * texel;
  V.set(x, 0, z);
  const u = snap(V.dot(SX));
  const w = snap(V.dot(SY));
  V.set(0, 0, 0).addScaledVector(SX, u).addScaledVector(SY, w);
  V.addScaledVector(SUN, -V.y / SUN.y);
  sun.target.position.copy(V);
  sun.position.copy(V).addScaledVector(SUN, 90);
  sun.target.updateMatrixWorld();
  sun.updateMatrixWorld();
}
function lookThrough({ eye, target, fov, shift, reach }: Shot) {
  cam3.position.set(...eye);
  Object.assign(cam3.userData, { tx: target[0], ty: target[1], tz: target[2] });
  cam3.fov = fov;
  cam3.setViewOffset(vw, vh, shift[0] * vw, shift[1] * vh, vw, vh);
  cam3.lookAt(...target);
  cam3.updateMatrixWorld();
  cam3.matrixWorldInverse.copy(cam3.matrixWorld).invert();
  aimSun(target[0], target[2], reach);
}
function fitBattle() {
  const [dock, rail] = ['dock', 'rail'].map((id) => $(id).getBoundingClientRect());
  const { clientWidth, clientHeight } = document.body;
  const isFloating = dock.bottom < clientHeight - 1;
  document.body.style.setProperty('--dk', `${isFloating ? 0 : dock.height}px`);
  covered.right = rail.width && clientWidth - rail.left;
  covered.bottom = isFloating && dock.height ? clientHeight - dock.top : 0;
}
function releaseBattle() {
  document.body.style.removeProperty('--dk');
  covered.right = 0;
  covered.bottom = 0;
}
function centreOnOpenField() {
  const { right, bottom } = covered;
  const shifted = cam3.view?.enabled ? cam3.view : null;
  if (!right && !bottom) {
    if (shifted) cam3.clearViewOffset();
    return;
  }
  const isCurrent =
    shifted?.fullWidth === vw &&
    shifted.fullHeight === vh &&
    shifted.offsetX === right / 2 &&
    shifted.offsetY === bottom / 2;
  if (!isCurrent) cam3.setViewOffset(vw, vh, right / 2, bottom / 2, vw, vh);
}
function look() {
  if (film.shot) {
    lookThrough(film.shot);
    return;
  }
  centreOnOpenField();
  cam.h = clamp(cam.h, HMIN, HMAX);
  cam.x = clamp(cam.x, 4 - field.halfWidth, field.halfWidth - 4);
  cam.z = clamp(cam.z, 6 - field.halfDepth, field.halfDepth - 6);
  const j = app.shake * 0.5;
  const a = j2();
  const b = j2();
  const { h } = cam;
  const p = tilt(h);
  const back = h / Math.tan(p);
  const rise = riseAt(cam.z);
  cam3.position.set(cam.x + a * j, rise + h + b * j, cam.z + back);
  cam3.userData.ty = rise;
  cam3.userData.tx = cam.x + a * j;
  cam3.userData.tz = cam.z;
  cam3.lookAt(cam.x + a * j, rise, cam.z);
  cam3.updateMatrixWorld();
  cam3.matrixWorldInverse.copy(cam3.matrixWorld).invert();
  // shadows cover the ground in view: a trapezoid from the bottom edge (n) to the top edge (f) of the screen, measured across the sun.
  // Size and position are snapped, so shadows do not shimmer
  const v = (cam3.fov / 2) * RAD;
  const belowCentre = Math.atan(Math.tan(v) * (1 + covered.bottom / vh));
  const aboveCentre = Math.atan(Math.tan(v) * (1 - covered.bottom / vh));
  const widened = cam3.aspect * (1 + covered.right / vw);
  const n = back - h / Math.tan(p + belowCentre);
  const f = Math.min(h / Math.tan(p - aboveCentre) - back, FAR);
  const wide = (d: number) => (h * Math.sin(p) + (back + d) * Math.cos(p)) * Math.tan(v) * widened;
  const wn = wide(-n);
  const wf = wide(f);
  const span = (axis: T.Vector3): [number, number] => {
    const c = [
      [wn, n],
      [-wn, n],
      [wf, -f],
      [-wf, -f],
    ].map(([x, z]) => x * axis.x + z * axis.z);
    const lo = Math.min(...c);
    const hi = Math.max(...c);
    return [(lo + hi) / 2, (hi - lo) / 2];
  };
  const [cu, eu] = span(SX);
  const [cw, ew] = span(SY);
  const e = Math.ceil(clamp(Math.max(eu, ew), 28, 74) / 6) * 6;
  const s = sun.shadow.camera;
  if (s.right !== e) {
    s.left = -e;
    s.bottom = -e;
    s.right = e;
    s.top = e;
    s.updateProjectionMatrix();
    sun.shadow.radius = 1 / (2 * e);
    sun.shadow.normalBias = 0.03 + e * 0.0006;
  }
  const t = (2 * e) / q.sh;
  const snap = (x: number) => Math.round(x / t) * t;
  V.set(cam.x, rise, cam.z);
  const u = V.dot(SX) + cu;
  const w = V.dot(SY) + cw;
  V.set(0, 0, 0).addScaledVector(SX, snap(u)).addScaledVector(SY, snap(w));
  V.addScaledVector(SUN, -V.y / SUN.y);
  sun.target.position.copy(V);
  sun.position.copy(V).addScaledVector(SUN, 90);
  sun.target.updateMatrixWorld();
  sun.updateMatrixWorld();
}
const scr = (x: number, y: number, z: number): [number, number] => {
  V.set(x, y + hAt(x, z), z).applyMatrix4(cam3.matrixWorldInverse);
  V.z = Math.min(V.z, -cam3.near);
  V.applyMatrix4(cam3.projectionMatrix);
  return [((V.x + 1) / 2) * vw, ((1 - V.y) / 2) * vh];
};
interface GroundSpot {
  x: number;
  y: number;
  z: number;
}
const rayThrough = (x: number, y: number) => {
  RC.setFromCamera(NDC.set((x / vw) * 2 - 1, 1 - (y / vh) * 2), cam3);
  return RC.ray;
};
const surfaceAt = (x: number, z: number) => Math.max(hAt(x, z), WY);
function ground(x: number, y: number): GroundSpot | null {
  const { origin, direction } = rayThrough(x, y);
  if (direction.y >= 0) return null;
  const isUnderground = (metres: number) => {
    V.copy(direction).multiplyScalar(metres).add(origin);
    return V.y <= surfaceAt(V.x, V.z);
  };
  const deepest = (WY - origin.y) / direction.y;
  let above = Math.max(0, (HIGHEST_GROUND - origin.y) / direction.y);
  let below = above;
  while (below < deepest && !isUnderground(below)) {
    above = below;
    below += RAY_STEP;
  }
  for (let i = 0; i < RAY_HALVINGS; i++) {
    const middle = (above + below) / 2;
    if (isUnderground(middle)) below = middle;
    else above = middle;
  }
  V.copy(direction).multiplyScalar(below).add(origin);
  return { x: V.x, y: V.y, z: V.z };
}
function atHeight(x: number, y: number, height: number) {
  PL.constant = -height;
  return rayThrough(x, y).intersectPlane(PL, V) ? { x: V.x, z: V.z } : null;
}

export {
  covered,
  film,
  fitBattle,
  releaseBattle,
  g2,
  scr,
  dpr,
  vw,
  vh,
  ground,
  atHeight,
  ov,
  look,
  size,
};
export type { GroundSpot, Shot };
