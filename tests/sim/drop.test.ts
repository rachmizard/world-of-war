import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG, Sim, type DropBlock, type Match, type Side } from '../../src/sim.ts';
import {
  BLUFF,
  ENEMY,
  LAST_SECTOR,
  PLAYER,
  SIDES,
  about,
  bringHome,
  build,
  deliver,
  depot,
  frontSector,
  homeSector,
  isNear,
  kindsOf,
  name,
  own,
  pass,
  place,
  quietMatch,
  withGarrison,
} from './kit.ts';

const { cost, fallSeconds, secondsBetween } = CFG.drop;
const PLENTY = 500;
const JUST_LANDED = fallSeconds + CFG.dt;
function richMatch(match = quietMatch()) {
  for (const side of match.sd) side.sup = PLENTY;
  return match;
}
function richLanding(attacker: Side) {
  const enemyWaits = true;
  const match = richMatch(Sim.newGame(5, 'normal', enemyWaits, 'omaha', attacker));
  match.t += Sim.preparationLeft(match);
  match.units = [];
  match.nests = [];
  return match;
}
const reasonOf = (match: Match, side: Side, sector: number): DropBlock['why'] | undefined =>
  Sim.dropBlock(match, side, sector)?.why;
function dropNow(match: Match, side: Side, sector: number) {
  assert.equal(Sim.callDrop(match, side, sector), true);
  return pass(match, JUST_LANDED);
}

for (const side of SIDES) {
  const foe = 1 - side;
  const front = frontSector(side);

  test(`the ${name(side)} pays for a drop, and its crate lands 10 seconds later`, () => {
    assert.equal(fallSeconds, 10);
    const match = richMatch();
    const before = match.sd[side].sup;
    assert.equal(Sim.callDrop(match, side, front), true);
    assert.equal(before - match.sd[side].sup, cost);
    assert.deepEqual(match.ev, [{ k: 'dropCalled', s: side, i: front, ...depot(side, front) }]);
    pass(match, fallSeconds - 0.1);
    assert.equal(match.crates.length, 0);
    assert.ok(isNear(match.drops[0], depot(side, front), 0.01));
    const events = pass(match, 0.2);
    assert.deepEqual(about(events, 'crate'), [
      { k: 'crate', s: side, i: front, ...depot(side, front), isByAir: true },
    ]);
    assert.equal(match.drops.length, 0);
    assert.ok(isNear(Sim.crateIn(match, front)!, depot(side, front), 0.01));
  });

  test(`the ${name(side)} waits 2 minutes between calls, also after a landing`, () => {
    assert.equal(secondsBetween, 120);
    const match = richMatch();
    dropNow(match, side, front);
    const block = Sim.dropBlock(match, side, homeSector(side));
    assert.ok(block?.why === 'coolingDown');
    assert.ok(Math.abs(block.secondsLeft - (secondsBetween - JUST_LANDED)) < 0.1);
    assert.equal(Sim.callDrop(match, side, homeSector(side)), false);
    assert.equal(reasonOf(match, foe, homeSector(foe)), undefined);
    pass(match, secondsBetween - JUST_LANDED + CFG.dt);
    assert.equal(Sim.callDrop(match, side, homeSector(side)), true);
  });

  test(`the ${name(side)} reaches its own sectors and the next one to take, no further`, () => {
    const match = richMatch();
    const beyond = side ? 1 : 3;
    for (const sector of [homeSector(side), front, BLUFF])
      assert.equal(Sim.dropBlock(match, side, sector), null);
    for (const sector of [beyond, homeSector(foe)])
      assert.deepEqual(Sim.dropBlock(match, side, sector), { why: 'notOurs', takeFirst: BLUFF });
    assert.equal(Sim.callDrop(match, side, beyond), false);
    own(match, side, BLUFF);
    match.sectors[beyond].opensAt = match.t + CFG.sectorPauseSeconds;
    assert.equal(Sim.dropBlock(match, side, beyond), null);
  });

  test(`a drop too expensive for the ${name(side)} says what is missing`, () => {
    const match = quietMatch();
    match.sd[side].sup = cost - 30;
    assert.deepEqual(Sim.dropBlock(match, side, front), { why: 'tooExpensive', missing: 30 });
    assert.equal(Sim.callDrop(match, side, front), false);
    assert.equal(match.sd[side].sup, cost - 30);
  });

  test(`the ${name(side)} builds from a dropped crate as from one of the truck`, () => {
    const match = richMatch();
    dropNow(match, side, front);
    const { garrison, events } = build(match, side, front);
    assert.ok(kindsOf(events).includes('built'));
    assert.equal(garrison.s, side);
    assert.equal(match.crates.length, 0);
  });

  test(`as attacker the ${name(side)} can drop on the first beach, and the defender on none that fell`, () => {
    const match = richLanding(side);
    const beach = homeSector(side);
    assert.equal(Sim.sendTruck(match, side, beach), false);
    dropNow(match, side, beach);
    own(match, side, beach);
    const { garrison } = build(match, side, beach);
    assert.equal(garrison.s, side);
    assert.deepEqual(Sim.dropBlock(match, foe, beach), { why: 'fallen' });
    assert.equal(reasonOf(match, foe, homeSector(foe)), undefined);
  });

  test(`a crate that the ${name(side)} drops into an enemy sector is the enemy's until it falls`, () => {
    const match = richMatch();
    own(match, foe, BLUFF);
    dropNow(match, side, BLUFF);
    const crate = Sim.crateIn(match, BLUFF)!;
    const waiting = place(match, side, 'inf', crate);
    pass(match, CFG.crate.lootSeconds + 1);
    assert.deepEqual([crate.looted, crate.built], [0, 0]);
    match.units = match.units.filter((u) => u !== waiting);
    assert.equal(build(match, foe, BLUFF).garrison.s, foe);
  });
}

