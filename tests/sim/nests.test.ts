import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG, Sim, type Ev, type Match, type Nest, type Pos, type Side } from '../../src/sim.ts';
import {
  ENEMY,
  LONGEST_TRIP_SECONDS,
  PLAYER,
  SIDES,
  bringHome,
  deliver,
  depot,
  headquarters,
  homeSector,
  name,
  own,
  pass,
  place,
  quietMatchWithNests as quietMatch,
  strongpoints,
} from './kit.ts';

const NOVICE = { think: 4, skill: 0.2 };

const towardsMiddle = (side: Side) => (side ? 1 : -1);
const inFrontOf = ({ x, z, s }: Nest, metres: number): Pos => ({
  x,
  z: z + towardsMiddle(s) * metres,
});
function openHeadquarters(match: Match, attacker: Side) {
  const sector = homeSector(1 - attacker);
  match.sectors.forEach((state, i) => {
    state.own = i === sector ? 1 - attacker : attacker;
  });
  match.pt.forEach((point, i) =>
    Object.assign(point, { own: match.sectors[strongpoints[i].sector].own, by: -1, p: 0 }),
  );
  return sector;
}
const keepStrongpoints = (match: Match, side: Side) =>
  match.pt.forEach((point, i) => {
    if (strongpoints[i].sector === homeSector(side)) Object.assign(point, { own: side, p: 0 });
  });
const winnerOf = ({ over }: Match) => over?.win;
const lostNests = (events: Ev[]) => events.filter(({ k }) => k === 'nestLost');

