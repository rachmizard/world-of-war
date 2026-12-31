import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CFG,
  Sim,
  type Bot,
  type Diff,
  type Kind,
  type Match,
  type Pos,
  type Side,
} from '../../src/sim.ts';
import { nextGoal } from '../../src/game/goal.ts';

const MINE = 0;
const ENEMY = 1;
const [, SEA_WALL, BLUFF, VILLAGE, INLAND_ROAD] = [0, 1, 2, 3, 4];

const { strongpoints, sectorNames } = Sim.field(Sim.newGame(1, 'easy', false).map);
const nameOf = (sector: number) => sectorNames[sector];
const goalOf = (match: Match) => nextGoal(match, nameOf);
const pointsOf = (sector: number) =>
  strongpoints.flatMap((place, i) => (place.sector === sector ? [i] : []));
const give = (match: Match, sector: number, side: number) => {
  match.sectors[sector].own = side;
  for (const i of pointsOf(sector)) match.pt[i] = { own: side, by: -1, p: 0 };
};
const start = () => Sim.newGame(5, 'normal', true);
const armyOf = (...kinds: Kind[]) => {
  const match = start();
  match.units = [];
  kinds.forEach((kind) => Sim.spawn(match, MINE, kind));
  return match;
};

test('the goal counts the strongpoints that are left in the open sector', () => {
  const match = start();
  assert.equal(goalOf(match), 'Rebut 3 titik di Tebing.');
  match.pt[pointsOf(BLUFF)[0]].own = MINE;
  assert.equal(goalOf(match), 'Rebut 2 titik lagi di Tebing.');
});

test('a sector that is still closed is something to prepare for, not to take', () => {
  const match = start();
  give(match, BLUFF, MINE);
  match.sectors[VILLAGE].opensAt = match.t + 30;
  assert.equal(goalOf(match), 'Siapkan regumu. Desa Vierville terbuka 30 detik lagi.');
});

test('a threatened strongpoint comes before a new attack, and a lost one is taken back', () => {
  const match = start();
  give(match, BLUFF, ENEMY);
  const [first] = pointsOf(SEA_WALL);
  match.pt[first] = { own: MINE, by: ENEMY, p: 0.2 };
  assert.equal(goalOf(match), 'Pertahankan titik di Tembok laut.');
  match.pt[first] = { own: ENEMY, by: -1, p: 0 };
  assert.equal(goalOf(match), 'Rebut kembali 1 titik di Tembok laut.');
});

test('without a squad that can capture, the goal is to get one', () => {
  const match = armyOf('tank');
  match.sd[MINE].sup = CFG.U.inf.cost;
  assert.equal(goalOf(match), 'Beli Infanteri untuk merebut titik.');
  match.sd[MINE].sup = 0;
  assert.match(goalOf(match)!, /^Infanteri bisa dibeli \d+ detik lagi\.$/);
  match.sd[MINE].sup = CFG.U.inf.cost;
  Sim.buy(match, MINE, 'inf');
  assert.equal(goalOf(match), `Infanteri tiba ${CFG.U.inf.build} detik lagi.`);
  assert.equal(
    goalOf(armyOf(...Array.from({ length: CFG.popMax }, () => 'tank' as const))),
    'Jaga garis depan dengan tankmu.',
  );
});

test('squads that all retreat are left to recover', () => {
  const match = start();
  match.units.filter(({ s }) => s === MINE).forEach((unit) => Sim.retreat(match, unit));
  assert.equal(goalOf(match), 'Tunggu regumu pulih.');
});

test('the end of the match asks only for what the clock allows', () => {
  const match = start();
  match.left = CFG.capTime - 1;
  assert.equal(goalOf(match), 'Tahan garis depan sampai waktu habis.');
  match.left = 100;
  give(match, BLUFF, MINE);
  assert.equal(goalOf(match), 'Tahan garis depan. Kamu unggul 1 sektor.');
  match.over = { win: MINE, t: match.t };
  assert.equal(goalOf(match), null);
});

function siege(...kinds: Kind[]) {
  const match = armyOf(...kinds);
  for (const sector of [BLUFF, VILLAGE]) give(match, sector, MINE);
  match.t = 300;
  match.sectors[INLAND_ROAD].opensAt = match.t - 1;
  return match;
}
const GUARDED_BY_TWO = 'Markas dijaga 2 senapan mesin. Hancurkan dengan tank atau granat.';
test('an attack on the headquarters that stalls leads to the nests that are left', () => {
  const match = siege('inf');
  assert.equal(goalOf(match), 'Rebut 2 titik di Jalan pedalaman.');
  match.t += 31;
  assert.equal(goalOf(match), GUARDED_BY_TWO);
  const [first, second] = Sim.nestsOf(match, ENEMY);
  first.hp = 0;
  assert.equal(goalOf(match), 'Markas dijaga 1 senapan mesin. Hancurkan dengan tank atau granat.');
  second.hp = 0;
  assert.equal(goalOf(match), 'Rebut 2 titik di Jalan pedalaman.');
});

