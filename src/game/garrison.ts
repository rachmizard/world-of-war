import * as T from 'three';
import type { Garrison, Pos } from '../sim.ts';
import { C, lerp } from './core.ts';
import { app } from './state.ts';
import { FLAG_POLE } from './supplyModels.ts';
import { WRECK, foot, garrisonFlagI, garrisonI, isInView } from './world.ts';

interface Rubble extends Pos {
  side: number;
  seconds: number;
}
const REACH_WITH_SHADOW_METRES = 7;
const RUBBLE_SECONDS = 26;
const RUBBLE_HEIGHT = 0.24;
const MOST_RUBBLE = 5;
const FLAG_UP = FLAG_POLE.height - 0.6;
const FLAG_DOWN = 1;
const FLAG_METRES_PER_SECOND = 3;
const LIVE = new T.Color(1, 1, 1);

const garrisonRubble: Rubble[] = [];
const flagHeights = new Map<number, number>();
const place = new T.Object3D();
const drawn = { garrisons: [0, 0], flags: [0, 0] };

const headingAt = (z: number) => (z > 0 ? Math.PI : 0) + 0.35;
function addGarrison(side: number, { x, z }: Pos, heightShare: number, colour: T.Color) {
  place.position.set(x, foot(x, z), z);
  place.rotation.set(0, headingAt(z), 0);
  place.scale.set(1, heightShare, 1);
  place.updateMatrix();
  const index = drawn.garrisons[side]++;
  garrisonI[side].setMatrixAt(index, place.matrix);
  garrisonI[side].setColorAt(index, colour);
}
function addFlag({ id, s, x, z, isLocked }: Garrison, dt: number) {
  const goal = isLocked ? FLAG_DOWN : FLAG_UP;
  const before = flagHeights.get(id) ?? goal;
  const step = FLAG_METRES_PER_SECOND * dt;
  const height = before + Math.max(-step, Math.min(step, goal - before));
  flagHeights.set(id, height);
  const heading = headingAt(z);
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  place.position.set(
    x + FLAG_POLE.x * cos + FLAG_POLE.z * sin,
    foot(x, z) + height,
    z - FLAG_POLE.x * sin + FLAG_POLE.z * cos,
  );
  place.rotation.set(0, heading, 0);
  place.scale.setScalar(1);
  place.updateMatrix();
  garrisonFlagI[s].setMatrixAt(drawn.flags[s]++, place.matrix);
}
function leaveRubble(side: number, { x, z }: Pos) {
  garrisonRubble.push({ side, x, z, seconds: 0 });
  if (garrisonRubble.length > MOST_RUBBLE) garrisonRubble.shift();
}
function forgetGarrisons() {
  garrisonRubble.length = 0;
  flagHeights.clear();
}
const isShown = ({ x, z }: Pos) => isInView(x, foot(x, z), z, REACH_WITH_SHADOW_METRES);
function drawGarrisons(dt: number) {
  drawn.garrisons.fill(0);
  drawn.flags.fill(0);
  if (app.mode !== 'menu') {
    for (const crate of app.G.crates) {
      const { own } = app.G.sectors[crate.sector];
      if (own >= 0 && crate.built > 0 && isShown(crate))
        addGarrison(own, crate, lerp(0.15, 0.8, crate.built), LIVE);
    }
    for (const garrison of app.G.garrisons) {
      if (!isShown(garrison)) continue;
      addGarrison(garrison.s, garrison, 1, LIVE);
      addFlag(garrison, dt);
    }
  }
  for (const rubble of [...garrisonRubble]) {
    rubble.seconds += dt;
    if (rubble.seconds > RUBBLE_SECONDS) garrisonRubble.splice(garrisonRubble.indexOf(rubble), 1);
    else if (isShown(rubble)) addGarrison(rubble.side, rubble, RUBBLE_HEIGHT, WRECK.color);
  }
  garrisonI.forEach((mesh, side) => {
    mesh.count = drawn.garrisons[side];
  });
  garrisonFlagI.forEach((mesh, side) => {
    mesh.count = drawn.flags[side];
  });
  for (const mesh of [...garrisonI, ...garrisonFlagI]) {
    if (!mesh.count) continue;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}
const isDamaged = ({ hp, razed }: Garrison) => hp < C.garrison.hp || razed > 0;

export { drawGarrisons, forgetGarrisons, garrisonRubble, isDamaged, leaveRubble };
