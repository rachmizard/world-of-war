import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG, Sim, type Kind, type Match, type Pos, type Side } from '../../src/sim.ts';
import {
  BLUFF,
  ENEMY,
  PLAYER,
  SIDES,
  about,
  bringHome,
  build,
  deliver,
  frontSector,
  headquarters,
  homeSector,
  isNear,
  name,
  own,
  pass,
  place,
  strongpoints,
  withGarrison,
} from './kit.ts';

const KINDS: Kind[] = ['inf', 'mg', 'tank'];
const homeward = (side: Side, metres: number) => (side ? -metres : metres);
const outOfTheWay = (side: Side): Pos => ({ x: 25, z: homeward(side, 8) });
const squadsOf = (match: Match, side: Side) => match.units.filter(({ s }) => s === side);
const newest = (match: Match, side: Side) => squadsOf(match, side).at(-1)!;
function supply(match: Match, side: Side, amount = 600) {
  match.sd[side].sup = amount;
}
function atTheFront(side: Side) {
  const { match, sector, garrison } = withGarrison(side, frontSector(side));
  match.units = [];
  supply(match, side);
  return { match, sector, garrison };
}
function withTwoGarrisons(side: Side) {
  const front = atTheFront(side);
  const { match } = front;
  const home = homeSector(side);
  deliver(match, side, home);
  bringHome(match, side);
  Sim.recallTruck(match, side);
  const atHome = build(match, side, home).garrison;
  match.units = [];
  supply(match, side);
  return { ...front, atHome };
}
const lockWith = (match: Match, side: Side, garrison: Pos) =>
  place(match, 1 - side, 'mg', { x: garrison.x, z: garrison.z - homeward(side, 14.5) });
function destroy(match: Match, side: Side) {
  Object.assign(
    match.garrisons.find(({ s }) => s === side)!,
    { hp: 0 },
  );
  return pass(match, CFG.dt);
}
const wait = (match: Match, kind: Kind) => pass(match, CFG.U[kind].build + 2 * CFG.dt);
function takeSector(match: Match, side: Side, sector: number) {
  match.sectors[sector].opensAt = 0;
  strongpoints.forEach((spot, i) => {
    if (spot.sector !== sector) return;
    place(match, side, 'mg', spot);
    Object.assign(match.pt[i], { by: side, p: 0.99 });
  });
  return pass(match, 1);
}

