import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG, Sim, type Ev, type Kind, type Match, type Pos, type Side } from '../../src/sim.ts';

const PLAYER = 0;
const ENEMY = 1;
const SIDES = [PLAYER, ENEMY];
const BLUFF = 2;
const LAST_SECTOR = 4;
const { sectors, strongpoints, obstacles, headquarters } = Sim.field('omaha');
const homeSector = (side: Side) => (side ? LAST_SECTOR : 0);
const frontSector = (side: Side) => (side ? 3 : 1);
const depot = (side: Side, sector: number) => sectors[sector].depots[side];
const name = (side: Side) => (side ? 'enemy' : 'player');

function quietMatch() {
  const enemyWaits = true;
  const match = Sim.newGame(5, 'normal', enemyWaits);
  match.units = [];
  match.nests = [];
  return match;
}
function place(match: Match, side: Side, kind: Kind, { x, z }: Pos) {
  Sim.spawn(match, side, kind);
  const squad = match.units.at(-1)!;
  Object.assign(squad, { x, z, px: x, pz: z });
  return squad;
}
function own(match: Match, side: Side, sector: number) {
  match.sectors[sector].own = side;
  match.pt.forEach((point, i) => {
    if (strongpoints[i].sector === sector) Object.assign(point, { own: side, by: -1, p: 0 });
  });
}
function pass(match: Match, seconds: number, until: () => boolean = () => false) {
  const happened: Ev[] = [];
  const end = match.t + seconds;
  while (match.t < end - CFG.dt / 2 && !match.over && !until()) {
    Sim.step(match);
    happened.push(...match.ev);
    match.ev.length = 0;
  }
  return happened;
}
const LONGEST_TRIP_SECONDS = 60;
const deliver = (match: Match, side: Side, sector: number) => {
  assert.equal(Sim.sendTruck(match, side, sector), true);
  return pass(match, LONGEST_TRIP_SECONDS, () => !!Sim.crateIn(match, sector));
};
const bringHome = (match: Match, side: Side) =>
  pass(match, LONGEST_TRIP_SECONDS, () => match.trucks[side].st === 'home');
const kindsOf = (events: Ev[]) => events.map(({ k }) => k);
const isNear = (a: Pos, b: Pos, metres: number) => Math.hypot(a.x - b.x, a.z - b.z) < metres;

for (const side of SIDES) {
  test(`the truck of the ${name(side)} sets down a crate, drives home and brings no supplies`, () => {
    const match = quietMatch();
    const alone = quietMatch();
    const sector = frontSector(side);
    const events = deliver(match, side, sector);
    const crate = Sim.crateIn(match, sector)!;
    assert.ok(isNear(crate, depot(side, sector), 0.01));
    assert.deepEqual(events, [{ k: 'crate', s: side, i: sector, x: crate.x, z: crate.z }]);
    bringHome(match, side);
    assert.ok(isNear(match.trucks[side], headquarters[side], 10));
    pass(alone, match.t);
    assert.ok(Math.abs(match.sd[side].sup - alone.sd[side].sup) < 0.1);
  });

  test(`the truck of the ${name(side)} waits at home while its sector has a crate, then goes again`, () => {
    const match = quietMatch();
    const sector = frontSector(side);
    deliver(match, side, sector);
    bringHome(match, side);
    pass(match, 30);
    assert.equal(match.trucks[side].st, 'home');
    assert.equal(match.crates.length, 1);

    match.crates = [];
    pass(match, 1);
    assert.equal(match.trucks[side].st, 'out');
    pass(match, LONGEST_TRIP_SECONDS);
    assert.ok(Sim.crateIn(match, sector));
  });

  test(`the truck of the ${name(side)} serves only its own sectors, and says which to take first`, () => {
    const match = quietMatch();
    const beyond = side ? 1 : 3;
    for (const sector of [BLUFF, beyond]) {
      assert.deepEqual(Sim.truckBlock(match, side, sector), { why: 'notOurs', takeFirst: BLUFF });
      assert.equal(Sim.sendTruck(match, side, sector), false);
    }
    assert.equal(match.trucks[side].sector, -1);
    own(match, side, BLUFF);
    assert.equal(Sim.truckBlock(match, side, BLUFF), null);
    deliver(match, side, BLUFF);
    assert.ok(Sim.crateIn(match, BLUFF));
  });

  test(`infantry of the ${name(side)} loots an enemy crate in 6 seconds for 60 supplies`, () => {
    assert.deepEqual([CFG.crate.lootSeconds, CFG.crate.lootSupplies], [6, 60]);
    const match = quietMatch();
    const other = 1 - side;
    const sector = homeSector(other);
    deliver(match, other, sector);
    bringHome(match, other);
    Sim.recallTruck(match, other);
    const crate = Sim.crateIn(match, sector)!;
    place(match, side, 'inf', { x: crate.x, z: crate.z + (side ? -3 : 3) });
    const before = match.sd[side].sup;
    assert.ok(!kindsOf(pass(match, 5.8)).includes('looted'));
    const events = pass(match, 0.4);
    assert.deepEqual(
      events.filter(({ k }) => k === 'looted'),
      [{ k: 'looted', s: side, i: sector, x: crate.x, z: crate.z }],
    );
    assert.equal(match.crates.length, 0);
    const income = (CFG.income + 2 * CFG.perSector) * (side ? CFG.diff.normal.inc : 1) * 6.2;
    const gained = match.sd[side].sup - before - (side ? 0 : income);
    assert.ok(Math.abs(gained - 60) < 1, `${gained}`);
  });
}

