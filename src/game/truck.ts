import * as T from 'three';
import { Sim } from '../sim.ts';
import type { Pos, Truck } from '../sim.ts';
import { TAU, clamp, hyp, lerp, wrap } from './core.ts';
import { app } from './state.ts';
import type { Team } from './state.ts';
import { cratesInTheAir } from './drop.ts';
import { AXLES, BED, TRACK_HALF_WIDTH, WHEEL_RADIUS } from './supplyModels.ts';
import {
  TRUCKS_AND_WRECKS,
  WRECK,
  crateI,
  foot,
  isInView,
  teamsOf,
  truckI,
  truckWheelI,
} from './world.ts';

interface TruckView {
  x: number;
  z: number;
  heading: number;
  speed: number;
  steer: number;
  pitch: number;
  metresDriven: number;
  isShown: boolean;
  sx?: number;
  sy?: number;
}
interface TruckWreck {
  side: number;
  x: number;
  z: number;
  heading: number;
  seconds: number;
}
const REACH_WITH_SHADOW_METRES = 7;
const HALF_WHEELBASE = 1.7;
const JUMP_METRES = 4;
const MOST_WRECKS = TRUCKS_AND_WRECKS - 1;
const WRECK_SECONDS = 26;
const SHARPEST_STEER = 0.55;
const LOADED_CRATE_SCALE = 0.92;
const FRONT_AXLE = 0;
const LIVE = new T.Color(1, 1, 1);
const UP = new T.Vector3(0, 1, 0);

const truckViews: (TruckView | null)[] = [null, null];
const truckWrecks: TruckWreck[] = [];
const place = new T.Object3D();
const body = new T.Matrix4();
const part = new T.Matrix4();
const slope = new T.Vector3();
const turned = new T.Quaternion();
const drawn = { trucks: [0, 0], crates: [0, 0], wheels: 0 };
const PLAIN_CRATE = 0;