for (const side of SIDES) {
  const other = 1 - side;
  const who = name(side);

  test(`the rally point of the ${who} starts at headquarters`, () => {
    const { match, garrison } = atTheFront(side);
    assert.equal(Sim.rallyPoint(match, side), undefined);
    assert.equal(Sim.arrivalPoint(match, side), undefined);
    Sim.buy(match, side, 'inf');
    const events = about(wait(match, 'inf'), 'spawn');
    assert.deepEqual(events, [{ k: 'spawn', s: side, u: 'inf' }]);
    assert.ok(isNear(newest(match, side), headquarters[side], 8));
    assert.ok(!isNear(newest(match, side), garrison, 15));
  });

  test(`every kind of new squad of the ${who} arrives at the chosen garrison`, () => {
    for (const kind of KINDS) {
      const { match, sector, garrison } = atTheFront(side);
      assert.equal(Sim.setRally(match, side, sector), true);
      assert.equal(Sim.rallyPoint(match, side), garrison);
      assert.equal(Sim.rallyPoint(match, other), undefined);
      Sim.buy(match, side, kind);
      const events = about(wait(match, kind), 'spawn');
      assert.deepEqual(events, [{ k: 'spawn', s: side, u: kind, i: sector }]);
      assert.ok(isNear(newest(match, side), garrison, 7), kind);
    }
  });

  test(`squads of the ${who} can leave every place where they arrive`, () => {
    for (const sector of [homeSector(side), frontSector(side), BLUFF, frontSector(other)]) {
      const { match } = withGarrison(side);
      match.garrisons = [];
      for (const taken of [BLUFF, frontSector(other)]) own(match, side, taken);
      deliver(match, side, sector);
      const { garrison } = build(match, side, sector);
      Sim.setRally(match, side, sector);
      for (const kind of KINDS)
        for (let n = 0; n < 3; n++) {
          match.units = [];
          supply(match, side);
          Sim.buy(match, side, kind);
          wait(match, kind);
          const squad = newest(match, side);
          assert.ok(isNear(squad, garrison, 9), `${kind} in sector ${sector}`);
          Sim.move(match, squad, 0, garrison.z + homeward(side, 14), false);
          const [x, z] = squad.path.at(-1)!;
          pass(match, 15, () => squad.st === 'idle');
          assert.ok(isNear(squad, { x, z }, 2), `${kind} leaves sector ${sector}`);
        }
    }
  });

  test(`a refusal tells the ${who} why it cannot use a sector as rally point`, () => {
    const { match, sector, garrison } = atTheFront(side);
    const enemyHome = homeSector(other);
    assert.deepEqual(Sim.rallyBlock(match, side, homeSector(side)), { why: 'noGarrison' });
    assert.deepEqual(Sim.rallyBlock(match, side, enemyHome), { why: 'notOurs', takeFirst: BLUFF });
    assert.equal(Sim.rallyBlock(match, side, sector), null);
    lockWith(match, side, garrison);
    pass(match, CFG.dt);
    assert.deepEqual(Sim.rallyBlock(match, side, sector), { why: 'locked' });
    for (const refused of [homeSector(side), enemyHome, sector])
      assert.equal(Sim.setRally(match, side, refused), false);
    assert.equal(Sim.rallyPoint(match, side), undefined);
  });

  test(`the ${who} can move the rally point to another garrison and back to headquarters`, () => {
    const { match, sector, garrison, atHome } = withTwoGarrisons(side);
    Sim.setRally(match, side, sector);
    assert.equal(Sim.arrivalPoint(match, side), garrison);
    Sim.setRally(match, side, homeSector(side));
    assert.equal(Sim.arrivalPoint(match, side), atHome);
    Sim.clearRally(match, side);
    assert.equal(Sim.rallyPoint(match, side), undefined);
  });

  test(`while the rally point of the ${who} is locked squads arrive at headquarters, and the choice is kept`, () => {
    const { match, sector, garrison } = atTheFront(side);
    Sim.setRally(match, side, sector);
    Sim.buy(match, side, 'inf');
    pass(match, 2);
    const intruder = lockWith(match, side, garrison);
    assert.equal(about(pass(match, CFG.dt), 'locked').length, 1);
    assert.equal(Sim.rallyPoint(match, side), garrison);
    assert.equal(Sim.arrivalPoint(match, side), undefined);
    const events = about(wait(match, 'inf'), 'spawn');
    assert.deepEqual(events, [{ k: 'spawn', s: side, u: 'inf' }]);
    assert.ok(isNear(newest(match, side), headquarters[side], 8));

    match.units = match.units.filter((u) => u !== intruder);
    pass(match, CFG.dt);
    assert.equal(Sim.arrivalPoint(match, side), garrison);
    Sim.buy(match, side, 'inf');
    wait(match, 'inf');
    assert.ok(isNear(newest(match, side), garrison, 7));
  });

  test(`a destroyed rally point of the ${who} goes back to headquarters for good`, () => {
    const { match, sector, garrison } = atTheFront(side);
    Sim.setRally(match, side, sector);
    const { x, z } = garrison;
    assert.deepEqual(about(destroy(match, side), 'garrisonLost', 'rallyLost'), [
      { k: 'garrisonLost', s: side, i: sector, x, z, why: 'shells' },
      { k: 'rallyLost', s: side, i: sector },
    ]);
    assert.equal(Sim.rallyPoint(match, side), undefined);
    deliver(match, side, sector);
    build(match, side, sector);
    assert.equal(Sim.arrivalPoint(match, side), undefined);
    assert.equal(Sim.setRally(match, side, sector), true);
  });

  test(`the rally point of the ${who} is lost with its sector`, () => {
    const { match, sector } = atTheFront(side);
    Sim.setRally(match, side, sector);
    own(match, other, BLUFF);
    const events = takeSector(match, other, sector);
    assert.equal(match.sectors[sector].own, other);
    assert.equal(about(events, 'rallyLost').length, 1);
    assert.equal(Sim.rallyPoint(match, side), undefined);
  });

  test(`losing another garrison leaves the rally point of the ${who} alone`, () => {
    const { match, garrison, atHome } = withTwoGarrisons(side);
    Sim.setRally(match, side, homeSector(side));
    garrison.hp = 0;
    assert.equal(about(pass(match, CFG.dt), 'rallyLost').length, 0);
    assert.equal(Sim.rallyPoint(match, side), atHome);
  });

  for (const trouble of ['locked', 'destroyed'] as const)
    test(`squads the ${who} has on order arrive once and are paid once when the garrison is ${trouble}`, () => {
      const { match, sector, garrison } = atTheFront(side);
      Sim.setRally(match, side, sector);
      Sim.buy(match, side, 'inf');
      Sim.buy(match, side, 'mg');
      pass(match, 3);
      if (trouble === 'locked') lockWith(match, side, garrison);
      else destroy(match, side);
      const paidUntilNow = match.sd[side].sup;
      const [first] = match.sd[side].q;
      const { t } = first;
      const events = pass(match, CFG.dt);
      assert.equal(match.sd[side].q.length, 2);
      assert.ok(Math.abs(match.sd[side].q[0].t - (t - CFG.dt)) < 1e-9);
      assert.ok(match.sd[side].sup >= Math.min(paidUntilNow, CFG.mostSupplies));
      events.push(...pass(match, CFG.U.inf.build + CFG.U.mg.build));
      assert.deepEqual(about(events, 'spawn'), [
        { k: 'spawn', s: side, u: 'inf' },
        { k: 'spawn', s: side, u: 'mg' },
      ]);
      assert.equal(match.sd[side].q.length, 0);
      assert.equal(squadsOf(match, side).length, 2);
      assert.ok(match.sd[side].sup >= paidUntilNow);
      for (const squad of squadsOf(match, side))
        assert.ok(isNear(squad, headquarters[side], 9), squad.k);
    });

  test(`squads of the ${who} retreat to the nearest of its open garrisons and headquarters`, () => {
    const { match, garrison, atHome } = withTwoGarrisons(side);
    const places: [Pos, Pos][] = [
      [outOfTheWay(side), garrison],
      [{ x: 20, z: atHome.z - homeward(side, 5) }, atHome],
      [{ x: 0, z: headquarters[side].z - homeward(side, 1) }, headquarters[side]],
    ];
    for (const [from, refuge] of places)
      for (const kind of KINDS) {
        match.units = [];
        const squad = place(match, side, kind, from);
        Sim.retreat(match, squad);
        assert.equal(squad.st, 'retreat');
        pass(match, 30, () => squad.st === 'idle');
        assert.ok(isNear(squad, refuge, 9), `${kind} from ${from.z}`);
      }
  });

  test(`a squad of the ${who} does not retreat to a locked garrison or to one of the other side`, () => {
    const { match, garrison } = atTheFront(side);
    const foreign = withGarrison(other, frontSector(other)).garrison;
    match.garrisons.push({ ...foreign, id: match.ids++ });
    lockWith(match, side, garrison);
    pass(match, CFG.dt);
    const squad = place(match, side, 'inf', outOfTheWay(side));
    Sim.retreat(match, squad);
    const [, z] = squad.path.at(-1)!;
    assert.ok(Math.abs(z - headquarters[side].z) < 8);
  });

  test(`a retreating squad of the ${who} picks again when its garrison locks on the way`, () => {
    const { match, garrison, atHome } = withTwoGarrisons(side);
    const squad = place(match, side, 'inf', outOfTheWay(side));
    Sim.retreat(match, squad);
    pass(match, 1);
    assert.equal(squad.st, 'retreat');
    lockWith(match, side, garrison);
    const events = about(pass(match, 2 * CFG.dt), 'rerouted');
    const { id } = squad;
    assert.deepEqual(events, [{ k: 'rerouted', s: side, id, i: homeSector(side) }]);
    atHome.hp = 0;
    const again = about(pass(match, 2 * CFG.dt), 'rerouted');
    assert.deepEqual(again, [{ k: 'rerouted', s: side, id }]);
    assert.equal(squad.st, 'retreat');
    Object.assign(squad, { hp: CFG.U.inf.hp });
    match.units = [squad];
    pass(match, 40, () => squad.st === 'idle');
    assert.ok(isNear(squad, headquarters[side], 9));
  });

  test(`a garrison that opens nearby does not turn a retreating squad of the ${who} around`, () => {
    const { match, garrison } = atTheFront(side);
    const intruder = lockWith(match, side, garrison);
    pass(match, CFG.dt);
    const squad = place(match, side, 'inf', outOfTheWay(side));
    Sim.retreat(match, squad);
    match.units = match.units.filter((u) => u !== intruder);
    const events = pass(match, 40, () => squad.st === 'idle');
    assert.equal(garrison.isLocked, false);
    assert.equal(about(events, 'rerouted').length, 0);
    assert.ok(isNear(squad, headquarters[side], 9));
  });

  test(`squads of the ${who} recover at an open garrison as fast as at headquarters`, () => {
    for (const kind of KINDS) {
      const gain = (match: Match, at: Pos) => {
        match.units = [];
        supply(match, side, 300);
        const squad = place(match, side, kind, at);
        squad.hp = 20;
        pass(match, 3);
        return [squad.hp - 20, match.sd[side].sup];
      };
      const { match, garrison } = atTheFront(side);
      const spot = { x: garrison.x + 5, z: garrison.z + homeward(side, 3) };
      const atGarrison = gain(match, spot);
      const atHeadquarters = gain(match, { x: 3, z: headquarters[side].z });
      assert.ok(atGarrison[0] > 20);
      assert.deepEqual(atGarrison, atHeadquarters, kind);
      const inTheOpen = gain(match, { x: garrison.x - 14, z: garrison.z });
      assert.equal(inTheOpen[0], 0);
    }
  });

  test(`squads of the ${who} do not recover at a locked garrison`, () => {
    const { match, garrison } = atTheFront(side);
    garrison.isLocked = true;
    const squad = place(match, side, 'tank', { x: garrison.x + 6, z: garrison.z });
    squad.hp = 20;
    const intruder = lockWith(match, side, garrison);
    intruder.set = 0;
    pass(match, 2);
    assert.ok(garrison.isLocked && squad.hp <= 20);
  });
}

