import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG, Sim, type Diff, type Match, type Side } from '../../src/sim.ts';
import {
  about,
  ENEMY,
  LAST_SECTOR,
  LONGEST_TRIP_SECONDS,
  name,
  own,
  pass,
  place,
  PLAYER,
  sectors,
  SIDES,
  strongpoints,
} from './kit.ts';

const LEVELS = Object.keys(CFG.diff) as Diff[];
const { prepareSeconds, startSeconds, secondsPerSector } = CFG.breakthrough;
const inSector = (sector: number) =>
  strongpoints.flatMap((point, i) => (point.sector === sector ? [i] : []));
const owners = (match: Match) => match.sectors.map(({ own: side }) => side);
const holders = (match: Match, sector: number) => inSector(sector).map((i) => match.pt[i].own);
const sectorsInOrder = (attacker: Side) => {
  const fromTheSouth = sectors.map((_, i) => i);
  return attacker === PLAYER ? fromTheSouth : fromTheSouth.reverse();
};
const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 0.1, `${actual} instead of ${expected}`);

function landing(attacker: Side) {
  const enemyWaits = true;
  const match = Sim.newGame(5, 'normal', enemyWaits, 'omaha', attacker);
  match.units = [];
  match.nests = [];
  pass(match, prepareSeconds + 1, () => !Sim.preparationLeft(match));
  match.units = [];
  return match;
}
function occupy(match: Match, side: Side, places: number[]) {
  match.units = [];
  for (const i of places) place(match, side, 'inf', strongpoints[i]);
  return pass(match, CFG.capTime + 1);
}
const take = (match: Match, side: Side, sector: number) => occupy(match, side, inSector(sector));
const waitForNextSector = (match: Match) => pass(match, CFG.sectorPauseSeconds);

