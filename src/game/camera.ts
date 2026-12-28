import * as T from 'three';
import { $, V, cam, cam3, clamp, lerp, ren, stageState, sun } from './core.ts';
import { app } from './state.ts';
import { SUN } from './materials.ts';
import { hAt } from './world.ts';
import { q, resize } from './pipeline.ts';
import { j2 } from './fx.ts';

// --- camera ---
const ov = $<HTMLCanvasElement>('ov'),
  g2 = ov.getContext('2d')!,
  RC = new T.Raycaster(),
  NDC = new T.Vector2(),
  PL = new T.Plane(new T.Vector3(0, 1, 0), 0);
let vw = 1,
  vh = 1,
  dpr = 1;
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
const RAD = Math.PI / 180,
  HMIN = 16,
  HMAX = 78,
  LOW = 40,
  HIGH = 55,
  FAR = 64; // FAR: metres past the centre that still get shadows
const tilt = (h: number) => lerp(LOW, HIGH, (h - HMIN) / (HMAX - HMIN)) * RAD;
const SX = new T.Vector3(SUN.z, 0, -SUN.x).normalize(),
  SY = new T.Vector3().crossVectors(SUN, SX).normalize();
function look() {
  cam.h = clamp(cam.h, HMIN, HMAX);
  cam.x = clamp(cam.x, -26, 26);
  cam.z = clamp(cam.z, -38, 38);
  const j = app.shake * 0.5,
    a = j2(),
    b = j2(),
    h = cam.h,
    p = tilt(h),
    back = h / Math.tan(p);
  cam3.position.set(cam.x + a * j, h + b * j, cam.z + back);
  cam3.userData.tx = cam.x + a * j;
  cam3.userData.tz = cam.z;
  cam3.lookAt(cam.x + a * j, 0, cam.z);
  cam3.updateMatrixWorld();
  cam3.matrixWorldInverse.copy(cam3.matrixWorld).invert();
  // shadows cover the ground in view: a trapezoid from the bottom edge (n) to the top edge (f) of the screen, measured across the sun.
  // Size and position are snapped, so shadows do not shimmer
  const v = (cam3.fov / 2) * RAD,
    n = back - h / Math.tan(p + v),
    f = Math.min(h / Math.tan(p - v) - back, FAR),
    wide = (d: number) => (h * Math.sin(p) + (back + d) * Math.cos(p)) * Math.tan(v) * cam3.aspect,
    wn = wide(-n),
    wf = wide(f);
  const span = (a: T.Vector3): [number, number] => {
      const c = [
          [wn, n],
          [-wn, n],
          [wf, -f],
          [-wf, -f],
        ].map(([x, z]) => x * a.x + z * a.z),
        lo = Math.min(...c),
        hi = Math.max(...c);
      return [(lo + hi) / 2, (hi - lo) / 2];
    },
    [cu, eu] = span(SX),
    [cw, ew] = span(SY);
  const e = Math.ceil(clamp(Math.max(eu, ew), 28, 74) / 6) * 6,
    s = sun.shadow.camera;
  if (s.right !== e) {
    s.left = s.bottom = -e;
    s.right = s.top = e;
    s.updateProjectionMatrix();
    sun.shadow.radius = 1 / (2 * e);
    sun.shadow.normalBias = 0.03 + e * 0.0006;
  }
  const t = (2 * e) / q.sh,
    snap = (x: number) => Math.round(x / t) * t;
  V.set(cam.x, 0, cam.z);
  const u = V.dot(SX) + cu,
    w = V.dot(SY) + cw;
  V.set(0, 0, 0).addScaledVector(SX, snap(u)).addScaledVector(SY, snap(w));
  V.addScaledVector(SUN, -V.y / SUN.y);
  sun.target.position.copy(V);
  sun.position.copy(V).addScaledVector(SUN, 90);
  sun.target.updateMatrixWorld();
  sun.updateMatrixWorld();
}
const scr = (x: number, y: number, z: number): [number, number] => {
  V.set(x, y + hAt(x, z), z).project(cam3);
  return [((V.x + 1) / 2) * vw, ((1 - V.y) / 2) * vh];
};
const ground = (x: number, y: number) => {
  RC.setFromCamera(NDC.set((x / vw) * 2 - 1, 1 - (y / vh) * 2), cam3);
  return RC.ray.intersectPlane(PL, V) ? { x: V.x, z: V.z } : null;
};

export { g2, scr, dpr, vw, vh, ground, ov, look, size };
