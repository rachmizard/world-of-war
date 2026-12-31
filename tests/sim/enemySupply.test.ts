import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG, Sim, type Match, type Pos, type Side } from '../../src/sim.ts';
import {
  ENEMY,
  LONGEST_TRIP_SECONDS,
  SIDES,
  about,
  build,
  depot,
  deliver,
  frontSector,
  headquarters,
  homeSector,
  isNear,
  kindsOf,
  name,
  pass,
  place,
  quietMatch,
  withCrate,
  withGarrison,
} from './kit.ts';

const EXPERT = { think: 1, skill: 1 };
const TIME_TO_REACT = 10;
const FAR_AWAY = { x: 27, z: 0 };

function think(
  match: Match,
  side: Side,
  seconds: number,
  until: () => boolean = () => false,
  bot = EXPERT,
) {
  const end = match.t + seconds;
  const events = [];
  while (match.t < end && !until()) {
    Sim.ai(match, side, bot);
    events.push(...pass(match, CFG.dt));
  }
  return events;
}
const justBehind = (side: Side, { x, z }: Pos, metres: number) => ({
  x,
  z: z + (side ? -metres : metres),
});
const withoutSupplies = (match: Match) => {
  for (const side of match.sd) side.sup = 0;
  return match;
};
const withoutDrops = (match: Match) => {
  for (const side of match.sd) side.dropReadyAt = Infinity;
  return match;
};