for (const attacker of SIDES) {
  const defender = 1 - attacker;
  const [first, second, third] = sectorsInOrder(attacker);
  const [firstPlace, secondPlace] = inSector(first);

  test(`the ${name(attacker)} lands while the defender holds all five sectors`, () => {
    const match = landing(attacker);
    assert.deepEqual(
      owners(match),
      sectors.map(() => defender),
    );
    assert.deepEqual(
      sectors.flatMap((_, i) => (Sim.isOpen(match, i) ? [i] : [])),
      [first],
    );
    near(match.left, 8 * 60);
    pass(match, 5);
    assert.equal(match.over, null);
  });

  test(`the defender against the ${name(attacker)} starts dug in at the first sector`, () => {
    const match = Sim.newGame(5, 'normal', true, 'omaha', attacker);
    const guards = match.units.filter(({ s }) => s === defender);
    assert.equal(guards.length, 2);
    for (const i of inSector(first))
      assert.ok(guards.some((u) => Sim.D(u, strongpoints[i]) < CFG.capR && u.cov >= 0));
    assert.equal(new Set(guards.map(({ cov }) => cov)).size, guards.length);
    assert.equal(Sim.nestsOf(match, attacker).length, 0);
    assert.equal(Sim.nestsOf(match, defender).length, 2);
  });

  test(`the ${name(attacker)} gains 4 minutes per sector, once per sector`, () => {
    const match = landing(attacker);
    let gained = 0;
    for (const sector of sectorsInOrder(attacker)) {
      near(match.left, startSeconds + gained);
      take(match, attacker, sector);
      assert.equal(match.sectors[sector].own, attacker);
      if (match.over) break;
      gained += secondsPerSector;
      near(match.left, startSeconds + gained);
      match.units = [];
      waitForNextSector(match);
    }
    assert.equal(match.over?.win, attacker);
    assert.equal(startSeconds + gained, 24 * 60);
  });

  test(`a sector that fell to the ${name(attacker)} cannot be retaken`, () => {
    const match = landing(attacker);
    take(match, attacker, first);
    const { left } = match;
    take(match, defender, first);
    pass(match, CFG.capTime * 2);
    assert.equal(match.sectors[first].own, attacker);
    assert.deepEqual(holders(match, first), [attacker, attacker]);
    assert.ok(match.left <= left);
    assert.deepEqual(Sim.captureBlock(match, defender, firstPlace), { why: 'fallen' });
    assert.deepEqual(Sim.truckBlock(match, defender, first), { why: 'fallen' });
  });

  test(`strongpoints in a sector the ${name(attacker)} attacks change hands both ways`, () => {
    const match = landing(attacker);
    occupy(match, attacker, [firstPlace]);
    assert.deepEqual(holders(match, first).sort(), [PLAYER, ENEMY]);
    occupy(match, defender, [firstPlace]);
    assert.deepEqual(holders(match, first), [defender, defender]);
    occupy(match, attacker, [secondPlace]);
    assert.equal(match.pt[secondPlace].own, attacker);
    assert.equal(match.sectors[first].own, defender);
  });

  test(`the ${name(attacker)} cannot skip a sector, and the next one opens after a pause`, () => {
    const match = landing(attacker);
    const [next] = inSector(second);
    assert.deepEqual(Sim.captureBlock(match, attacker, next), {
      why: 'behindFront',
      takeFirst: first,
    });
    take(match, attacker, first);
    assert.equal(Sim.captureBlock(match, attacker, next)?.why, 'notYetOpen');
    match.units = [];
    waitForNextSector(match);
    assert.equal(Sim.captureBlock(match, attacker, next), null);
    assert.equal(Sim.isOpen(match, third), false);
  });

  test(`when time runs out the ${name(attacker)} loses, even with four sectors`, () => {
    const match = landing(attacker);
    match.hold = 0;
    sectorsInOrder(attacker)
      .slice(0, -1)
      .forEach((sector) => own(match, attacker, sector));
    match.left = 0.5;
    pass(match, 2);
    assert.equal(match.over?.win, defender);
  });

  test(`the truck of the ${name(attacker)} waits for the first sector`, () => {
    const match = landing(attacker);
    for (const sector of sectors.keys()) {
      assert.deepEqual(Sim.truckBlock(match, attacker, sector), {
        why: 'notOurs',
        takeFirst: first,
      });
      assert.equal(Sim.sendTruck(match, attacker, sector), false);
    }
    take(match, attacker, first);
    assert.equal(Sim.sendTruck(match, attacker, first), true);
    pass(match, LONGEST_TRIP_SECONDS, () => !!Sim.crateIn(match, first));
    assert.ok(Sim.crateIn(match, first));
  });
}

test('the clock of an attack runs from the landing', () => {
  const match = Sim.newGame(5, 'easy', false, 'omaha', PLAYER);
  pass(match, 30);
  near(match.left, startSeconds - 30);
});

const defence = (diff: Diff = 'normal') => Sim.newGame(5, diff, false, 'omaha', ENEMY);
const squadsOf = (match: Match, side: Side) => match.units.filter(({ s }) => s === side);
const SECONDS_BEFORE_LANDING = prepareSeconds - 1;

test('a defending player has 60 seconds before the enemy lands and the clock starts', () => {
  assert.equal(prepareSeconds, 60);
  const match = defence();
  near(Sim.preparationLeft(match), prepareSeconds);
  pass(match, SECONDS_BEFORE_LANDING);
  assert.equal(match.left, startSeconds);
  assert.equal(squadsOf(match, ENEMY).length, 0);
  assert.equal(match.sd[ENEMY].q.length, 0);
  assert.equal(Sim.isOpen(match, LAST_SECTOR), false);
  const events = pass(match, 2);
  assert.equal(Sim.preparationLeft(match), 0);
  assert.deepEqual(about(events, 'open'), [{ k: 'open', i: LAST_SECTOR }]);
  assert.deepEqual(
    squadsOf(match, ENEMY).map(({ k }) => k),
    CFG.breakthrough.firstWave,
  );
  near(match.left, startSeconds - 1);
});

