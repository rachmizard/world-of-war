import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG, Sim, type Ev, type Match, type Side } from '../../src/sim.ts';
import {
  BLUFF,
  ENEMY,
  LAST_SECTOR,
  LONGEST_TRIP_SECONDS,
  PLAYER,
  SIDES,
  bringHome,
  deliver,
  depot,
  frontSector,
  homeSector,
  kindsOf,
  name,
  own,
  pass,
  place,
  quietMatch,
  strongpoints,
} from './kit.ts';

const away = (side: Side, metres: number) => (side ? -metres : metres);
function withCrate(side: Side, sector = homeSector(side)) {
  const match = quietMatch();
  deliver(match, side, sector);
  bringHome(match, side);
  Sim.recallTruck(match, side);
  return { match, sector, crate: Sim.crateIn(match, sector)! };
}
function build(match: Match, side: Side, sector: number) {
  const builder = place(match, side, 'inf', Sim.crateIn(match, sector)!);
  const events = pass(match, CFG.garrison.buildSeconds + 1, () => !!Sim.garrisonIn(match, sector));
  match.units = match.units.filter((u) => u !== builder);
  return { garrison: Sim.garrisonIn(match, sector)!, events };
}
function withGarrison(side: Side, sector = homeSector(side)) {
  const { match } = withCrate(side, sector);
  return { match, sector, ...build(match, side, sector) };
}
const about = (events: Ev[], ...kinds: Ev['k'][]) => events.filter(({ k }) => kinds.includes(k));
const keepAlive = (match: Match) =>
  match.units.forEach((u) => Object.assign(u, { hp: 100, sup: 0, st: 'idle', path: [] }));

test('the numbers are those the player tried in the prototype', () => {
  const { buildSeconds, lockMetres, razeSeconds } = CFG.garrison;
  assert.deepEqual([buildSeconds, lockMetres, razeSeconds], [10, 15, 8]);
});

