import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG, Sim, type Kind, type Match } from '../../src/sim.ts';
import { nextGoal } from '../../src/game/goal.ts';

const MINE = 0;
const ENEMY = 1;
const [, SEA_WALL, BLUFF, VILLAGE] = [0, 1, 2, 3];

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
  assert.equal(goalOf(match), 'Tunggu regumu pulih di markas.');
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

const canCaptureNow = ({ units }: Match) =>
  units.some(({ s, k, st }) => s === MINE && k !== 'tank' && st !== 'retreat');
const isPossible = (match: Match, goal: string) => {
  const sector = sectorNames.findIndex((name) => goal.includes(` ${name}`));
  const missing = pointsOf(sector).filter((i) => match.pt[i].own !== MINE).length;
  if (/^(Rebut|Pertahankan)/.test(goal) && !canCaptureNow(match)) return false;
  if (goal.startsWith('Rebut'))
    return Sim.isOpen(match, sector) && goal.includes(` ${missing} titik`) && missing > 0;
  if (goal.startsWith('Pertahankan')) return Sim.isOpen(match, sector);
  if (goal.startsWith('Siapkan')) return !Sim.isOpen(match, sector);
  if (goal.startsWith('Beli')) return Sim.can(match, MINE, 'inf') === '';
  return true;
};
const STEPS_PER_SECOND = Math.round(1 / CFG.dt);
const BOT = { think: 1.3, skill: 0.9 };
test('over whole matches the goal always names something possible', () => {
  const seen = new Set<string>();
  for (const seed of [11, 12, 13, 14]) {
    const match = Sim.newGame(seed, 'hard', false);
    for (let step = 0; !match.over; step++) {
      Sim.ai(match, MINE, BOT);
      Sim.step(match);
      match.ev.length = 0;
      if (!match.over && step % STEPS_PER_SECOND === 0) {
        const goal = goalOf(match)!;
        seen.add(goal.split(' ')[0]);
        assert.ok(isPossible(match, goal), `second ${match.t}: ${goal}`);
      }
    }
  }
  for (const verb of ['Rebut', 'Pertahankan', 'Siapkan']) assert.ok(seen.has(verb), verb);
});
