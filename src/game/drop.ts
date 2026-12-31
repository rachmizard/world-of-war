import * as T from 'three';
import type { Drop, Pos } from '../sim.ts';
import { C, clamp, lerp } from './core.ts';
import { app } from './state.ts';
import { aircraftI, foot, isInView, parachuteI } from './world.ts';

interface FallenParachute extends Pos {
  side: number;
  seconds: number;
}
interface CrateInTheAir extends Pos {
  id: number;
  side: number;
  y: number;
}
const SECONDS_UNDER_PARACHUTE = 7;
const RELEASE_HEIGHT = 14;
const FLIGHT_HEIGHT = 17;
const FLIGHT_METRES_PER_SECOND = 28;
const AIRCRAFT_REACH_METRES = 9;
const PARACHUTE_REACH_METRES = 7;
const SECONDS_TO_OPEN = 0.9;
const FURLED = 0.15;
const CRATE_TOP = 1.6;
const SWAY = 0.09;
const SWAY_RADIANS_PER_SECOND = 2.1;
const ABOVE_GRASS = 0.05;
const SECONDS_TO_COLLAPSE = 1.1;
const SECONDS_ON_THE_GROUND = 6;
const FLAT = 0.07;
const SLIDES_ASIDE_METRES = 2.6;
const MOST_FALLEN = 2;

const fallenParachutes: FallenParachute[] = [];
const cratesInTheAir: CrateInTheAir[] = [];
const place = new T.Object3D();
const drawn = { parachutes: [0, 0], aircraft: [0, 0] };

const flightDirection = (side: number) => (side ? -1 : 1);
const aircraftAt = ({ s, x, z }: Drop, landsIn: number): Pos => ({
  x: x + flightDirection(s) * FLIGHT_METRES_PER_SECOND * (SECONDS_UNDER_PARACHUTE - landsIn),
  z,
});
const secondsToLanding = ({ landsIn }: Drop, betweenSteps: number) =>
  Math.max(0, landsIn + C.dt * (1 - betweenSteps));

const isUnderParachute = ({ landsIn }: Drop) => landsIn < SECONDS_UNDER_PARACHUTE;

function addAircraft(drop: Drop, landsIn: number) {
  const { x, z } = aircraftAt(drop, landsIn);
  const y = foot(drop.x, z) + FLIGHT_HEIGHT;
  if (!isInView(x, y, z, AIRCRAFT_REACH_METRES)) return;
  place.position.set(x, y, z);
  place.rotation.set(0, (flightDirection(drop.s) * Math.PI) / 2, 0);
  place.scale.setScalar(1);
  place.updateMatrix();
  aircraftI[drop.s].setMatrixAt(drawn.aircraft[drop.s]++, place.matrix);
}
function addParachute(side: number) {
  place.updateMatrix();
  parachuteI[side].setMatrixAt(drawn.parachutes[side]++, place.matrix);
}
function addFalling({ id, s, x, z }: Drop, landsIn: number) {
  const height = (landsIn / SECONDS_UNDER_PARACHUTE) * RELEASE_HEIGHT;
  const y = foot(x, z) + height;
  if (!isInView(x, y, z, PARACHUTE_REACH_METRES)) return;
  const secondsOpen = SECONDS_UNDER_PARACHUTE - landsIn;
  const open = lerp(FURLED, 1, clamp(secondsOpen / SECONDS_TO_OPEN, 0, 1));
  const sway = Math.sin(landsIn * SWAY_RADIANS_PER_SECOND + id) * SWAY * clamp(landsIn, 0, 1);
  cratesInTheAir.push({ id, side: s, x, y, z });
  place.position.set(x, y + CRATE_TOP, z);
  place.rotation.set(0, id, sway);
  place.scale.set(open, 1, open);
  addParachute(s);
}
function addFallen({ side, x, z, seconds }: FallenParachute) {
  const y = foot(x, z);
  if (!isInView(x, y, z, PARACHUTE_REACH_METRES)) return;
  const collapsed = clamp(seconds / SECONDS_TO_COLLAPSE, 0, 1);
  place.position.set(
    x + SLIDES_ASIDE_METRES * collapsed,
    y + CRATE_TOP * (1 - collapsed) + ABOVE_GRASS,
    z,
  );
  place.rotation.set(0, x, 0);
  place.scale.set(1, lerp(1, FLAT, collapsed), 1);
  addParachute(side);
}
function layParachute(side: number, { x, z }: Pos) {
  fallenParachutes.push({ side, x, z, seconds: 0 });
  if (fallenParachutes.length > MOST_FALLEN) fallenParachutes.shift();
}
function forgetDrops() {
  fallenParachutes.length = 0;
}
function drawDrops(dt: number, betweenSteps: number) {
  drawn.parachutes.fill(0);
  drawn.aircraft.fill(0);
  cratesInTheAir.length = 0;
  if (app.mode !== 'menu')
    for (const drop of app.G.drops) {
      const landsIn = secondsToLanding(drop, betweenSteps);
      addAircraft(drop, landsIn);
      if (isUnderParachute(drop)) addFalling(drop, landsIn);
    }
  for (const fallen of [...fallenParachutes]) {
    fallen.seconds += dt;
    if (fallen.seconds > SECONDS_ON_THE_GROUND)
      fallenParachutes.splice(fallenParachutes.indexOf(fallen), 1);
    else addFallen(fallen);
  }
  for (const [meshes, counts] of [
    [parachuteI, drawn.parachutes],
    [aircraftI, drawn.aircraft],
  ] as const)
    meshes.forEach((mesh, side) => {
      mesh.count = counts[side];
      if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
    });
}

export { aircraftAt, cratesInTheAir, drawDrops, isUnderParachute, forgetDrops, layParachute };