for (const side of SIDES) {
  const other = 1 - side;

  test(`infantry of the ${name(side)} sent to a crate builds a garrison in 10 seconds`, () => {
    const { match, sector, crate } = withCrate(side);
    const { x, z } = crate;
    const builder = place(match, side, 'inf', { x: x + 12, z });
    assert.equal(Sim.workOn(match, builder, crate), true);
    pass(match, 10, () => crate.built > 0);
    assert.ok(crate.built > 0 && builder.st === 'idle');
    assert.equal(about(pass(match, 9.8), 'built').length, 0);
    assert.ok(crate.built > 0.95);
    const events = pass(match, 0.4);
    assert.deepEqual(events, [{ k: 'built', s: side, i: sector, x, z }]);
    const garrison = Sim.garrisonIn(match, sector)!;
    assert.deepEqual([garrison.s, garrison.x, garrison.z], [side, x, z]);
    assert.equal(garrison.isLocked, false);
    assert.equal(match.crates.length, 0);
  });

  test(`the truck of the ${name(side)} waits while its sector has a garrison, and goes when it is lost`, () => {
    const match = quietMatch();
    const sector = frontSector(side);
    deliver(match, side, sector);
    build(match, side, sector);
    assert.equal(Sim.isSupplied(match, sector), true);
    bringHome(match, side);
    pass(match, 30);
    assert.equal(match.trucks[side].st, 'home');
    assert.equal(match.trucks[side].sector, sector);
    assert.equal(match.crates.length, 0);

    place(match, other, 'inf', depot(side, sector));
    pass(match, 9, () => !Sim.garrisonIn(match, sector));
    match.units = [];
    pass(match, 1);
    assert.equal(match.trucks[side].st, 'out');
    pass(match, LONGEST_TRIP_SECONDS);
    assert.ok(Sim.crateIn(match, sector));
  });

  test(`a refusal tells the ${name(side)} why it cannot build`, () => {
    const { match, sector } = withGarrison(side);
    assert.deepEqual(Sim.buildBlock(match, side, sector), { why: 'alreadyBuilt' });
    assert.deepEqual(Sim.buildBlock(match, side, frontSector(side)), { why: 'noCrate' });
    for (const foreign of [BLUFF, homeSector(other)])
      assert.deepEqual(Sim.buildBlock(match, side, foreign), { why: 'notOurs', takeFirst: BLUFF });
    deliver(match, side, frontSector(side));
    assert.equal(Sim.buildBlock(match, side, frontSector(side)), null);
  });

  test(`a garrison of the ${name(side)} locks while an enemy is within 15 metres`, () => {
    for (const kind of ['inf', 'mg', 'tank'] as const) {
      const { match, sector, garrison } = withGarrison(side);
      const { x, z } = garrison;
      const intruder = place(match, other, kind, { x: x + 15.5, z });
      Object.assign(match.sd[other], { sup: 0 });
      const step = () => {
        Object.assign(garrison, { hp: CFG.garrison.hp });
        return about(pass(match, CFG.dt), 'locked', 'unlocked');
      };
      assert.deepEqual(step(), []);
      Object.assign(intruder, { x: x + 14.5 });
      assert.deepEqual(step(), [{ k: 'locked', s: side, i: sector, x, z }]);
      assert.equal(garrison.isLocked, true);
      assert.deepEqual(step(), []);
      Object.assign(intruder, { x: x + 15.5 });
      assert.deepEqual(step(), [{ k: 'unlocked', s: side, i: sector, x, z }]);
      assert.equal(garrison.isLocked, false);
    }
  });

  test(`infantry left alone at a garrison of the ${name(side)} destroys it in 8 seconds`, () => {
    const { match, sector, garrison } = withGarrison(side);
    const { x, z } = garrison;
    const raider = place(match, other, 'inf', { x, z: z - away(side, 20) });
    assert.equal(Sim.attack(match, raider, garrison.id), true);
    pass(match, 15, () => garrison.razed > 0);
    assert.ok(Sim.D(raider, garrison) < CFG.garrison.reach);
    assert.equal(about(pass(match, 7.8), 'garrisonLost').length, 0);
    assert.deepEqual(about(pass(match, 0.4), 'garrisonLost'), [
      { k: 'garrisonLost', s: side, i: sector, x, z, why: 'raid' },
    ]);
    assert.equal(Sim.garrisonIn(match, sector), undefined);
    pass(match, 1);
    assert.equal(raider.focus, 0);
  });

  test(`a tank destroys a garrison of the ${name(side)} from a distance`, () => {
    const { match, sector, garrison } = withGarrison(side);
    const { x, z } = garrison;
    place(match, other, 'tank', { x, z: z - away(side, 20) });
    const events = pass(match, 20, () => !Sim.garrisonIn(match, sector));
    const lost = about(events, 'garrisonLost');
    assert.deepEqual(lost, [{ k: 'garrisonLost', s: side, i: sector, x, z, why: 'shells' }]);
    assert.equal(about(events, 'locked').length, 0);
    assert.ok(about(events, 'shot').length > 1);
  });

  test(`a garrison of the ${name(side)} is lost with its sector`, () => {
    const sector = frontSector(side);
    const { match, garrison } = withGarrison(side, sector);
    const { x, z } = garrison;
    own(match, other, BLUFF);
    match.sectors[sector].opensAt = 0;
    strongpoints.forEach((spot, i) => {
      if (spot.sector !== sector) return;
      place(match, other, 'mg', spot);
      Object.assign(match.pt[i], { by: other, p: 0.99 });
    });
    const events = pass(match, 1);
    assert.equal(match.sectors[sector].own, other);
    assert.deepEqual(about(events, 'garrisonLost'), [
      { k: 'garrisonLost', s: side, i: sector, x, z, why: 'sector' },
    ]);
    assert.equal(match.garrisons.length, 0);
  });

  test(`with both sides beside a crate of the ${name(side)} building stops, and goes on afterwards`, () => {
    for (const kind of ['inf', 'mg'] as const) {
      const { match, sector, crate } = withCrate(side);
      place(match, side, 'inf', { x: crate.x + 2, z: crate.z });
      pass(match, 4);
      assert.equal(crate.con, false);
      const { built } = crate;
      assert.ok(built > 0.35 && built < 0.45);
      const intruder = place(match, other, kind, { x: crate.x - 3, z: crate.z });
      for (let i = 0; i < 200; i++) {
        keepAlive(match);
        pass(match, CFG.dt);
      }
      assert.equal(crate.con, true);
      assert.equal(crate.built, built);
      match.units = match.units.filter((u) => u !== intruder);
      keepAlive(match);
      pass(match, 7);
      assert.ok(Sim.garrisonIn(match, sector));
    }
  });

  test(`the ${name(side)} can build from the crate of a sector it has taken, from the start`, () => {
    const sector = frontSector(other);
    const { match, crate } = withCrate(other, sector);
    crate.built = 0.9;
    own(match, side, BLUFF);
    strongpoints.forEach((spot, i) => {
      if (spot.sector !== sector) return;
      place(match, side, 'mg', spot);
      Object.assign(match.pt[i], { by: side, p: 0.99 });
    });
    pass(match, 1);
    assert.equal(match.sectors[sector].own, side);
    assert.equal(crate.built, 0);
    match.units = [];
    assert.equal(Sim.buildBlock(match, side, sector), null);
    assert.equal(build(match, side, sector).garrison.s, side);
  });
}

test('building pauses when the builders leave, and only infantry that stands still builds', () => {
  const { match, sector, crate } = withCrate(PLAYER);
  for (const kind of ['mg', 'tank'] as const) {
    place(match, PLAYER, kind, { x: crate.x + 3, z: crate.z });
    pass(match, 3);
    assert.equal(crate.built, 0, kind);
    match.units = [];
  }
  const builder = place(match, PLAYER, 'inf', crate);
  pass(match, 5);
  const { built } = crate;
  assert.ok(built > 0.45);
  Sim.move(match, builder, crate.x + 12, crate.z, false);
  pass(match, 12);
  assert.ok(crate.built - built < 0.01);
  Sim.workOn(match, builder, crate);
  pass(match, 9);
  assert.ok(Sim.garrisonIn(match, sector));
});