for (const side of SIDES) {
  const foe = 1 - side;

  test(`the bot as ${name(side)} supplies its front, builds there and rallies there`, () => {
    const match = quietMatch();
    for (const x of [-4, 0, 4]) Sim.spawn(match, side, 'inf', x);
    const front = frontSector(side);
    const events = think(match, side, 90, () => !!Sim.arrivalPoint(match, side));
    const atTheFront = about(events, 'crate', 'built').filter((e) => 'i' in e && e.i === front);
    assert.deepEqual(kindsOf(atTheFront), ['crate', 'built']);
    assert.equal(Sim.arrivalPoint(match, side)?.sector, front);
  });

  test(`the bot as ${name(side)} gets no crate and no garrison without its truck and drops`, () => {
    const match = quietMatch();
    for (const x of [-4, 0, 4]) Sim.spawn(match, side, 'inf', x);
    Object.assign(match.trucks[side], { st: 'lost', hp: 0, replacedIn: 1000 });
    withoutDrops(match);
    const events = think(match, side, 120);
    assert.deepEqual(about(events, 'crate', 'built'), []);
  });

  test(`the loss of its truck delays the next garrison of the bot as ${name(side)}`, () => {
    const secondsToBuild = (isAmbushed: boolean) => {
      const match = withoutDrops(quietMatch());
      for (const x of [-4, 0, 4]) Sim.spawn(match, side, 'inf', x);
      think(match, side, 4);
      assert.equal(match.trucks[side].st, 'out');
      if (isAmbushed)
        Object.assign(match.trucks[side], {
          st: 'lost',
          hp: 0,
          replacedIn: CFG.truck.replaceSeconds,
        });
      const events = think(match, side, 180, () => !!match.garrisons.length);
      assert.ok(kindsOf(events).includes('built'));
      return match.t;
    };
    const delay = secondsToBuild(true) - secondsToBuild(false);
    assert.ok(delay >= CFG.truck.replaceSeconds - 1, `${delay} s`);
  });

  test(`the bot as ${name(side)} rallies further back while its front garrison is locked`, () => {
    const { match } = withGarrison(side, homeSector(side));
    deliver(match, side, frontSector(side));
    const { garrison } = build(match, side, frontSector(side));
    think(match, side, 2);
    assert.equal(Sim.arrivalPoint(match, side), garrison);
    place(match, foe, 'mg', { x: garrison.x + 8, z: garrison.z });
    think(match, side, 2);
    assert.equal(Sim.arrivalPoint(match, side)?.sector, homeSector(side));
  });

  test(`the bot as ${name(side)} sends its truck where no enemy waits`, () => {
    const match = quietMatch();
    place(match, foe, 'mg', depot(side, frontSector(side)));
    place(match, side, 'mg', justBehind(side, depot(side, frontSector(side)), 12));
    pass(match, 1);
    think(match, side, 2);
    assert.equal(match.trucks[side].sector, homeSector(side));
  });

  test(`the bot as ${name(side)} drives raiders away from its garrison`, () => {
    const { match, garrison } = withGarrison(side, frontSector(side));
    withoutSupplies(match);
    const raider = place(match, foe, 'inf', garrison);
    raider.hp = CFG.U.inf.hp / 2;
    const { x } = headquarters[side];
    for (const offset of [-6, 0, 6])
      place(match, side, 'inf', { x: x + offset, z: garrison.z + (side ? -18 : 18) });
    think(match, side, 30, () => !match.units.includes(raider));
    assert.ok(!match.units.includes(raider));
    assert.ok(match.garrisons.includes(garrison));
  });

  test(`the bot as ${name(side)} raids an unguarded garrison`, () => {
    const { match, garrison } = withGarrison(foe, frontSector(foe));
    withoutSupplies(match);
    place(match, side, 'inf', { x: garrison.x + 14, z: garrison.z });
    const events = think(match, side, 60, () => !match.garrisons.length);
    assert.deepEqual(
      about(events, 'garrisonLost').map((e) => e.k === 'garrisonLost' && e.why),
      ['raid'],
    );
  });

  test(`the bot as ${name(side)} leaves a well guarded garrison alone`, () => {
    const { match, garrison } = withGarrison(foe, homeSector(foe));
    withoutSupplies(match);
    for (const offset of [-4, 0, 4])
      place(match, foe, 'mg', { ...justBehind(side, garrison, 6), x: garrison.x + offset });
    const raider = place(match, side, 'inf', justBehind(side, garrison, 20));
    pass(match, 1);
    think(match, side, 3);
    assert.notEqual(raider.focus, garrison.id);
  });

  test(`the bot as ${name(side)} loots an unguarded crate`, () => {
    const { match, crate } = withCrate(foe, frontSector(foe));
    withoutSupplies(match);
    place(match, side, 'inf', { x: crate.x + 12, z: crate.z });
    const events = think(match, side, 40, () => !match.crates.length);
    assert.deepEqual(
      about(events, 'looted').map((e) => e.k === 'looted' && e.s),
      [side],
    );
  });

  test(`the bot as ${name(side)} hunts a truck that it sees`, () => {
    const match = quietMatch();
    Sim.sendTruck(match, foe, frontSector(foe));
    const truck = match.trucks[foe];
    const hunter = place(match, side, 'inf', justBehind(side, depot(foe, frontSector(foe)), 8));
    pass(match, LONGEST_TRIP_SECONDS, () => !!truck.vis && isNear(truck, hunter, 25));
    const events = think(match, side, LONGEST_TRIP_SECONDS, () => truck.st === 'lost');
    assert.ok(kindsOf(events).includes('truckLost'));
  });
}