test('the caller cannot loot a drop that waits for its sector, but can once it was lost there', () => {
  const match = richMatch();
  dropNow(match, PLAYER, BLUFF);
  const crate = Sim.crateIn(match, BLUFF)!;
  const squad = place(match, PLAYER, 'inf', crate);
  pass(match, CFG.crate.lootSeconds + 1);
  assert.equal(crate.looted, 0);
  match.units = [];
  own(match, PLAYER, BLUFF);
  pass(match, 1);
  own(match, ENEMY, BLUFF);
  match.units = [squad];
  assert.ok(kindsOf(pass(match, CFG.crate.lootSeconds + 1)).includes('looted'));
});

test('a sector that has a crate, a garrison or a falling drop takes no other', () => {
  const crated = richMatch();
  deliver(crated, PLAYER, 1);
  assert.equal(reasonOf(crated, PLAYER, 1), 'alreadySupplied');
  const { match } = withGarrison(PLAYER, 0);
  assert.equal(reasonOf(richMatch(match), PLAYER, 0), 'alreadySupplied');
  const contested = richMatch();
  assert.equal(Sim.callDrop(contested, ENEMY, BLUFF), true);
  assert.equal(reasonOf(contested, PLAYER, BLUFF), 'alreadySupplied');
  assert.equal(Sim.dropBlock(contested, PLAYER, 1), null);
});

test('the truck leaves a sector to a falling drop and goes there again when it is needed', () => {
  const match = richMatch();
  Sim.sendTruck(match, PLAYER, 1);
  pass(match, 3);
  assert.equal(match.trucks[PLAYER].st, 'out');
  Sim.callDrop(match, PLAYER, 1);
  pass(match, 1);
  assert.equal(match.trucks[PLAYER].st, 'back');
  bringHome(match, PLAYER);
  pass(match, 20);
  assert.equal(match.crates.length, 1);
  match.crates = [];
  pass(match, 1);
  assert.equal(match.trucks[PLAYER].st, 'out');
});