test('several squads sent to one crate all stand beside it', () => {
  for (const side of SIDES)
    for (const sector of [homeSector(side), frontSector(side)]) {
      const { match, crate } = withCrate(side, sector);
      const squads = [-12, -4, 4, 12].map((x) => place(match, side, 'inf', { x, z: crate.z + 6 }));
      squads.forEach((squad) => Sim.workOn(match, squad, crate));
      pass(match, 9);
      for (const squad of squads) {
        assert.equal(squad.st, 'idle');
        assert.ok(Sim.D(squad, crate) < CFG.crate.reach);
      }
    }
});

test('one sector never gets a second garrison', () => {
  const { match, sector } = withGarrison(PLAYER);
  const { x, z } = depot(PLAYER, sector);
  match.crates.push({ id: match.ids++, sector, x: x + 3, z, looted: 0, built: 0, con: false });
  place(match, PLAYER, 'inf', { x, z });
  pass(match, 15);
  assert.equal(match.garrisons.length, 1);
  assert.equal(match.crates.length, 1);
  assert.equal(match.crates[0].built, 0);
});

test('a defender beside the garrison stops the raid, and its progress is lost when the raiders leave', () => {
  const { match, sector, garrison } = withGarrison(ENEMY, frontSector(ENEMY));
  const raider = place(match, PLAYER, 'inf', { x: garrison.x + 3, z: garrison.z });
  pass(match, 4);
  const { razed } = garrison;
  assert.ok(razed > 0.45);
  const guard = place(match, ENEMY, 'mg', { x: garrison.x - 3, z: garrison.z });
  for (let i = 0; i < 200; i++) {
    keepAlive(match);
    pass(match, CFG.dt);
  }
  assert.equal(garrison.isDefended, true);
  assert.equal(garrison.razed, razed);
  match.units = match.units.filter((u) => u !== guard && u !== raider);
  pass(match, 5);
  assert.equal(garrison.razed, 0);
  assert.ok(Sim.garrisonIn(match, sector));
});

test('rifles, machine guns and grenades do not destroy a garrison', () => {
  const { match, sector, garrison } = withGarrison(ENEMY);
  const { x, z } = garrison;
  const gunners = place(match, PLAYER, 'mg', { x: x + 3, z });
  assert.equal(Sim.canRaze(gunners), false);
  assert.equal(Sim.attack(match, gunners, garrison.id), false);
  place(match, PLAYER, 'inf', { x: x + 12, z });
  match.proj.push({ k: 'gren', s: PLAYER, t: 0.1, T: 1, x, z, fx: x, fz: z + 9 });
  pass(match, 20);
  assert.equal(Sim.garrisonIn(match, sector), garrison);
  assert.deepEqual([garrison.hp, garrison.razed], [CFG.garrison.hp, 0]);
});

test('a tank prefers squads to a garrison, unless it is ordered to attack the garrison', () => {
  const { match, garrison } = withGarrison(ENEMY);
  const tank = place(match, PLAYER, 'tank', { x: 0, z: garrison.z + 18 });
  const squad = place(match, ENEMY, 'inf', { x: 8, z: garrison.z + 4 });
  pass(match, 2);
  assert.equal(tank.tgt, squad.id);
  assert.equal(Sim.attack(match, tank, garrison.id), true);
  pass(match, 0.5);
  assert.equal(tank.tgt, garrison.id);
});

test('a retreating enemy does not lock a garrison', () => {
  const { match, garrison } = withGarrison(PLAYER);
  const squad = place(match, ENEMY, 'inf', { x: garrison.x + 8, z: garrison.z });
  pass(match, 0.1);
  assert.equal(garrison.isLocked, true);
  Sim.retreat(match, squad);
  assert.deepEqual(kindsOf(about(pass(match, 0.1), 'unlocked')), ['unlocked']);
});

function orderBuilders(match: Match) {
  for (const { s } of match.trucks) {
    const crate = match.crates.find(({ sector }) => match.sectors[sector].own === s);
    const builder = match.units.find((u) => u.s === s && u.k === 'inf' && u.st !== 'retreat');
    if (crate && builder) Sim.workOn(match, builder, crate);
  }
}
test('garrisons are plain data that survives saving, and a match with them repeats exactly', () => {
  const play = (reload: boolean) => {
    let match = Sim.newGame(11, 'normal', false);
    let built = 0;
    for (let i = 0; i < 2400; i++) {
      if (i === 40) Sim.sendTruck(match, PLAYER, 1);
      if (i === 60) Sim.sendTruck(match, ENEMY, LAST_SECTOR);
      if (i % 100 === 0) orderBuilders(match);
      if (reload && i % 600 === 300) match = JSON.parse(JSON.stringify(match));
      Sim.step(match);
      built += about(match.ev, 'built').length;
      match.ev.length = 0;
    }
    assert.ok(built > 0);
    return JSON.stringify(match);
  };
  assert.equal(play(true), play(false));
});