test('a nest that fires stalls the attack at once, and a capture under way ends the stall', () => {
  const match = siege('inf');
  Sim.nestsOf(match, ENEMY)[0].fire = match.t;
  assert.equal(goalOf(match), GUARDED_BY_TWO);
  match.pt[pointsOf(INLAND_ROAD)[0]] = { own: ENEMY, by: MINE, p: 0.1 };
  assert.equal(goalOf(match), 'Rebut 2 titik di Jalan pedalaman.');
});

test('without a tank or grenades the goal is to buy them, or to take what is possible', () => {
  const match = siege('mg');
  match.t += 31;
  match.sd[MINE].sup = CFG.U.inf.cost;
  assert.equal(
    goalOf(match),
    'Markas dijaga 2 senapan mesin. Beli Infanteri untuk melempar granat.',
  );
  match.sd[MINE].sup = 0;
  assert.equal(goalOf(match), 'Rebut 2 titik di Jalan pedalaman.');
});

const landing = () => Sim.newGame(5, 'normal', true, 'omaha', MINE);
test('an attack starts at the beach, and never asks to hold the front until the end', () => {
  const match = landing();
  assert.equal(goalOf(match), 'Rebut 2 titik di Pantai.');
  match.left = 100;
  assert.equal(goalOf(match), 'Rebut 2 titik di Pantai sebelum waktu habis.');
  for (const sector of [0, SEA_WALL, BLUFF]) give(match, sector, MINE);
  assert.equal(goalOf(match), 'Rebut 2 titik di Desa Vierville sebelum waktu habis.');
  match.left = CFG.capTime - 1;
  assert.equal(goalOf(match), 'Waktu tidak cukup lagi untuk merebut Desa Vierville.');
});

test('a strongpoint won in the attack must be held until its sector falls', () => {
  const match = landing();
  const [first] = pointsOf(0);
  match.pt[first] = { own: MINE, by: ENEMY, p: 0.2 };
  assert.equal(goalOf(match), 'Pertahankan titik di Pantai.');
  match.pt[first] = { own: ENEMY, by: -1, p: 0 };
  assert.equal(goalOf(match), 'Rebut 2 titik di Pantai.');
});

const defence = () => {
  const match = Sim.newGame(5, 'normal', true, 'omaha', ENEMY);
  match.units = [];
  return match;
};
const squadAt = (match: Match, kind: Kind, { x, z }: Pos) => {
  Sim.spawn(match, MINE, kind);
  Object.assign(match.units.at(-1)!, { x, z });
};
const attackBeach = (match: Match, share: number) => {
  match.t = CFG.breakthrough.prepareSeconds;
  for (const i of pointsOf(INLAND_ROAD)) {
    match.pt[i] = { own: MINE, by: ENEMY, p: share };
    Sim.spawn(match, ENEMY, 'inf');
    Object.assign(match.units.at(-1)!, { x: strongpoints[i].x, z: strongpoints[i].z });
  }
};
const goalOfGermany = (match: Match) =>
  nextGoal(match, (sector) => sectorNames.toReversed()[sector]);

test('the preparation asks for a guard on every strongpoint before the landing', () => {
  const match = defence();
  const [first, second] = pointsOf(INLAND_ROAD).map((i) => strongpoints[i]);
  squadAt(match, 'inf', first);
  assert.equal(
    goalOfGermany(match),
    'Jaga 1 titik kosong di Pantai. Musuh mendarat 60 detik lagi.',
  );
  squadAt(match, 'mg', second);
  match.t = 20;
  assert.equal(goalOfGermany(match), 'Perkuat Pantai. Musuh mendarat 40 detik lagi.');
  match.t = CFG.breakthrough.prepareSeconds;
  assert.equal(goalOfGermany(match), 'Tahan 2 titik di Pantai.');
});

test('the defender holds while help can arrive in time, and falls back when it cannot', () => {
  const match = defence();
  squadAt(match, 'inf', { x: 0, z: -40 });
  attackBeach(match, 0.2);
  assert.equal(goalOfGermany(match), 'Pertahankan 2 titik di Pantai.');
  attackBeach(match, 0.9);
  assert.equal(goalOfGermany(match), 'Pantai hampir jatuh. Siapkan pertahanan di Tembok laut.');
  squadAt(match, 'tank', { x: 0, z: -60 });
  assert.equal(goalOfGermany(match), 'Pantai hampir jatuh. Mundur ke Tembok laut.');
});

test('a strongpoint that no enemy takes any more is not given up', () => {
  const match = defence();
  squadAt(match, 'inf', { x: 0, z: 40 });
  attackBeach(match, 0.9);
  match.units = match.units.filter(({ s }) => s === MINE);
  assert.doesNotMatch(goalOfGermany(match)!, /hampir jatuh/);
});

test('without squads the defender falls back from a lost sector, or buys for the front', () => {
  const match = defence();
  attackBeach(match, 0.9);
  assert.equal(goalOfGermany(match), 'Pantai hampir jatuh. Siapkan pertahanan di Tembok laut.');
  match.units = [];
  match.sd[MINE].sup = CFG.U.inf.cost;
  assert.equal(goalOfGermany(match), 'Beli Infanteri untuk menjaga Pantai.');
});

