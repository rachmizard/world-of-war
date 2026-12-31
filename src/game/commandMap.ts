import { Sim } from '../sim.ts';
import type { Pos } from '../sim.ts';
import { field, frontLines } from './core.ts';
import { app } from './state.ts';
import type { CommandMapView, MapMark } from './state.ts';
import { isTruckVisible } from './truck.ts';
import { vis } from './fx.ts';

const SECONDS_UNDER_FIRE = 3;
const isTimeSlowed = () => app.isCommandMapOpen && app.G.diff === 'easy';

const wasJustHit = ({ hit }: { hit: number }) => app.G.t - hit < SECONDS_UNDER_FIRE;
const strongpointMarks = () =>
  field.strongpoints.map(({ x, z }, i): MapMark => {
    const { own, by, p } = app.G.pt[i];
    const isChanging = by >= 0 && p > 0;
    const capture = isChanging ? { by, share: p } : undefined;
    return { id: `strongpoint${i}`, kind: 'strongpoint', own, x, z, capture };
  });
const headquartersMarks = () =>
  field.headquarters.map(({ x, z }, side): MapMark => {
    const isRally = side === 0 && !Sim.arrivalPoint(app.G, 0);
    return { id: `headquarters${side}`, kind: 'i-house', own: side, x, z, isRally };
  });
const garrisonMarks = () =>
  app.G.garrisons.map((garrison): MapMark => {
    const { id, s, x, z, isLocked } = garrison;
    const isRally = Sim.arrivalPoint(app.G, 0) === garrison;
    const kind = isLocked ? 'garrison-locked' : 'garrison';
    return { id: `garrison${id}`, kind, own: s, x, z, isRally };
  });
const crateMarks = () =>
  app.G.crates.map(({ id, sector, x, z }): MapMark => {
    const { own } = app.G.sectors[sector];
    return { id: `crate${id}`, kind: 'crate', own, x, z };
  });
const dropMarks = () =>
  app.G.drops.map(({ id, s, x, z }): MapMark => ({ id: `drop${id}`, kind: 'drop', own: s, x, z }));
const nestMarks = () =>
  [0, 1]
    .flatMap((side) => Sim.nestsOf(app.G, side))
    .map(({ id, s, x, z }): MapMark => ({ id: `nest${id}`, kind: 'nest', own: s, x, z }));
const truckMarks = () =>
  app.G.trucks.filter(isTruckVisible).map((truck): MapMark => {
    const { s, x, z } = truck;
    const isUnderFire = !s && Sim.isOnTheRoad(truck) && wasJustHit(truck);
    return { id: `truck${s}`, kind: 'truck', own: s, x, z, isUnderFire };
  });
const squadMarks = () =>
  app.G.units.filter(vis).map((u): MapMark => {
    const { id, k, s, x, z, st } = u;
    const mark = { id: `squad${id}`, kind: k, own: s, x, z };
    if (s) return mark;
    return {
      ...mark,
      number: app.slots.indexOf(id) + 1,
      isSelected: app.sel.has(id),
      isUnderFire: st !== 'retreat' && wasJustHit(u),
    };
  });
function truckRoute(): Pos[] {
  const [truck] = app.G.trucks;
  if (truck.st !== 'out') return [];
  return [{ x: truck.x, z: truck.z }, ...truck.path.map(([x, z]) => ({ x, z }))];
}
const commandMapView = (): CommandMapView => ({
  marks: [
    ...strongpointMarks(),
    ...headquartersMarks(),
    ...garrisonMarks(),
    ...crateMarks(),
    ...dropMarks(),
    ...nestMarks(),
    ...truckMarks(),
    ...squadMarks(),
  ],
  truckRoute: truckRoute(),
  frontLines: frontLines(),
  isSlowed: isTimeSlowed(),
});

interface Size {
  width: number;
  height: number;
}
interface PlacedMark extends Size {
  mark: MapMark;
  x: number;
  y: number;
  placeX: number;
  placeY: number;
}
const FARTHEST_STEP = 12;
const STEP_PIXELS = 7;
const GAP_PIXELS = 1;
const steps = Array.from({ length: 2 * FARTHEST_STEP + 1 }, (_, i) => i - FARTHEST_STEP);
const NUDGES = steps
  .flatMap((across) => steps.map((down) => [across * STEP_PIXELS, down * STEP_PIXELS] as const))
  .sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
const touches = (a: Size & { x: number; y: number }, b: PlacedMark) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 + GAP_PIXELS &&
  Math.abs(a.y - b.y) < (a.height + b.height) / 2 + GAP_PIXELS;
function placeMarks(marks: MapMark[], paper: Size, sizeOf: (mark: MapMark) => Size) {
  const placed: PlacedMark[] = [];
  for (const mark of marks) {
    const { width, height } = sizeOf(mark);
    const placeX = ((mark.x + field.halfWidth) / field.width) * paper.width;
    const placeY = ((mark.z + field.halfDepth) / field.depth) * paper.height;
    const inside = (at: number, half: number, most: number) =>
      Math.min(Math.max(at, half), most - half);
    const spotAt = ([across, down]: readonly [number, number]) => ({
      x: inside(placeX + across, width / 2, paper.width),
      y: inside(placeY + down, height / 2, paper.height),
      width,
      height,
    });
    const isFree = (nudge: readonly [number, number]) => {
      const spot = spotAt(nudge);
      return !placed.some((other) => touches(spot, other));
    };
    placed.push({ mark, placeX, placeY, ...spotAt(NUDGES.find(isFree) ?? NUDGES[0]) });
  }
  return placed;
}

export { commandMapView, isTimeSlowed, placeMarks };