test('the truck is not a squad: it takes no place in the army and cannot be found as a squad', () => {
  const match = quietMatch();
  Sim.sendTruck(match, PLAYER, 1);
  pass(match, 3);
  assert.equal(Sim.count(match, PLAYER), 0);
  assert.equal(match.units.length, 0);
  assert.equal(Sim.get(match, match.trucks[PLAYER].id), undefined);
  match.sd[PLAYER].sup = 10_000;
  while (Sim.buy(match, PLAYER, 'inf'));
  assert.equal(Sim.count(match, PLAYER), CFG.popMax);
});

test('a truck on its way can be redirected, and a recalled one drives home with its crate', () => {
  const match = quietMatch();
  Sim.sendTruck(match, PLAYER, 1);
  pass(match, 2);
  assert.equal(Sim.sendTruck(match, PLAYER, 0), true);
  pass(match, LONGEST_TRIP_SECONDS);
  assert.deepEqual(
    match.crates.map(({ sector }) => sector),
    [0],
  );

  Sim.sendTruck(match, PLAYER, 1);
  pass(match, 2);
  assert.equal(Sim.recallTruck(match, PLAYER), true);
  assert.equal(match.trucks[PLAYER].st, 'back');
  bringHome(match, PLAYER);
  pass(match, 20);
  assert.equal(match.trucks[PLAYER].st, 'home');
  assert.equal(match.crates.length, 1);
  assert.equal(Sim.recallTruck(match, PLAYER), false);
});

test('a truck sent to a sector that has a crate drives home and waits', () => {
  const match = quietMatch();
  deliver(match, PLAYER, 0);
  bringHome(match, PLAYER);
  Sim.sendTruck(match, PLAYER, 1);
  pass(match, 3);
  Sim.sendTruck(match, PLAYER, 0);
  assert.equal(match.trucks[PLAYER].st, 'back');
  bringHome(match, PLAYER);
  assert.ok(isNear(match.trucks[PLAYER], headquarters[PLAYER], 10));
});

test('the truck turns back when its sector falls, says so once, and goes again after a retake', () => {
  const match = quietMatch();
  own(match, PLAYER, BLUFF);
  Sim.sendTruck(match, PLAYER, BLUFF);
  pass(match, 3);
  own(match, ENEMY, BLUFF);
  const events = pass(match, 2);
  assert.deepEqual(kindsOf(events), ['truckTurned']);
  assert.equal(match.trucks[PLAYER].st, 'back');
  own(match, PLAYER, BLUFF);
  pass(match, LONGEST_TRIP_SECONDS);
  assert.ok(Sim.crateIn(match, BLUFF));
});

test('an ambushed truck is lost and comes back after 45 seconds to serve the same sector', () => {
  assert.equal(CFG.truck.replaceSeconds, 45);
  for (const kind of ['inf', 'mg', 'tank'] as const) {
    const match = quietMatch();
    Sim.sendTruck(match, PLAYER, 1);
    const ambusher = place(match, ENEMY, kind, { x: 3, z: 52 });
    const isLost = () => match.trucks[PLAYER].st === 'lost';
    const events = pass(match, 20, isLost);
    assert.equal(kindsOf(events).filter((k) => k === 'truckLost').length, 1, kind);
    assert.ok(Math.abs(match.trucks[PLAYER].replacedIn - 45) < 2 * CFG.dt);
    assert.equal(match.sd[PLAYER].lost, 0);
    match.units = match.units.filter((u) => u !== ambusher);

    assert.ok(!kindsOf(pass(match, 44.8)).includes('truckReady'));
    assert.ok(kindsOf(pass(match, 0.4)).includes('truckReady'));
    pass(match, LONGEST_TRIP_SECONDS);
    assert.ok(Sim.crateIn(match, 1), kind);
  }
});

test('a squad can be ordered to attack a truck, and loses it as a target when it is home', () => {
  const match = quietMatch();
  own(match, ENEMY, BLUFF);
  Sim.sendTruck(match, ENEMY, BLUFF);
  const squad = place(match, PLAYER, 'inf', { x: 0, z: -40 });
  pass(match, 3);
  const truck = match.trucks[ENEMY];
  Sim.attack(match, squad, truck.id);
  pass(match, 15, () => truck.st === 'lost');
  assert.equal(truck.st, 'lost');
  pass(match, 1);
  assert.equal(squad.focus, 0);
});

