import * as T from 'three';
import { Sim } from '../sim.ts';
import type { Nest } from '../sim.ts';
import { clamp, wrap } from './core.ts';
import { app } from './state.ts';
import { foot, isInView, nestI, ruinedNestI } from './world.ts';
import { gun, march, pose, recruit, tripod } from './soldier.ts';
import type { Soldier } from './soldier.ts';

interface NestView {
  heading: number;
  crew: Soldier[];
}
const REACH_WITH_SHADOW_METRES = 6;
const MODEL_SCALE = 1.15;
const GUN_SCALE = 1.3;
const GUN_AHEAD_METRES = 0.4;
const GUN_ON_STAND_METRES = 0.3;
const GRIP_HEIGHT = 0.83;
const GUNNER_BEHIND_GUN_METRES = 0.92;
const LOADER_BESIDE_METRES = 0.8;
const TURNS_PER_SECOND = 5;
const RECOIL_SECONDS = 0.12;
const RECOIL_METRES = 0.045;
const STEEPEST_AIM = 0.3;
const RUNNING_SPEED = 7.4;

const nestViews = new Map<number, NestView>();
const place = new T.Object3D();
const stand = new T.Matrix4();
const barrel = new T.Matrix4();
const grip = new T.Vector3();

function standModels() {
  const drawn = [
    [0, 0],
    [0, 0],
  ];
  for (const { s, x, z, hp } of app.G.nests) {
    const y = foot(x, z);
    if (app.mode === 'menu' || !isInView(x, y, z, REACH_WITH_SHADOW_METRES)) continue;
    const isRuined = hp <= 0;
    const mesh = (isRuined ? ruinedNestI : nestI)[s];
    place.position.set(x, y, z);
    place.rotation.set(0, Sim.homeFace(s), 0);
    place.scale.setScalar(MODEL_SCALE);
    place.updateMatrix();
    mesh.setMatrixAt(drawn[+isRuined][s]++, place.matrix);
  }
  [nestI, ruinedNestI].forEach((meshes, ruined) =>
    meshes.forEach((mesh, side) => {
      mesh.count = drawn[ruined][side];
      if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
    }),
  );
}
function viewOf({ id, s, x, z }: Nest) {
  let known = nestViews.get(id);
  if (!known) {
    const heading = Sim.homeFace(s);
    known = { heading, crew: [0, 1].map((i) => recruit(i, x, z, heading)) };
    nestViews.set(id, known);
  }
  return known;
}
function manNest(nest: Nest, dt: number, now: number) {
  const { x, z, s, tgt, fire } = nest;
  const ground = foot(x, z);
  const view = viewOf(nest);
  const enemy = tgt ? Sim.target(app.G, tgt) : undefined;
  const front = Sim.homeFace(s);
  const wanted = enemy ? Sim.ang(nest, enemy) : front;
  view.heading = wrap(
    view.heading + wrap(wanted - view.heading) * (1 - Math.exp(-TURNS_PER_SECOND * dt)),
  );
  const { heading, crew } = view;
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const metres = enemy ? Sim.D(nest, enemy) : 1;
  const pitch = enemy
    ? clamp((foot(enemy.x, enemy.z) - ground) / metres, -STEEPEST_AIM, STEEPEST_AIM)
    : 0;
  const recoil = RECOIL_METRES * clamp(1 - (app.G.t - fire) / RECOIL_SECONDS, 0, 1);
  const gunX = x + Math.sin(front) * GUN_AHEAD_METRES;
  const gunZ = z + Math.cos(front) * GUN_AHEAD_METRES;
  place.scale.setScalar(GUN_SCALE);
  place.rotation.set(0, front, 0, 'YXZ');
  place.position.set(gunX, ground + GUN_ON_STAND_METRES, gunZ);
  place.updateMatrix();
  stand.copy(place.matrix);
  place.rotation.set(-pitch, heading, 0, 'YXZ');
  place.position.set(
    gunX - sin * recoil,
    ground + GUN_ON_STAND_METRES + GRIP_HEIGHT,
    gunZ - cos * recoil,
  );
  place.updateMatrix();
  barrel.copy(place.matrix);
  grip.set(0, -0.04, -0.44).applyMatrix4(barrel);
  gun(barrel, barrel, 1);
  tripod(stand, stand, 1);
  crew.forEach((man, i) => {
    const isGunner = i === 0;
    const beside = isGunner ? 0 : LOADER_BESIDE_METRES;
    march(
      man,
      {
        tx: gunX - sin * GUNNER_BEHIND_GUN_METRES + cos * beside,
        tz: gunZ - cos * GUNNER_BEHIND_GUN_METRES - sin * beside,
        ux: 0,
        uz: 0,
        max: RUNNING_SPEED,
        face: heading,
        aim: isGunner ? heading : null,
        hip: false,
        kneel: true,
        hide: false,
        prone: false,
      },
      dt,
    );
    pose(man, s, now, isGunner ? 'crew' : 'rifle', pitch, isGunner ? grip : null);
  });
}
function drawNests(dt: number, now: number) {
  standModels();
  if (app.mode === 'menu') return;
  for (const nest of app.G.nests) {
    const { x, z, hp } = nest;
    if (hp > 0 && isInView(x, foot(x, z), z, REACH_WITH_SHADOW_METRES)) manNest(nest, dt, now);
  }
}
function takeCrew(id: number) {
  const crew = nestViews.get(id)?.crew ?? [];
  nestViews.delete(id);
  return crew;
}
const forgetNests = () => nestViews.clear();

export { drawNests, forgetNests, takeCrew };