test('an attacking player lands at once', () => {
  assert.equal(Sim.preparationLeft(Sim.newGame(5, 'normal', false, 'omaha', PLAYER)), 0);
  assert.equal(Sim.preparationLeft(Sim.newGame(5, 'normal', false)), 0);
});

test('squads arrive and march, and the truck and building work before the enemy lands', () => {
  const match = defence();
  const builder = place(match, PLAYER, 'inf', sectors[LAST_SECTOR].depots[PLAYER]);
  assert.equal(Sim.sendTruck(match, PLAYER, LAST_SECTOR), true);
  assert.equal(Sim.buy(match, PLAYER, 'mg'), true);
  const suppliesAfterBuying = match.sd[PLAYER].sup;
  const events = pass(match, SECONDS_BEFORE_LANDING);
  assert.equal(about(events, 'spawn').length, 1);
  assert.ok(match.sd[PLAYER].sup > suppliesAfterBuying);
  assert.equal(Sim.garrisonIn(match, LAST_SECTOR)?.s, PLAYER, `builder at ${builder.z}`);
  assert.equal(Sim.setRally(match, PLAYER, LAST_SECTOR), true);
});

test('the preparation continues where it was after a save', () => {
  const match = defence();
  pass(match, 20);
  const saved: Match = JSON.parse(JSON.stringify(match));
  near(Sim.preparationLeft(saved), prepareSeconds - 20);
  pass(match, prepareSeconds);
  pass(saved, prepareSeconds);
  assert.deepEqual(saved, match);
});

test('Territory names no attacker, and an attack does not change its clock', () => {
  const match = Sim.newGame(5, 'normal', true);
  assert.equal(match.attacker, null);
  near(match.left, CFG.matchSeconds);
});

const NEAR_METRES = 14;
const LONG_SECONDS = 30;
const ATTACKING_PLAYER = { think: 2, skill: 0.6 };
function attack(seed: number, diff: Diff, watch: (match: Match) => void = () => {}) {
  const match = Sim.newGame(seed, diff, false, 'omaha', PLAYER);
  const events = [];
  while (!match.over) {
    Sim.ai(match, PLAYER, ATTACKING_PLAYER);
    Sim.step(match);
    events.push(...match.ev);
    match.ev.length = 0;
    watch(match);
  }
  return { match, events };
}

for (const diff of LEVELS) {
  test(`the ${diff} enemy keeps all sectors against a player who stays at the waterline`, () => {
    const match = Sim.newGame(5, diff, false, 'omaha', PLAYER);
    const events = pass(match, startSeconds + 1);
    assert.equal(match.over?.win, ENEMY);
    assert.deepEqual(about(events, 'sector'), []);
  });
}

test('the enemy falls back to the next sector when one falls', () => {
  const match = Sim.newGame(5, 'normal', false, 'omaha', PLAYER);
  match.units = [];
  own(match, PLAYER, 0);
  match.sectors[1].opensAt = match.t + CFG.sectorPauseSeconds;
  const [first] = inSector(0);
  const guards = [
    place(match, ENEMY, 'inf', strongpoints[first]),
    place(match, ENEMY, 'mg', { x: 0, z: 60 }),
  ];
  match.sd[ENEMY].sup = 0;
  pass(match, CFG.sectorPauseSeconds);
  for (const guard of guards)
    assert.ok(guard.z < sectors[1].south, `${guard.k} stayed at ${guard.z}`);
  assert.ok(guards.some((guard) => inSector(1).some((i) => Sim.D(guard, strongpoints[i]) < 14)));
});

test('a healthy squad with an enemy in sight leaves a fallen sector without running to the rear', () => {
  const match = Sim.newGame(5, 'normal', false, 'omaha', PLAYER);
  match.units = [];
  own(match, PLAYER, 0);
  const tank = place(match, ENEMY, 'tank', { x: 0, z: 58 });
  place(match, PLAYER, 'inf', { x: 0, z: 76 });
  match.sd[ENEMY].sup = 0;
  let hasRetreated = false;
  for (let second = 0; second < CFG.sectorPauseSeconds; second++) {
    pass(match, 1);
    hasRetreated ||= tank.st === 'retreat';
  }
  assert.equal(hasRetreated, false);
  assert.ok(tank.z < sectors[1].south, `the tank stayed at ${tank.z}`);
});

