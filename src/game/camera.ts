import * as T from 'three';
import { $, V, cam, cam3, clamp, ren, stageState, sun } from './core.ts';
import { app } from './state.ts';
import { SUN } from './materials.ts';
import { hAt } from './world.ts';
import { q, resize } from './pipeline.ts';
import { j2 } from './fx.ts';

// --- camera ---
const ov = $<HTMLCanvasElement>('ov'), g2 = ov.getContext('2d')!, RC = new T.Raycaster(), NDC = new T.Vector2(), PL = new T.Plane(new T.Vector3(0, 1, 0), 0); let vw = 1, vh = 1, dpr = 1;
function size() { vw = ov.clientWidth || 1; vh = ov.clientHeight || 1; dpr = Math.min(2, devicePixelRatio || 1); const p = Math.min(devicePixelRatio || 1, q.pr) * app.qual; const s = stageState.getState(); s.setDpr(p); s.setSize(vw, vh); resize(ren.domElement.width, ren.domElement.height); ov.width = vw * dpr; ov.height = vh * dpr; cam3.aspect = vw / vh; cam3.fov = vw < vh ? 58 : 44; cam3.updateProjectionMatrix(); }
const SX = new T.Vector3(), SY = new T.Vector3();
function look() {
  cam.h = clamp(cam.h, 16, 78); cam.x = clamp(cam.x, -26, 26); cam.z = clamp(cam.z, -38, 38); const j = app.shake * .5, a = j2(), b = j2(); cam3.position.set(cam.x + a * j, cam.h + b * j, cam.z + cam.h * .74); cam3.userData.tx = cam.x + a * j; cam3.userData.tz = cam.z; cam3.lookAt(cam.x + a * j, 0, cam.z); cam3.updateMatrixWorld(); cam3.matrixWorldInverse.copy(cam3.matrixWorld).invert();
  // shadows follow the camera, snapped to the texel size so they do not shimmer
  const e = Math.ceil(clamp(cam.h * 1.12 + (vw > vh ? 8 : 0), 28, 74) / 6) * 6, s = sun.shadow.camera; if (s.right !== e) { s.left = s.bottom = -e; s.right = s.top = e; s.updateProjectionMatrix(); sun.shadow.radius = 1 / (2 * e); sun.shadow.normalBias = .03 + e * .0006; }
  const t = 2 * e / q.sh; SX.set(SUN.z, 0, -SUN.x).normalize(); SY.crossVectors(SUN, SX).normalize(); V.set(cam.x, 0, cam.z - cam.h * .12); const u = V.dot(SX), w = V.dot(SY); V.addScaledVector(SX, Math.round(u / t) * t - u).addScaledVector(SY, Math.round(w / t) * t - w); sun.target.position.copy(V); sun.position.copy(V).addScaledVector(SUN, 90); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
}
const scr = (x: number, y: number, z: number): [number, number] => { V.set(x, y + hAt(x, z), z).project(cam3); return [(V.x + 1) / 2 * vw, (1 - V.y) / 2 * vh]; };
const ground = (x: number, y: number) => { RC.setFromCamera(NDC.set(x / vw * 2 - 1, 1 - y / vh * 2), cam3); return RC.ray.intersectPlane(PL, V) ? { x: V.x, z: V.z } : null; };

export { g2, scr, dpr, vw, vh, ground, ov, look, size };