for (const side of SIDES) {
  const attacker = 1 - side;

  test(`two nests in front of the headquarters guard the strongpoints of the ${name(side)}`, () => {
    const match = quietMatch();
    const nests = Sim.nestsOf(match, side);
    assert.equal(nests.length, 2);
    for (const nest of nests) {
      assert.ok(Sim.D(nest, headquarters[side]) < 15);
      const guarded = strongpoints.filter(
        (point) =>
          point.sector === homeSector(side) &&
          Sim.D(point, nest) < CFG.nest.rng &&
          Sim.los(match, nest, point),
      );
      assert.equal(guarded.length, 1);
    }
  });

  test(`a nest of the ${name(side)} pins infantry in its reach and leaves a tank unharmed`, () => {
    const match = quietMatch();
    const [nest] = Sim.nestsOf(match, side);
    const squad = place(match, attacker, 'inf', inFrontOf(nest, 14));
    pass(match, 12);
    assert.ok(squad.sup >= CFG.prone, `${squad.sup}`);
    assert.ok(squad.hp < CFG.U.inf.hp);

    const siege = quietMatch();
    const [target] = Sim.nestsOf(siege, side);
    const tank = place(siege, attacker, 'tank', inFrontOf(target, 14));
    pass(siege, 5);
    assert.ok(tank.hp > CFG.U.tank.hp * 0.95);
  });

  test(`rifles and machine guns barely scratch a nest of the ${name(side)} in 2 minutes`, () => {
    const match = quietMatch();
    const [nest] = Sim.nestsOf(match, side);
    const squads = [-3, 0, 3].map((offset, i) => {
      const spot = inFrontOf(nest, 12);
      const kind = i === 1 ? 'mg' : 'inf';
      return place(match, attacker, kind, { x: spot.x + offset, z: spot.z });
    });
    pass(match, 120, () => {
      for (const squad of squads) Object.assign(squad, { hp: CFG.U[squad.k].hp, sup: 0, gcd: 9 });
      return false;
    });
    assert.ok(nest.hp > CFG.nest.hp * 0.25, `${nest.hp}`);
  });

  test(`one tank destroys a nest of the ${name(side)} within 40 seconds, for good`, () => {
    const match = quietMatch();
    const [nest, other] = Sim.nestsOf(match, side);
    const tank = place(match, attacker, 'tank', inFrontOf(nest, 26));
    Sim.attack(match, tank, nest.id);
    const events = pass(match, 40, () => nest.hp <= 0);
    assert.deepEqual(lostNests(events), [{ k: 'nestLost', s: side, x: nest.x, z: nest.z }]);
    assert.equal(tank.focus, nest.id);
    Sim.stop(tank);
    match.units = [];
    pass(match, 200);
    assert.deepEqual(Sim.nestsOf(match, side), [other]);
    assert.equal(Sim.target(match, nest.id), undefined);
  });

  test(`grenades destroy a nest of the ${name(side)}, and a silenced nest stops firing`, () => {
    const match = quietMatch();
    const nests = Sim.nestsOf(match, side);
    const [nest] = nests;
    match.nests = [nest];
    const squads = [-2, 2].map((offset) => {
      const spot = inFrontOf(nest, 13);
      return place(match, attacker, 'inf', { x: spot.x + offset, z: spot.z });
    });
    for (const squad of squads) assert.equal(Sim.grenade(match, squad, nest.x, nest.z), true);
    const events = pass(match, 6);
    assert.equal(lostNests(events).length, 1);
    const after = pass(match, 5);
    assert.ok(!after.some((e) => e.k === 'shot' && e.id === nest.id));
  });

  test(`infantry told to attack a nest of the ${name(side)} walks up and throws by itself`, () => {
    const match = quietMatch();
    const [nest] = Sim.nestsOf(match, side);
    match.nests = [nest];
    const squad = place(match, attacker, 'inf', inFrontOf(nest, 24));
    Sim.attack(match, squad, nest.id);
    const isThrown = () => match.proj.some(({ k }) => k === 'gren');
    pass(match, 12, isThrown);
    assert.ok(isThrown());
    pass(match, CFG.gren.fly + 0.1);
    assert.ok(nest.hp <= CFG.nest.hp / 2, `${nest.hp}`);
  });

  test(`nothing at the headquarters of the ${name(side)} fires once both nests are gone`, () => {
    const match = quietMatch();
    for (const nest of match.nests) nest.hp = 0;
    const { x, z } = headquarters[side];
    const squad = place(match, attacker, 'inf', { x, z: z + towardsMiddle(side) * 6 });
    const events = pass(match, 10);
    assert.ok(!events.some(({ k }) => k === 'shot'));
    assert.equal(squad.hp, CFG.U.inf.hp);
  });

  test(`squads of the ${name(side)} arrive at headquarters until its sector falls`, () => {
    const match = quietMatch();
    const sector = openHeadquarters(match, attacker);
    for (const nest of match.nests) nest.hp = 0;
    const points = strongpoints.flatMap((point, i) => (point.sector === sector ? [i] : []));
    match.pt[points[0]].own = attacker;
    match.sd[side].sup = CFG.U.inf.cost;
    assert.equal(Sim.buy(match, side, 'inf'), true);
    const events = pass(match, CFG.U.inf.build + 0.1);
    assert.ok(events.some((e) => e.k === 'spawn' && e.s === side));
    assert.ok(Sim.D(match.units[0], headquarters[side]) < 10);
    assert.equal(winnerOf(match), undefined);
    match.units = [];
    place(match, attacker, 'inf', strongpoints[points[1]]);
    pass(match, CFG.capTime + 1);
    assert.equal(match.sectors[sector].own, attacker);
    assert.equal(winnerOf(match), attacker);
  });

  for (const kind of ['tank', 'inf'] as const)
    test(`the computer attacks a nest of the ${name(side)} with ${kind === 'tank' ? 'a tank' : 'grenades'}`, () => {
      const match = quietMatch();
      const sector = openHeadquarters(match, attacker);
      const [guarded] = strongpoints.filter((point) => point.sector === sector);
      const squads = [-2, 2].map((offset) => {
        const spot = { x: guarded.x + offset, z: guarded.z + towardsMiddle(side) * 8 };
        return place(match, attacker, kind, spot);
      });
      match.sd[attacker].sup = 0;
      const events = pass(match, 90, () => {
        for (const squad of squads) Object.assign(squad, { hp: CFG.U[kind].hp, sup: 0 });
        match.sd[attacker].ai = Infinity;
        Sim.ai(match, attacker, NOVICE);
        keepStrongpoints(match, side);
        return Sim.nestsOf(match, side).length < 2;
      });
      assert.equal(lostNests(events).length, 1);
    });
}

test('nests are no squads: they fill no place and cannot be found as one', () => {
  const match = quietMatch();
  assert.equal(Sim.count(match, PLAYER), 0);
  const [nest] = Sim.nestsOf(match, PLAYER);
  assert.equal(Sim.get(match, nest.id), undefined);
  assert.equal(Sim.target(match, nest.id), nest);
  match.sd[PLAYER].sup = 10_000;
  while (Sim.buy(match, PLAYER, 'inf'));
  assert.equal(Sim.count(match, PLAYER), CFG.popMax);
});

test('squads walk around a nest, not through it', () => {
  const match = quietMatch();
  const [nest] = Sim.nestsOf(match, PLAYER);
  const squad = place(match, PLAYER, 'inf', { x: nest.x, z: nest.z + 6 });
  Sim.move(match, squad, nest.x, nest.z - 6, false);
  let closest = Infinity;
  pass(match, 10, () => {
    closest = Math.min(closest, Sim.D(squad, nest));
    return squad.st === 'idle';
  });
  assert.ok(squad.z < nest.z - 5);
  assert.ok(closest > CFG.nest.radius, `${closest}`);
});