const isTruckVisible = (truck: Truck) => {
  if (app.mode === 'menu' || truck.st === 'lost') return false;
  return truck.s ? Sim.isOnTheRoad(truck) && !!truck.vis : true;
};
function follow(truck: Truck, betweenSteps: number, dt: number) {
  const x = lerp(truck.px, truck.x, betweenSteps);
  const z = lerp(truck.pz, truck.z, betweenSteps);
  const known = truckViews[truck.s];
  const view =
    known && hyp(known.x - x, known.z - z) < JUMP_METRES
      ? known
      : {
          x,
          z,
          heading: truck.a,
          speed: 0,
          steer: 0,
          pitch: 0,
          metresDriven: 0,
          isShown: false,
        };
  truckViews[truck.s] = view;
  view.isShown = isTruckVisible(truck);
  if (dt) {
    const metres = hyp(x - view.x, z - view.z);
    const speedBefore = view.speed;
    const turn = wrap(truck.a - view.heading);
    view.speed += (metres / dt - view.speed) * (1 - Math.exp(-6 * dt));
    view.heading = wrap(view.heading + turn * (1 - Math.exp(-10 * dt)));
    view.steer +=
      (clamp(turn * 6, -SHARPEST_STEER, SHARPEST_STEER) - view.steer) * Math.min(1, dt * 6);
    view.pitch +=
      (clamp((speedBefore - view.speed) / dt, -8, 8) * 0.008 - view.pitch) * Math.min(1, dt * 8);
    view.metresDriven += metres;
  }
  Object.assign(view, { x, z });
  return view;
}
function standOnGround(x: number, z: number, heading: number, pitch: number) {
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const front = foot(x + sin * HALF_WHEELBASE, z + cos * HALF_WHEELBASE);
  const back = foot(x - sin * HALF_WHEELBASE, z - cos * HALF_WHEELBASE);
  const left = foot(x + cos * TRACK_HALF_WIDTH, z - sin * TRACK_HALF_WIDTH);
  const right = foot(x - cos * TRACK_HALF_WIDTH, z + sin * TRACK_HALF_WIDTH);
  const climb = (front - back) / (2 * HALF_WHEELBASE);
  const lean = (left - right) / (2 * TRACK_HALF_WIDTH);
  slope.set(-(climb * sin + lean * cos), 1, -(climb * cos - lean * sin)).normalize();
  place.position.set(x, (front + back) / 2, z);
  place.scale.setScalar(1);
  place.rotation.set(pitch, heading, 0, 'YXZ');
  place.quaternion.premultiply(turned.setFromUnitVectors(UP, slope));
  place.updateMatrix();
  body.copy(place.matrix);
}
function addWheels(team: Team, metresDriven: number, steer: number, colour: T.Color) {
  AXLES[team].forEach((along, axle) => {
    for (const side of [-1, 1]) {
      place.position.set(side * TRACK_HALF_WIDTH, WHEEL_RADIUS, along);
      place.rotation.set(
        (metresDriven / WHEEL_RADIUS) % TAU,
        axle === FRONT_AXLE ? steer : 0,
        0,
        'YXZ',
      );
      place.scale.setScalar(1);
      place.updateMatrix();
      truckWheelI.setMatrixAt(drawn.wheels, part.multiplyMatrices(body, place.matrix));
      truckWheelI.setColorAt(drawn.wheels++, colour);
    }
  });
}
function addTruck(side: number, metresDriven: number, steer: number, colour: T.Color) {
  const index = drawn.trucks[side]++;
  truckI[side].setMatrixAt(index, body);
  truckI[side].setColorAt(index, colour);
  addWheels(teamsOf(app.team)[side], metresDriven, steer, colour);
}
function addLoad(side: number) {
  place.position.set(0, BED.height - 0.02, BED.middle);
  place.rotation.set(0, Math.PI / 2, 0);
  place.scale.setScalar(LOADED_CRATE_SCALE);
  place.updateMatrix();
  crateI[side].setMatrixAt(drawn.crates[side]++, part.multiplyMatrices(body, place.matrix));
}
function addCrate(side: number, id: number, { x, y, z }: Pos & { y: number }) {
  place.position.set(x, y, z);
  place.rotation.set(0, Math.sin(id) * 0.4 + 0.3, 0);
  place.scale.setScalar(1.15);
  place.updateMatrix();
  crateI[side].setMatrixAt(drawn.crates[side]++, place.matrix);
}
function addCrates() {
  if (app.mode === 'menu') return;
  for (const { id, x, z, sector } of app.G.crates) {
    const { own } = app.G.sectors[sector];
    const y = foot(x, z);
    if (isInView(x, y, z, REACH_WITH_SHADOW_METRES))
      addCrate(own < 0 ? PLAIN_CRATE : own, id, { x, y, z });
  }
  for (const crate of cratesInTheAir) addCrate(crate.side, crate.id, crate);
}
function wreckTruck(side: number, x: number, z: number, heading: number) {
  truckWrecks.push({ side, x, z, heading, seconds: 0 });
  if (truckWrecks.length > MOST_WRECKS) truckWrecks.shift();
  truckViews[side] = null;
}
function forgetTrucks() {
  truckViews.fill(null);
  truckWrecks.length = 0;
}
const BURNT_LEAN = 0.05;
function drawSupply(dt: number) {
  drawn.trucks.fill(0);
  drawn.crates.fill(0);
  drawn.wheels = 0;
  app.G.trucks.forEach(({ loaded }, side) => {
    const view = truckViews[side];
    if (!view?.isShown) return;
    const { x, z, heading, pitch, metresDriven, steer } = view;
    if (!isInView(x, foot(x, z), z, REACH_WITH_SHADOW_METRES)) return;
    standOnGround(x, z, heading, pitch);
    addTruck(side, metresDriven, steer, LIVE);
    if (loaded) addLoad(side);
  });
  for (const wreck of [...truckWrecks]) {
    wreck.seconds += dt;
    if (wreck.seconds > WRECK_SECONDS) truckWrecks.splice(truckWrecks.indexOf(wreck), 1);
    else if (isInView(wreck.x, foot(wreck.x, wreck.z), wreck.z, REACH_WITH_SHADOW_METRES)) {
      standOnGround(wreck.x, wreck.z, wreck.heading, BURNT_LEAN);
      addTruck(wreck.side, 0, SHARPEST_STEER, WRECK.color);
    }
  }
  addCrates();
  truckI.forEach((mesh, side) => {
    mesh.count = drawn.trucks[side];
  });
  crateI.forEach((mesh, side) => {
    mesh.count = drawn.crates[side];
  });
  truckWheelI.count = drawn.wheels;
  for (const mesh of [...truckI, ...crateI, truckWheelI]) {
    if (!mesh.count) continue;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}

export { drawSupply, follow, forgetTrucks, isTruckVisible, truckViews, truckWrecks, wreckTruck };