test('a waiting truck is safe at headquarters', () => {
  const match = quietMatch();
  const truck = match.trucks[PLAYER];
  match.proj.push({ k: 'gren', s: ENEMY, t: 0.1, T: 1, x: truck.x, z: truck.z, fx: 0, fz: 0 });
  pass(match, 1);
  assert.equal(truck.st, 'home');
  assert.equal(truck.hp, CFG.truck.hp);
});

test('with both sides beside a crate nobody can loot it, and the crate says so', () => {
  for (const defender of ['inf', 'mg'] as const) {
    const match = quietMatch();
    deliver(match, ENEMY, LAST_SECTOR);
    const crate = Sim.crateIn(match, LAST_SECTOR)!;
    place(match, PLAYER, 'inf', { x: crate.x + 3, z: crate.z });
    pass(match, 2);
    assert.ok(crate.looted > 0.3);
    const { looted } = crate;
    const guard = place(match, ENEMY, defender, { x: crate.x - 3, z: crate.z });
    for (let i = 0; i < 200; i++) {
      match.units.forEach((u) => Object.assign(u, { hp: 100, sup: 0, st: 'idle', path: [] }));
      pass(match, CFG.dt);
    }
    assert.equal(crate.con, true);
    assert.equal(crate.looted, looted);
    match.units = match.units.filter((u) => u !== guard);
    pass(match, 6);
    assert.ok(!match.crates.includes(crate));
  }
});

test('only infantry that stands still loots, and leaving the crate loses the progress', () => {
  const match = quietMatch();
  deliver(match, ENEMY, LAST_SECTOR);
  const crate = Sim.crateIn(match, LAST_SECTOR)!;
  for (const kind of ['mg', 'tank'] as const) {
    match.units = [];
    place(match, PLAYER, kind, { x: crate.x + 3, z: crate.z });
    pass(match, 8);
    assert.equal(crate.looted, 0);
  }
  match.units = [];
  place(match, PLAYER, 'inf', { x: crate.x + 3, z: crate.z });
  pass(match, 3);
  match.units = [];
  pass(match, 4);
  assert.equal(crate.looted, 0);
});

test('the crate of a fallen sector belongs to its new owner', () => {
  const match = quietMatch();
  deliver(match, PLAYER, 1);
  Sim.recallTruck(match, PLAYER);
  bringHome(match, PLAYER);
  const crate = Sim.crateIn(match, 1)!;
  own(match, ENEMY, BLUFF);
  own(match, ENEMY, 1);
  const guard = place(match, ENEMY, 'inf', crate);
  pass(match, 10);
  assert.equal(crate.looted, 0);
  match.units = match.units.filter((u) => u !== guard);
  place(match, PLAYER, 'inf', crate);
  assert.ok(kindsOf(pass(match, 7)).includes('looted'));
});

test('every depot can be reached, stands clear of the roads to the others, and is the same for both sides', () => {
  const CLEARANCE_METRES = 2.2;
  const CAPTURE_AND_REACH_METRES = CFG.capR + CFG.crate.reach;
  for (const side of SIDES) {
    const depots = sectors.map((_, sector) => depot(side, sector));
    depots.forEach((goal, sector) => {
      const { south, north } = sectors[sector];
      assert.ok(goal.z < south && goal.z > north);
      const twin = depot(1 - side, LAST_SECTOR - sector);
      assert.ok(isNear(twin, { x: -goal.x, z: -goal.z }, 0.01));
      for (const place2 of strongpoints)
        assert.ok(!isNear(goal, place2, CAPTURE_AND_REACH_METRES), `sector ${sector}`);

      const match = quietMatch();
      sectors.forEach((_, i) => own(match, i === homeSector(1 - side) ? 1 - side : side, i));
      if (sector === homeSector(1 - side)) return;
      Sim.sendTruck(match, side, sector);
      const truck = match.trucks[side];
      pass(match, LONGEST_TRIP_SECONDS, () => {
        depots.forEach((other, i) => {
          if (i !== sector)
            assert.ok(!isNear(truck, other, CLEARANCE_METRES), `${side}: ${sector} by ${i}`);
        });
        for (const { x, z, w, d } of obstacles)
          assert.ok(
            Math.abs(truck.x - x) > w + 0.6 || Math.abs(truck.z - z) > d + 0.6,
            `${side} to ${sector}: ${x}, ${z}`,
          );
        return truck.st === 'back' && !truck.path.length;
      });
      assert.ok(Sim.crateIn(match, sector), `sector ${sector}`);
      bringHome(match, side);
      assert.equal(truck.st, 'home');
    });
  }
});

test('supply is plain data that survives saving, and a match with it repeats exactly', () => {
  const play = (reload: boolean) => {
    let match = Sim.newGame(11, 'normal', false);
    for (let i = 0; i < 1200; i++) {
      if (i === 40) Sim.sendTruck(match, PLAYER, 1);
      if (i === 60) Sim.sendTruck(match, ENEMY, 3);
      if (reload && i === 300) match = JSON.parse(JSON.stringify(match));
      Sim.step(match);
      match.ev.length = 0;
    }
    return JSON.stringify(match);
  };
  assert.equal(play(true), play(false));
});