test('a match with damaged nests survives being saved as JSON', () => {
  const match = quietMatch();
  const [nest] = Sim.nestsOf(match, ENEMY);
  const tank = place(match, PLAYER, 'tank', inFrontOf(nest, 18));
  Sim.attack(match, tank, nest.id);
  pass(match, 5);
  const copy: Match = JSON.parse(JSON.stringify(match));
  assert.deepEqual(copy, match);
  pass(match, 30);
  pass(copy, 30);
  assert.deepEqual(copy, match);
});

function buildAtHome(match: Match, side: Side) {
  const sector = homeSector(side);
  deliver(match, side, sector);
  const builder = place(match, side, 'inf', depot(side, sector));
  pass(match, CFG.garrison.buildSeconds + 2, () => !!Sim.garrisonIn(match, sector));
  match.units = match.units.filter((squad) => squad !== builder);
  bringHome(match, side);
  return Sim.garrisonIn(match, sector)!;
}
const inFrontOfGarrison = (side: Side, { x, z }: Pos, metres: number): Pos => ({
  x,
  z: z + towardsMiddle(side) * metres,
});

for (const side of SIDES) {
  const attacker = 1 - side;

  test(`nests of the ${name(side)} protect the garrison at home from a raid until they are gone`, () => {
    const match = quietMatch();
    const garrison = buildAtHome(match, side);
    assert.equal(garrison.isLocked, false, 'its own nests do not lock it');
    openHeadquarters(match, attacker);
    const raid = () => {
      const raider = place(match, attacker, 'inf', inFrontOfGarrison(side, garrison, 2.5));
      pass(match, CFG.garrison.razeSeconds + 2);
      match.units = match.units.filter((squad) => squad !== raider);
    };
    raid();
    assert.ok(Sim.garrisonIn(match, homeSector(side)));
    for (const nest of match.nests) nest.hp = 0;
    raid();
    assert.equal(Sim.garrisonIn(match, homeSector(side)), undefined);
  });

  test(`a tank at the headquarters of the ${name(side)} fires at the nests before the garrison, unless ordered`, () => {
    const match = quietMatch();
    const garrison = buildAtHome(match, side);
    openHeadquarters(match, attacker);
    const inReachOfBoth = inFrontOfGarrison(side, garrison, 10);
    const tank = place(match, attacker, 'tank', inReachOfBoth);
    pass(match, 1);
    assert.ok(Sim.nestsOf(match, side).some(({ id }) => id === tank.tgt));
    assert.equal(Sim.attack(match, tank, garrison.id), true);
    pass(match, 30, () => garrison.hp < CFG.garrison.hp);
    assert.ok(garrison.hp < CFG.garrison.hp);
  });

  test(`the truck of the ${name(side)} reaches each sector and returns without touching a nest`, () => {
    const roomNeeded = CFG.nest.radius + CFG.truck.radius;
    for (const sector of [0, 1, 2, 3, 4]) {
      const match = quietMatch();
      for (let i = 0; i < match.sectors.length; i++)
        if (i !== homeSector(1 - side)) own(match, side, i);
      if (sector === homeSector(1 - side)) continue;
      const truck = match.trucks[side];
      let closest = Infinity;
      const watch = () => {
        for (const nest of match.nests) closest = Math.min(closest, Sim.D(truck, nest));
        return false;
      };
      assert.equal(Sim.sendTruck(match, side, sector), true);
      pass(match, LONGEST_TRIP_SECONDS * 2, () => watch() || isDone(match, side, sector));
      assert.ok(isDone(match, side, sector), `sector ${sector}`);
      assert.ok(closest > roomNeeded, `${closest} m from a nest on the way to sector ${sector}`);
    }
  });
}
const isDone = (match: Match, side: Side, sector: number) =>
  !!Sim.crateIn(match, sector) && match.trucks[side].st === 'home';

test('a match with nests, garrisons, a crate and a truck on the road continues exactly after a save', () => {
  const match = Sim.newGame(77, 'hard', false);
  own(match, PLAYER, 2);
  buildAtHome(match, PLAYER);
  deliver(match, PLAYER, 1);
  bringHome(match, PLAYER);
  Sim.sendTruck(match, PLAYER, 2);
  Sim.nestsOf(match, PLAYER)[0].hp = CFG.nest.hp / 3;
  Sim.nestsOf(match, ENEMY)[0].hp = 0;
  pass(match, 2);
  assert.equal(match.trucks[PLAYER].st, 'out');
  assert.ok(match.garrisons.length && match.crates.length);
  const restored: Match = JSON.parse(JSON.stringify(match));
  pass(match, 120);
  pass(restored, 120);
  assert.equal(JSON.stringify(restored), JSON.stringify(match));
});