for (const side of SIDES) {
  const foe = 1 - side;

  test(`the bot as ${name(side)} keeps its truck at home while enemies hold the only depot in need`, () => {
    const { match } = withGarrison(side, homeSector(side));
    const front = frontSector(side);
    Sim.sendTruck(match, side, front);
    const ambush = place(match, foe, 'inf', depot(side, front));
    const watcher = place(match, side, 'mg', justBehind(side, depot(side, front), 14));
    withoutSupplies(match);
    for (const squad of [ambush, watcher]) squad.hp = 1e6;
    watcher.think = Infinity;
    pass(match, 1);
    const events = think(match, side, 25);
    assert.ok(!kindsOf(events).includes('truckLost'));
    assert.equal(match.trucks[side].st, 'home');
  });

  for (const [level, { think: seconds, skill }] of Object.entries(CFG.diff))
    test(`two squads of the ${level} bot as ${name(side)} save their garrison from a fresh raider`, () => {
      let saved = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const { match, garrison } = withGarrison(side, frontSector(side));
        withoutSupplies(match);
        match.rng = seed * 7919;
        const raider = place(match, foe, 'inf', { x: garrison.x + 14, z: garrison.z });
        for (const offset of [-4, 4])
          place(match, side, 'inf', { ...justBehind(side, garrison, 18), x: garrison.x + offset });
        Sim.attack(match, raider, garrison.id);
        think(match, side, 30, () => !match.garrisons.length, { think: seconds, skill });
        if (match.garrisons.length) saved++;
      }
      assert.ok(saved >= (level === 'easy' ? 8 : 16), `${saved} of 20`);
    });

  test(`the bot as ${name(side)} keeps most squads at the front when a raider or a truck shows up`, () => {
    const { match, garrison } = withGarrison(side, frontSector(side));
    withoutSupplies(match);
    for (let i = 0; i < 6; i++)
      place(match, side, 'inf', { ...justBehind(side, garrison, 20), x: garrison.x - 15 + i * 5 });
    place(match, foe, 'inf', { x: garrison.x + 13, z: garrison.z });
    for (const squad of match.units) squad.hp = 1e6;
    pass(match, 1);
    think(match, side, 4);
    const bound = match.units.filter((u) => u.s === side && u.pt < 0);
    assert.ok(bound.length > 0 && bound.length <= CFG.bot.mostProtectors, `${bound.length}`);

    const hunt = quietMatch();
    Sim.sendTruck(hunt, foe, frontSector(foe));
    const truck = hunt.trucks[foe];
    truck.hp = 1e6;
    const crossing = justBehind(side, depot(foe, frontSector(foe)), 10);
    for (let i = 0; i < 6; i++)
      place(hunt, side, 'inf', { ...crossing, x: crossing.x - 8 + i * 3 });
    pass(hunt, LONGEST_TRIP_SECONDS, () => !!truck.vis);
    think(hunt, side, 4);
    const hunters = hunt.units.filter(({ focus }) => focus === truck.id).length;
    assert.ok(hunters > 0 && hunters <= CFG.bot.mostTruckHunters, `${hunters}`);
  });
}

test('the enemy gives its supply orders by itself, at every level', () => {
  for (const diff of ['easy', 'normal', 'hard'] as const) {
    const match = Sim.newGame(5, diff, true);
    match.units = match.units.filter(({ s }) => s === ENEMY);
    match.nests = [];
    match.hold = 0;
    place(match, 0, 'mg', FAR_AWAY);
    const events = pass(match, 150, () => match.garrisons.some(({ s }) => s === ENEMY));
    assert.ok(kindsOf(events).includes('built'), diff);
  }
});

test('Mudah raids less often than Normal, and Normal less often than Sulit', () => {
  const raidsStarted = (diff: 'easy' | 'normal' | 'hard') => {
    let started = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { match, garrison } = withGarrison(0, frontSector(0));
      match.rng = seed * 7919;
      withoutSupplies(match);
      const raider = place(match, ENEMY, 'inf', { x: garrison.x + 16, z: garrison.z - 6 });
      think(match, ENEMY, TIME_TO_REACT, () => raider.focus === garrison.id, CFG.diff[diff]);
      if (raider.focus === garrison.id) started++;
    }
    return started;
  };
  const [easy, normal, hard] = [raidsStarted('easy'), raidsStarted('normal'), raidsStarted('hard')];
  assert.ok(easy < normal && normal < hard, `${easy}, ${normal}, ${hard} of 60`);
  assert.ok(easy <= 24, `Mudah: ${easy} of 60`);
  assert.ok(hard >= 45, `Sulit: ${hard} of 60`);
});