test('a sector that changes hands during the fall gives the crate to its new owner', () => {
  const match = richMatch();
  Sim.callDrop(match, PLAYER, BLUFF);
  pass(match, 5);
  own(match, ENEMY, BLUFF);
  pass(match, JUST_LANDED - 5);
  assert.equal(build(match, ENEMY, BLUFF).garrison.s, ENEMY);
});

test('nobody builds from a crate in a sector without an owner, and only the other side loots it', () => {
  for (const side of SIDES) {
    const match = richMatch();
    dropNow(match, PLAYER, BLUFF);
    const crate = Sim.crateIn(match, BLUFF)!;
    place(match, side, 'inf', crate);
    const events = pass(match, CFG.crate.lootSeconds + 0.1);
    assert.equal(crate.built, 0);
    assert.deepEqual(
      about(events, 'looted').map((e) => 's' in e && e.s),
      side === ENEMY ? [ENEMY] : [],
    );
  }
});

test('with both sides beside a crate without an owner nobody loots it', () => {
  const match = richMatch();
  dropNow(match, PLAYER, BLUFF);
  const crate = Sim.crateIn(match, BLUFF)!;
  place(match, PLAYER, 'inf', { x: crate.x - 3, z: crate.z });
  place(match, ENEMY, 'inf', { x: crate.x + 3, z: crate.z });
  pass(match, 0.5);
  assert.equal(crate.con, true);
  assert.equal(crate.looted, 0);
});

const NEVER_AGAIN = 10_000;
function botMatch(side: Side) {
  const match = richMatch();
  for (const x of [-4, 0, 4]) Sim.spawn(match, side, 'inf', x);
  return match;
}
function think(match: Match, side: Side, seconds: number, skill = 1) {
  const events = [];
  const end = match.t + seconds;
  while (match.t < end) {
    Sim.ai(match, side, { think: 1, skill });
    events.push(...pass(match, CFG.dt));
  }
  return events;
}
for (const side of SIDES) {
  const foe = 1 - side;
  test(`the bot as ${name(side)} lets its truck do the work while the road is open`, () => {
    const match = botMatch(side);
    const events = think(match, side, 60);
    assert.ok(about(events, 'crate').length > 0);
    assert.deepEqual(about(events, 'dropCalled'), []);
  });

  test(`the bot as ${name(side)} calls a drop when its truck is lost, and pays for it`, () => {
    for (const skill of [0.1, 1]) {
      const match = botMatch(side);
      Object.assign(match.trucks[side], { st: 'lost', hp: 0, replacedIn: NEVER_AGAIN });
      const [call] = about(think(match, side, 5, skill), 'dropCalled');
      assert.ok(call && 'i' in call);
      assert.equal(call.i, frontSector(side));
      assert.ok(match.sd[side].dropReadyAt > match.t + 100);
    }
  });

  test(`the bot as ${name(side)} drops behind an ambush, but not beside an enemy`, () => {
    const isCalledWith = (metresBehindDepot: number) => {
      const match = botMatch(side);
      const { x, z } = depot(side, frontSector(side));
      place(match, foe, 'mg', { x, z: z + (side ? -1 : 1) * metresBehindDepot });
      place(match, side, 'mg', { x: x + 4, z: z + (side ? -1 : 1) * (metresBehindDepot + 6) });
      match.units.forEach((u) => Object.assign(u, { hp: 9000 }));
      pass(match, 0.5);
      return about(think(match, side, 1.5), 'dropCalled').some(
        (e) => 'i' in e && e.i === frontSector(side),
      );
    };
    assert.equal(isCalledWith(18), true);
    assert.equal(isCalledWith(5), false);
  });

  test(`the bot as ${name(foe)} loots a drop of the ${name(side)} in a sector without an owner`, () => {
    const match = quietMatch();
    match.sd[side].sup = PLENTY;
    match.sd[foe].sup = 0;
    dropNow(match, side, BLUFF);
    const crate = Sim.crateIn(match, BLUFF)!;
    place(match, foe, 'inf', { x: crate.x, z: crate.z + 9 });
    assert.ok(kindsOf(think(match, foe, 20)).includes('looted'));
  });

  test(`the bot as attacking ${name(side)} drops on the beach once half of it is won`, () => {
    const match = richLanding(side);
    const squad = place(match, side, 'inf', depot(side, homeSector(side)));
    assert.deepEqual(about(think(match, side, 2), 'dropCalled'), []);
    match.units = [squad];
    const [first] = match.pt.flatMap((_, i) =>
      Sim.field(match.map).strongpoints[i].sector === homeSector(side) ? [i] : [],
    );
    match.pt[first].own = side;
    assert.equal(about(think(match, side, 2), 'dropCalled').length, 1);
  });
}