test('the enemy supplies its front, and builds behind it when it falls back', () => {
  const { match, events } = attack(3 * 7919, 'normal');
  const built = events.flatMap((e) => (e.k === 'built' && e.s === ENEMY ? [e.i] : []));
  assert.ok(built.length > 0);
  assert.ok(built.some((sector) => sector < LAST_SECTOR));
  assert.ok(events.some((e) => e.k === 'spawn' && e.s === ENEMY && e.i !== undefined));
  assert.ok(match.over);
});

function shareUnattended(seed: number) {
  const unattended = strongpoints.map(() => 0);
  let open = 0;
  let empty = 0;
  attack(seed, 'hard', (match) => {
    const guards = match.units.filter(({ s, st }) => s === ENEMY && st !== 'retreat');
    strongpoints.forEach((point, i) => {
      const isOpen = Sim.isOpen(match, point.sector);
      const isAttended = guards.some((u) => u.pt === i || Sim.D(u, point) < NEAR_METRES);
      unattended[i] = isOpen && !isAttended ? unattended[i] + CFG.dt : 0;
      if (isOpen) open++;
      if (unattended[i] > LONG_SECONDS) empty++;
    });
  });
  return empty / open;
}
test('the enemy seldom leaves an open strongpoint without a squad for long', () => {
  for (const seed of [1, 2, 3]) {
    const share = shareUnattended(seed * 7919);
    assert.ok(share < 0.15, `${(100 * share).toFixed(0)}% of the time`);
  }
});

const DEFENDING_PLAYER = { think: 4, skill: 0.2 };
const SEEDS = [1, 2, 3, 4].map((n) => n * 7919);
function watchAttacks(watch: (match: Match) => void) {
  for (const seed of SEEDS) {
    const match = Sim.newGame(seed, 'hard', false, 'omaha', ENEMY);
    while (!match.over) {
      Sim.ai(match, PLAYER, DEFENDING_PLAYER);
      Sim.step(match);
      watch(match);
      match.ev.length = 0;
    }
  }
}

test('the attacking enemy spreads over the strongpoints of the open sector', () => {
  let steps = 0;
  let stepsSpread = 0;
  watchAttacks((match) => {
    const targets = squadsOf(match, ENEMY).flatMap(({ pt }) => (pt < 0 ? [] : [pt]));
    if (targets.length < 2) return;
    steps++;
    if (new Set(targets).size > 1) stepsSpread++;
  });
  assert.ok(stepsSpread / steps > 0.6, `${((100 * stepsSpread) / steps).toFixed(0)}% of the time`);
});

test('the attacking enemy supplies its advance, and squads arrive at its garrisons', () => {
  const built: number[] = [];
  let arrivals = 0;
  watchAttacks(({ ev }) => {
    for (const e of ev) {
      if (e.k === 'built' && e.s === ENEMY) built.push(e.i);
      if (e.k === 'spawn' && e.s === ENEMY && e.i !== undefined) arrivals++;
    }
  });
  assert.ok(new Set(built).size > 1, `garrisons in sectors ${built}`);
  assert.ok(arrivals > 0);
});

for (const kind of ['tank', 'inf'] as const)
  test(`the attacking enemy destroys a nest of the player with ${kind}`, () => {
    const match = defence();
    match.units = [];
    match.sd[ENEMY].sup = 0;
    for (const sector of sectorsInOrder(ENEMY).slice(0, -1)) own(match, ENEMY, sector);
    pass(match, prepareSeconds);
    match.units = [];
    for (const x of [-6, 6]) place(match, ENEMY, kind, { x, z: 58 });
    pass(match, 90, () => Sim.nestsOf(match, PLAYER).length < 2);
    assert.ok(Sim.nestsOf(match, PLAYER).length < 2);
  });
