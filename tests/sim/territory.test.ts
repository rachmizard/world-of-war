import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG, Sim, type Ev, type Match, type Side } from '../../src/sim.ts';

const PLAYER = 0;
const ENEMY = 1;
const NOBODY = -1;
const [BEACH, SEA_WALL, BLUFF, VILLAGE, INLAND_ROAD] = [0, 1, 2, 3, 4];
const { strongpoints } = Sim.field('omaha');
const inSector = (sector: number) =>
  strongpoints.flatMap((place, i) => (place.sector === sector ? [i] : []));

function quietMatch() {
  const enemyWaits = true;
  const match = Sim.newGame(5, 'normal', enemyWaits);
  match.units = [];
  return match;
}
function garrison(match: Match, side: Side, places: number[]) {
  match.units = match.units.filter(({ s }) => s !== side);
  for (const i of places) {
    const { x, z } = strongpoints[i];
    Sim.spawn(match, side, 'inf');
    Object.assign(match.units.at(-1)!, { x, z, px: x, pz: z });
  }
}
function pass(match: Match, seconds: number) {
  const happened: Ev[] = [];
  const end = match.t + seconds;
  while (match.t < end - CFG.dt / 2 && !match.over) {
    Sim.step(match);
    happened.push(...match.ev);
    match.ev.length = 0;
  }
  return happened;
}
const owners = (match: Match) => match.sectors.map(({ own }) => own);
const holders = (match: Match, sector: number) => inSector(sector).map((i) => match.pt[i].own);
const fallen = (events: Ev[]) => events.flatMap((e) => (e.k === 'sector' ? [[e.s, e.i]] : []));
function take(match: Match, side: Side, sector: number) {
  garrison(match, side, inSector(sector));
  return pass(match, CFG.capTime + 1);
}
const waitForNextSector = (match: Match) => pass(match, CFG.sectorPauseSeconds);

test('each side starts with two sectors, and the bluff belongs to nobody', () => {
  const match = quietMatch();
  assert.deepEqual(owners(match), [PLAYER, PLAYER, NOBODY, ENEMY, ENEMY]);
  strongpoints.forEach(({ sector }, i) => assert.equal(match.pt[i].own, match.sectors[sector].own));
  assert.deepEqual(
    owners(match).map((_, i) => Sim.isOpen(match, i)),
    [false, false, true, false, false],
  );
});

test('taking a strongpoint takes the 12 seconds of the balance config', () => {
  assert.equal(CFG.capTime, 12);
  const match = quietMatch();
  const [first] = inSector(BLUFF);
  garrison(match, PLAYER, [first]);
  pass(match, CFG.capTime - 0.5);
  assert.equal(match.pt[first].own, NOBODY);
  pass(match, 1);
  assert.equal(match.pt[first].own, PLAYER);
});

test('a strongpoint behind the front line cannot be taken, and the reason is given', () => {
  const match = quietMatch();
  const targets = [...inSector(VILLAGE), ...inSector(INLAND_ROAD)];
  garrison(match, PLAYER, targets);
  pass(match, CFG.capTime * 3);
  for (const i of targets) {
    assert.deepEqual([match.pt[i].own, match.pt[i].p], [ENEMY, 0]);
    assert.deepEqual(Sim.captureBlock(match, PLAYER, i), { why: 'behindFront', takeFirst: BLUFF });
    assert.equal(Sim.captureBlock(match, ENEMY, i), null);
  }
  for (const i of inSector(BLUFF)) assert.equal(Sim.captureBlock(match, PLAYER, i), null);
  for (const i of inSector(BEACH))
    assert.deepEqual(Sim.captureBlock(match, ENEMY, i), { why: 'behindFront', takeFirst: BLUFF });
});

test('a captured strongpoint stays captured after the squads leave', () => {
  const match = quietMatch();
  const [first] = inSector(BLUFF);
  garrison(match, PLAYER, [first]);
  pass(match, CFG.capTime + 1);
  match.units = [];
  pass(match, 120);
  assert.equal(match.pt[first].own, PLAYER);
});

test('a tank cannot take a strongpoint', () => {
  const match = quietMatch();
  const [first] = inSector(BLUFF);
  Sim.spawn(match, PLAYER, 'tank');
  Object.assign(match.units[0], strongpoints[first]);
  pass(match, CFG.capTime * 2);
  assert.equal(match.pt[first].own, NOBODY);
});

test('nobody takes a strongpoint while both sides stand on it', () => {
  const match = quietMatch();
  const [first] = inSector(BLUFF);
  for (const side of [PLAYER, ENEMY]) garrison(match, side, [first]);
  pass(match, 1);
  assert.equal(match.pt[first].con, true);
  assert.equal(match.pt[first].p, 0);
});

test('a sector falls when one side holds all its strongpoints', () => {
  const match = quietMatch();
  const [left, middle, right] = inSector(BLUFF);
  garrison(match, PLAYER, [left, middle]);
  assert.deepEqual(fallen(pass(match, CFG.capTime + 1)), []);
  assert.equal(match.sectors[BLUFF].own, NOBODY);
  garrison(match, PLAYER, [right]);
  assert.deepEqual(fallen(pass(match, CFG.capTime + 1)), [[PLAYER, BLUFF]]);
  assert.deepEqual(owners(match), [PLAYER, PLAYER, PLAYER, ENEMY, ENEMY]);
});

