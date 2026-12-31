import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG, Sim, type Diff, type Ev, type Match, type Side } from '../../src/sim.ts';

const PLAYER = 0;
const ENEMY = 1;
const [BEACH, SEA_WALL, BLUFF, VILLAGE] = [0, 1, 2, 3];
const LEVELS = Object.keys(CFG.diff) as Diff[];
const AVERAGE_PLAYER = { think: 2, skill: 0.6 };
const NEAR_METRES = 14;
const STEPS_PER_SECOND = Math.round(1 / CFG.dt);
const { sectors, strongpoints } = Sim.field('omaha');
const inSector = (sector: number) =>
  strongpoints.flatMap((place, i) => (place.sector === sector ? [i] : []));

function put(match: Match, side: Side, places: number[]) {
  for (const i of places) {
    const { x, z } = strongpoints[i];
    Sim.spawn(match, side, 'inf');
    Object.assign(match.units.at(-1)!, { x, z, px: x, pz: z });
  }
}
function pass(match: Match, seconds: number, until: (event: Ev) => boolean = () => false) {
  const happened: Ev[] = [];
  const end = match.t + seconds;
  while (match.t < end && !match.over && !happened.some(until)) {
    Sim.step(match);
    happened.push(...match.ev);
    match.ev.length = 0;
  }
  return happened;
}
const fallen = (events: Ev[]) => events.flatMap((e) => (e.k === 'sector' ? [[e.s, e.i]] : []));

function playerTakes(match: Match, sector: number) {
  match.units = match.units.filter(({ s }) => s === ENEMY);
  put(match, PLAYER, inSector(sector));
  pass(match, CFG.capTime + 1);
  match.units = match.units.filter(({ s }) => s === ENEMY);
}
function matchWithLostVillage(diff: Diff) {
  const match = Sim.newGame(5, diff, true);
  playerTakes(match, BLUFF);
  pass(match, CFG.sectorPauseSeconds);
  playerTakes(match, VILLAGE);
  assert.equal(match.sectors[VILLAGE].own, PLAYER);
  match.hold = 0;
  return match;
}

for (const diff of LEVELS) {
  test(`the ${diff} enemy takes every sector from a passive player within 6 minutes, nests included`, () => {
    for (const seed of [5, 77, 4242]) {
      const match = Sim.newGame(seed, diff, false);
      assert.deepEqual(fallen(pass(match, 360)), [
        [ENEMY, BLUFF],
        [ENEMY, SEA_WALL],
        [ENEMY, BEACH],
      ]);
      assert.equal(match.over?.win, ENEMY);
    }
  });

  test(`the ${diff} enemy retakes a lost sector and then pushes on`, () => {
    const events = pass(matchWithLostVillage(diff), 240);
    assert.deepEqual(fallen(events).slice(0, 2), [
      [ENEMY, VILLAGE],
      [ENEMY, BLUFF],
    ]);
  });
}

test('the enemy splits its squads over all strongpoints of the open sector', () => {
  const match = Sim.newGame(5, 'normal', true);
  match.units = [];
  for (let i = 0; i < 3; i++) Sim.spawn(match, ENEMY, 'inf', (i - 1) * 4);
  match.hold = 0;
  pass(match, 60, ({ k }) => k === 'sector');
  assert.equal(match.sectors[BLUFF].own, ENEMY);
  const held = new Set(match.units.map(({ pt }) => pt));
  assert.deepEqual(
    inSector(BLUFF).filter((i) => !held.has(i)),
    [],
  );
});

test('the enemy saves a sector that is about to fall, and regains the strongpoint it lost there', () => {
  const match = Sim.newGame(5, 'normal', true);
  playerTakes(match, BLUFF);
  pass(match, CFG.sectorPauseSeconds);
  const [lost, last] = inSector(VILLAGE);
  match.units = [];
  put(match, PLAYER, [lost]);
  pass(match, CFG.capTime + 1);
  assert.equal(match.pt[lost].own, PLAYER);

  match.units = [];
  put(match, PLAYER, [last]);
  for (const offset of [-4, 0, 4]) Sim.spawn(match, ENEMY, 'inf', offset);
  match.hold = 0;
  pass(match, 6);
  assert.ok(match.units.some(({ s, pt }) => s === ENEMY && pt === last));
  pass(match, 60);
  assert.equal(match.sectors[VILLAGE].own, ENEMY);
  assert.deepEqual([match.pt[lost].own, match.pt[last].own], [ENEMY, ENEMY]);
});

function longestGaps(seed: number) {
  const match = Sim.newGame(seed, 'hard', false);
  const unattended = strongpoints.map(() => 0);
  const longest = { front: 0, ownStrongpoint: 0, openStrongpoint: 0 };
  let front = 0;
  while (!match.over) {
    for (let step = 0; step < STEPS_PER_SECOND && !match.over; step++) {
      Sim.ai(match, PLAYER, AVERAGE_PLAYER);
      Sim.step(match);
      match.ev.length = 0;
    }
    const squads = match.units.filter(({ s, st }) => s === ENEMY && st !== 'retreat');
    const frontSector = sectors[match.sectors.findIndex(({ own }) => own === ENEMY)];
    const isManned =
      !frontSector || squads.some(({ z }) => z >= frontSector.north && z <= frontSector.south);
    front = isManned ? 0 : front + 1;
    longest.front = Math.max(longest.front, front);
    strongpoints.forEach((place, i) => {
      const isAttended = squads.some((u) => u.pt === i || Sim.D(u, place) < NEAR_METRES);
      unattended[i] = isAttended || !Sim.isOpen(match, place.sector) ? 0 : unattended[i] + 1;
      const kind = match.sectors[place.sector].own === ENEMY ? 'ownStrongpoint' : 'openStrongpoint';
      longest[kind] = Math.max(longest[kind], unattended[i]);
    });
  }
  return longest;
}
test('the enemy leaves neither its front sector nor an open strongpoint empty for long', () => {
  const gaps = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => longestGaps(n * 7919));
  const typical = (kind: keyof (typeof gaps)[number]) =>
    gaps.map((gap) => gap[kind]).sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
  assert.ok(typical('front') <= 45, `front sector: ${typical('front')} s`);
  assert.ok(typical('ownStrongpoint') <= 45, `own strongpoint: ${typical('ownStrongpoint')} s`);
  assert.ok(typical('openStrongpoint') <= 150, `open: ${typical('openStrongpoint')} s`);
});
