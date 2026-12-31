import assert from 'node:assert/strict';
import { CFG, Sim, type Ev, type Kind, type Match, type Pos, type Side } from '../../src/sim.ts';

export const PLAYER = 0;
export const ENEMY = 1;
export const SIDES = [PLAYER, ENEMY];
export const BLUFF = 2;
export const LAST_SECTOR = 4;
export const { sectors, strongpoints, obstacles, headquarters } = Sim.field('omaha');
export const homeSector = (side: Side) => (side ? LAST_SECTOR : 0);
export const frontSector = (side: Side) => (side ? 3 : 1);
export const depot = (side: Side, sector: number) => sectors[sector].depots[side];
export const name = (side: Side) => (side ? 'enemy' : 'player');

export function quietMatchWithNests() {
  const enemyWaits = true;
  const match = Sim.newGame(5, 'normal', enemyWaits);
  match.units = [];
  return match;
}
export function quietMatch() {
  const match = quietMatchWithNests();
  match.nests = [];
  return match;
}
export function place(match: Match, side: Side, kind: Kind, { x, z }: Pos) {
  Sim.spawn(match, side, kind);
  const squad = match.units.at(-1)!;
  Object.assign(squad, { x, z, px: x, pz: z });
  return squad;
}
export function own(match: Match, side: Side, sector: number) {
  match.sectors[sector].own = side;
  match.pt.forEach((point, i) => {
    if (strongpoints[i].sector === sector) Object.assign(point, { own: side, by: -1, p: 0 });
  });
}
export function pass(match: Match, seconds: number, until: () => boolean = () => false) {
  const happened: Ev[] = [];
  const end = match.t + seconds;
  while (match.t < end - CFG.dt / 2 && !match.over && !until()) {
    Sim.step(match);
    happened.push(...match.ev);
    match.ev.length = 0;
  }
  return happened;
}
export const LONGEST_TRIP_SECONDS = 60;
export const deliver = (match: Match, side: Side, sector: number) => {
  assert.equal(Sim.sendTruck(match, side, sector), true);
  return pass(match, LONGEST_TRIP_SECONDS, () => !!Sim.crateIn(match, sector));
};
export const bringHome = (match: Match, side: Side) =>
  pass(match, LONGEST_TRIP_SECONDS, () => match.trucks[side].st === 'home');
export const kindsOf = (events: Ev[]) => events.map(({ k }) => k);
export const isNear = (a: Pos, b: Pos, metres: number) => Math.hypot(a.x - b.x, a.z - b.z) < metres;
export const about = (events: Ev[], ...kinds: Ev['k'][]) =>
  events.filter(({ k }) => kinds.includes(k));
export function withCrate(side: Side, sector = homeSector(side)) {
  const match = quietMatch();
  deliver(match, side, sector);
  bringHome(match, side);
  Sim.recallTruck(match, side);
  return { match, sector, crate: Sim.crateIn(match, sector)! };
}
export function build(match: Match, side: Side, sector: number) {
  const builder = place(match, side, 'inf', Sim.crateIn(match, sector)!);
  const events = pass(match, CFG.garrison.buildSeconds + 1, () => !!Sim.garrisonIn(match, sector));
  match.units = match.units.filter((u) => u !== builder);
  return { garrison: Sim.garrisonIn(match, sector)!, events };
}
export function withGarrison(side: Side, sector = homeSector(side)) {
  const { match } = withCrate(side, sector);
  return { match, sector, ...build(match, side, sector) };
}