test('the next sector opens after a pause, and that is announced', () => {
  const match = quietMatch();
  take(match, PLAYER, BLUFF);
  const [first] = inSector(VILLAGE);
  const block = Sim.captureBlock(match, PLAYER, first);
  assert.ok(block?.why === 'notYetOpen' && block.secondsLeft > CFG.sectorPauseSeconds - 2);
  assert.equal(Sim.isOpen(match, BLUFF), true);

  garrison(match, PLAYER, [first]);
  const events = pass(match, block.secondsLeft + 0.1);
  assert.deepEqual(
    events.filter(({ k }) => k === 'open'),
    [{ k: 'open', i: VILLAGE }],
  );
  assert.equal(Sim.captureBlock(match, PLAYER, first), null);
  assert.equal(match.pt[first].own, ENEMY);
  pass(match, CFG.capTime + 1);
  assert.equal(match.pt[first].own, PLAYER);
});

test('a lost sector can be retaken', () => {
  const match = quietMatch();
  take(match, PLAYER, BLUFF);
  match.units = [];
  assert.deepEqual(fallen(take(match, ENEMY, BLUFF)), [[ENEMY, BLUFF]]);
  assert.deepEqual(owners(match), [PLAYER, PLAYER, ENEMY, ENEMY, ENEMY]);
  match.units = [];
  assert.deepEqual(fallen(take(match, PLAYER, BLUFF)), [[PLAYER, BLUFF]]);
  assert.deepEqual(owners(match), [PLAYER, PLAYER, PLAYER, ENEMY, ENEMY]);
});

test('strongpoints go back to the owner of a sector that leaves the front line', () => {
  const match = quietMatch();
  take(match, PLAYER, BLUFF);
  waitForNextSector(match);
  garrison(match, PLAYER, [inSector(VILLAGE)[0]]);
  pass(match, CFG.capTime + 1);
  assert.deepEqual(holders(match, VILLAGE), [PLAYER, ENEMY]);

  match.units = [];
  take(match, ENEMY, BLUFF);
  assert.deepEqual(holders(match, VILLAGE), [ENEMY, ENEMY]);
  assert.equal(match.sectors[VILLAGE].own, ENEMY);
});

test('holding all five sectors wins at once, for either side', () => {
  for (const [side, others] of [
    [PLAYER, [BLUFF, VILLAGE, INLAND_ROAD]],
    [ENEMY, [BLUFF, SEA_WALL, BEACH]],
  ] as const) {
    const match = quietMatch();
    for (const sector of others) {
      assert.equal(match.over, null);
      take(match, side, sector);
      match.units = [];
      waitForNextSector(match);
    }
    assert.equal(match.over?.win, side);
    assert.ok(match.left > 0);
  }
});

test('at 20:00 the side with more sectors wins, and equal sectors are a draw', () => {
  assert.equal(CFG.matchSeconds, 20 * 60);
  const cases: [holder: number, winner: number | null][] = [
    [PLAYER, PLAYER],
    [ENEMY, ENEMY],
    [NOBODY, null],
  ];
  for (const [holder, winner] of cases) {
    const match = quietMatch();
    if (holder !== NOBODY) take(match, holder, BLUFF);
    match.units = [];
    match.hold = 0;
    match.left = 0.5;
    pass(match, 0.4);
    const beforeTheEnd = structuredClone(match);
    pass(match, 1);
    assert.equal(beforeTheEnd.over, null);
    assert.ok(match.over);
    assert.equal(match.over.win, winner);
  }
});

test('the clock runs for 20 minutes, but waits while the guide holds the enemy back', () => {
  const guided = quietMatch();
  pass(guided, 30);
  assert.equal(guided.left, CFG.matchSeconds);

  const match = Sim.newGame(5, 'easy', false);
  pass(match, 30);
  assert.ok(Math.abs(match.left - (CFG.matchSeconds - 30)) < 0.1);
});

test('each sector held adds supplies', () => {
  const earned = (sectorsHeld: number) => {
    const match = quietMatch();
    const owner = (sector: number) => (sector < sectorsHeld ? PLAYER : ENEMY);
    match.sectors.forEach((sector, i) => {
      sector.own = owner(i);
    });
    match.pt.forEach((point, i) => {
      point.own = owner(strongpoints[i].sector);
    });
    const before = match.sd[PLAYER].sup;
    pass(match, 10);
    return match.sd[PLAYER].sup - before;
  };
  assert.ok(Math.abs(earned(4) - earned(2) - 2 * CFG.perSector * 10) < 1e-6);
});

test('the computer takes the open sector and then pushes on', () => {
  const match = Sim.newGame(5, 'easy', false);
  const events = pass(match, 600);
  assert.deepEqual(fallen(events), [
    [ENEMY, BLUFF],
    [ENEMY, SEA_WALL],
    [ENEMY, BEACH],
  ]);
  assert.equal(match.over?.win, ENEMY);
});