test('after a sector falls the defender leaves it, then guards the next one', () => {
  const match = defence();
  match.t = 100;
  give(match, INLAND_ROAD, ENEMY);
  match.sectors[VILLAGE].opensAt = match.t + 45;
  squadAt(match, 'inf', { x: 0, z: -60 });
  assert.equal(goalOfGermany(match), 'Mundur ke Tembok laut. Musuh menyerang 45 detik lagi.');
  match.units[0].z = -20;
  assert.equal(
    goalOfGermany(match),
    'Jaga 2 titik kosong di Tembok laut. Musuh menyerang 45 detik lagi.',
  );
});

test('the last sector has nothing behind it, and the last minutes promise the win', () => {
  const match = defence();
  match.t = 600;
  squadAt(match, 'inf', { x: 0, z: 70 });
  for (const sector of [INLAND_ROAD, VILLAGE, BLUFF, SEA_WALL]) give(match, sector, ENEMY);
  assert.equal(goalOfGermany(match), 'Tahan Jalan pedalaman. Ini sektor terakhirmu.');
  match.left = 100;
  assert.equal(goalOfGermany(match), 'Tahan Jalan pedalaman sampai waktu habis, lalu kamu menang.');
});

const canCaptureNow = ({ units }: Match) =>
  units.some(({ s, k, st }) => s === MINE && k !== 'tank' && st !== 'retreat');
const canBreakNests = ({ units }: Match) =>
  units.some(({ s, k, st }) => s === MINE && k !== 'mg' && st !== 'retreat');
const isPossible = (match: Match, goal: string) => {
  if (goal.startsWith('Markas')) {
    const nests = Sim.nestsOf(match, ENEMY).length;
    const isWayOut = goal.includes('Beli')
      ? Sim.can(match, MINE, 'inf') === ''
      : canBreakNests(match);
    return nests > 0 && goal.includes(`dijaga ${nests} `) && isWayOut;
  }
  const sector = sectorNames.findIndex((name) => goal.includes(name));
  const missing = pointsOf(sector).filter((i) => match.pt[i].own !== MINE).length;
  if (/^(Rebut|Pertahankan)/.test(goal) && !canCaptureNow(match)) return false;
  if (goal.startsWith('Rebut'))
    return Sim.isOpen(match, sector) && goal.includes(` ${missing} titik`) && missing > 0;
  if (goal.startsWith('Pertahankan')) return Sim.isOpen(match, sector);
  if (/^(Jaga (?!garis)|Perkuat|Mundur)/.test(goal))
    return match.sectors[sector].own === MINE && !Sim.isOpen(match, sector);
  if (goal.includes('hampir jatuh')) {
    const fallBackTo = sector;
    return match.sectors[fallBackTo].own === MINE && Sim.isOpen(match, fallBackTo + 1);
  }
  if (/^Tahan (?!garis)/.test(goal)) return match.sectors[sector].own === MINE;
  if (goal.startsWith('Siapkan')) return !Sim.isOpen(match, sector);
  if (goal.startsWith('Beli')) return Sim.can(match, MINE, 'inf') === '';
  return true;
};
const STEPS_PER_SECOND = Math.round(1 / CFG.dt);
const SKILLED = { bot: { think: 1.3, skill: 0.9 }, diff: 'hard' } as const;
const NOVICE = { bot: { think: 4, skill: 0.2 }, diff: 'normal' } as const;
const MATCHES: {
  seed: number;
  bot: Bot;
  diff: Diff;
  attacker?: Side;
}[] = [
  ...[11, 12, 13, 14].map((seed) => ({ seed, ...SKILLED })),
  ...[12, 14].map((seed) => ({ seed, ...NOVICE })),
  ...[11, 12].map((seed) => ({ seed, ...SKILLED, attacker: MINE })),
  ...[12, 14].map((seed) => ({ seed, ...NOVICE, attacker: MINE })),
  ...[11, 12].map((seed) => ({ seed, ...SKILLED, attacker: ENEMY })),
  ...[12, 14].map((seed) => ({ seed, ...NOVICE, attacker: ENEMY })),
];
test('over whole matches the goal always names something possible', () => {
  const seen = new Set<string>();
  for (const { seed, bot, diff, attacker } of MATCHES) {
    const match = Sim.newGame(seed, diff, false, 'omaha', attacker);
    for (let step = 0; !match.over; step++) {
      Sim.ai(match, MINE, bot);
      Sim.step(match);
      match.ev.length = 0;
      if (!match.over && step % STEPS_PER_SECOND === 0) {
        const goal = goalOf(match)!;
        seen.add(goal.split(' ')[0]);
        assert.ok(isPossible(match, goal), `second ${match.t}: ${goal}`);
      }
    }
  }
  for (const verb of ['Rebut', 'Pertahankan', 'Siapkan', 'Markas', 'Tahan', 'Mundur', 'Jaga'])
    assert.ok(seen.has(verb), verb);
});