test('before the landing only the defending player can call a drop, and its bot stays on the truck', () => {
  const match = richMatch(Sim.newGame(5, 'hard', false, 'omaha', ENEMY));
  match.units = [];
  const { prepareSeconds } = CFG.breakthrough;
  assert.equal(reasonOf(match, ENEMY, LAST_SECTOR), 'coolingDown');
  assert.deepEqual(about(think(match, PLAYER, 3), 'dropCalled'), []);
  Sim.recallTruck(match, PLAYER);
  dropNow(match, PLAYER, LAST_SECTOR);
  assert.equal(build(match, PLAYER, LAST_SECTOR).garrison.s, PLAYER);
  match.garrisons = [];
  match.units = [];
  assert.deepEqual(about(pass(match, prepareSeconds - match.t - 0.1), 'dropCalled'), []);
  pass(match, 0.2);
  assert.equal(reasonOf(match, ENEMY, LAST_SECTOR), undefined);
});

for (const side of SIDES) {
  const attacker = 1 - side;
  test(`a drop of the defending ${name(side)} goes to the attacker when its sector falls, and can be looted back`, () => {
    const match = richLanding(attacker);
    const beach = homeSector(attacker);
    assert.equal(Sim.callDrop(match, side, beach), true);
    pass(match, 5);
    own(match, attacker, beach);
    pass(match, JUST_LANDED - 5);
    assert.deepEqual(Sim.dropBlock(match, side, beach), { why: 'fallen' });
    const crate = Sim.crateIn(match, beach)!;
    place(match, side, 'inf', crate);
    const looted = about(pass(match, CFG.crate.lootSeconds + 0.1), 'looted');
    assert.deepEqual(
      looted.map((e) => 's' in e && e.s),
      [side],
    );
  });
}

test('a drop in the air survives saving, and the match with it repeats exactly', () => {
  const play = (reload: boolean) => {
    let match = Sim.newGame(11, 'normal', false);
    match.sd[PLAYER].sup = PLENTY;
    for (let i = 0; i < 1200; i++) {
      if (i === 40) assert.ok(Sim.callDrop(match, PLAYER, 1));
      if (reload && i === 140) {
        assert.equal(match.drops.length, 1);
        match = JSON.parse(JSON.stringify(match));
      }
      Sim.step(match);
      match.ev.length = 0;
    }
    return JSON.stringify(match);
  };
  assert.equal(play(true), play(false));
});

test('every place for a drop lies in its sector, on ground that infantry can reach', () => {
  for (const side of SIDES)
    for (let sector = 0; sector <= LAST_SECTOR; sector++) {
      const { x, z } = depot(side, sector);
      const { south, north } = Sim.field('omaha').sectors[sector];
      assert.ok(z < south && z > north);
      const match = quietMatch();
      const squad = place(match, side, 'inf', Sim.field('omaha').headquarters[side]);
      Sim.move(match, squad, x, z, false);
      squad.hp = 9000;
      const [goalX, goalZ] = squad.path.at(-1)!;
      assert.ok(isNear({ x: goalX, z: goalZ }, { x, z }, 0.5));
    }
});