function orderBuilder(match: Match) {
  const crate = match.crates.find(({ sector }) => match.sectors[sector].own === PLAYER);
  const builder = squadsOf(match, PLAYER).find(({ k }) => k === 'inf');
  if (crate && builder) Sim.workOn(match, builder, crate);
}
test('a rally point is plain data, and a match with it repeats exactly after saving', () => {
  const play = (reload: boolean) => {
    let match = Sim.newGame(11, 'normal', false);
    let arrived = 0;
    let retreats = 0;
    for (let i = 0; i < 3600; i++) {
      if (i === 40) Sim.sendTruck(match, PLAYER, 1);
      if (i % 100 === 0) {
        orderBuilder(match);
        Sim.setRally(match, PLAYER, 1);
        Sim.buy(match, PLAYER, 'inf');
      }
      if (i % 900 === 899)
        for (const u of squadsOf(match, PLAYER)) {
          Sim.retreat(match, u);
          if (u.refuge) retreats++;
        }
      if (reload && i % 60 === 30) match = JSON.parse(JSON.stringify(match));
      Sim.step(match);
      arrived += match.ev.filter((e) => e.k === 'spawn' && e.i === 1).length;
      match.ev.length = 0;
    }
    assert.ok(arrived > 0 && retreats > 0);
    return JSON.stringify(match);
  };
  assert.equal(play(true), play(false));
});

test('the enemy retreats to its open garrisons and headquarters, and rallies at a garrison', () => {
  const match = Sim.newGame(7919, 'normal', false);
  const refuges = new Set<string>();
  let hasRallied = false;
  while (!match.over && match.t < 600) {
    const wasRetreating = new Set(match.units.filter(({ st }) => st === 'retreat'));
    Sim.ai(match, PLAYER, { think: 2, skill: 0.6 });
    Sim.step(match);
    match.ev.length = 0;
    hasRallied ||= !!Sim.arrivalPoint(match, ENEMY);
    for (const u of squadsOf(match, ENEMY)) {
      if (u.st !== 'retreat' || wasRetreating.has(u)) continue;
      const [x, z] = u.path.at(-1)!;
      const garrison = match.garrisons.find(({ id }) => id === u.refuge);
      assert.ok(isNear({ x, z }, garrison ?? headquarters[ENEMY], 9));
      refuges.add(garrison ? 'garrison' : 'headquarters');
    }
  }
  assert.ok(hasRallied);
  assert.ok(refuges.has('garrison'));
});
