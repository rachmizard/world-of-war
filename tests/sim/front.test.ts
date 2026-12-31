import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tellHistory, tellTurn, tenuresOf, turningPoint } from '../../src/game/frontHistory.ts';
import { Sim, type FrontMark, type Match } from '../../src/sim.ts';

const MINE = 0;
const ENEMY = 1;
const NOBODY = -1;
const [BLUFF, VILLAGE] = [2, 3];
const { sectorNames } = Sim.field('omaha');
const nameOf = (sector: number) => sectorNames[sector];
const START: FrontMark = { t: 0, own: [MINE, MINE, NOBODY, ENEMY, ENEMY] };
const BLUFF_MINE: FrontMark = { t: 60, own: [MINE, MINE, MINE, ENEMY, ENEMY] };
const BLUFF_LOST: FrontMark = { t: 200, own: [MINE, MINE, ENEMY, ENEMY, ENEMY] };
const BLUFF_RETAKEN: FrontMark = { t: 492, own: [MINE, MINE, MINE, ENEMY, ENEMY] };
const VILLAGE_TAKEN: FrontMark = { t: 700, own: [MINE, MINE, MINE, MINE, ENEMY] };

function playToTheEnd(seed: number) {
  const match: Match = Sim.newGame(seed, 'hard', false);
  const falls: { t: number; sector: number; side: number }[] = [];
  while (!match.over) {
    Sim.ai(match, MINE, { think: 1.3, skill: 0.9 });
    Sim.step(match);
    for (const event of match.ev)
      if (event.k === 'sector') falls.push({ t: match.t, sector: event.i, side: event.s });
    match.ev.length = 0;
  }
  return { match, falls };
}

function playUntilASectorIsRetaken() {
  for (let seed = 501; seed < 540; seed++) {
    const played = playToTheEnd(seed);
    if (played.falls.length > 3) return played;
  }
  throw new Error('No match in which a sector was retaken');
}

test('the history holds the start and every sector that fell, and nothing else', () => {
  const { match, falls } = playUntilASectorIsRetaken();
  assert.deepEqual(match.front[0], START);
  assert.deepEqual(
    match.front.slice(1).map(({ t, own }, i) => {
      const sector = own.findIndex((side, at) => side !== match.front[i].own[at]);
      return { t, sector, side: own[sector] };
    }),
    falls,
  );
  assert.deepEqual(
    match.front.at(-1)!.own,
    match.sectors.map(({ own }) => own),
  );
});

test('the history is small and the same after a save in the middle of the match', () => {
  const { match } = playToTheEnd(503);
  assert.ok(JSON.stringify(match.front).length < 600);
  let again: Match = Sim.newGame(503, 'hard', false);
  while (!again.over) {
    Sim.ai(again, MINE, { think: 1.3, skill: 0.9 });
    Sim.step(again);
    again.ev.length = 0;
    if (Math.round(again.t / 0.05) === 4000) again = JSON.parse(JSON.stringify(again));
  }
  assert.deepEqual(again.front, match.front);
});

test('the turning point is the last time the winner took the lead', () => {
  const won = [START, BLUFF_MINE, BLUFF_LOST, BLUFF_RETAKEN, VILLAGE_TAKEN];
  assert.deepEqual(turningPoint(won), { t: 492, side: MINE, sector: BLUFF });
  assert.equal(tellTurn(won, nameOf), 'Kamu unggul terus sejak merebut Tebing di 8:12.');
  const lost = [START, BLUFF_MINE, BLUFF_LOST];
  assert.equal(tellTurn(lost, nameOf), 'Musuh unggul terus sejak merebut Tebing di 3:20.');
});

test('a draw has no turning point', () => {
  assert.equal(turningPoint([START]), null);
  assert.equal(tellTurn([START], nameOf), 'Garis depan tidak pernah bergerak.');
});

const LANDING: FrontMark = { t: 0, own: [ENEMY, ENEMY, ENEMY, ENEMY, ENEMY] };
const fallen = (t: number, sectors: number): FrontMark => ({
  t,
  own: LANDING.own.map((own, sector) => (sector < sectors ? MINE : own)),
});
test('an attack that fails is told by where and since when it stopped', () => {
  assert.equal(tellTurn([LANDING], nameOf, MINE), 'Seranganmu tertahan di Pantai sejak awal.');
  assert.equal(turningPoint([LANDING], MINE), null);
  const stopped = [LANDING, ...[1, 2, 3, 4].map((sectors) => fallen(sectors * 150, sectors))];
  assert.equal(
    tellTurn(stopped, nameOf, MINE),
    'Seranganmu tertahan di Jalan pedalaman sejak 10:00.',
  );
  assert.deepEqual(turningPoint(stopped, MINE), { t: 600, side: MINE, sector: VILLAGE });
});

test('an attack that breaks through is told by when the attacker took the lead', () => {
  const won = [LANDING, ...[1, 2, 3, 4, 5].map((sectors) => fallen(sectors * 100, sectors))];
  assert.equal(tellTurn(won, nameOf, MINE), 'Kamu unggul terus sejak merebut Tebing di 5:00.');
});

test('the text names every change and the sectors held after it', () => {
  assert.deepEqual(tellHistory([START, BLUFF_MINE, VILLAGE_TAKEN], 1200, nameOf), [
    '0:00: pertempuran mulai. Kamu 2 sektor, musuh 2, 1 belum dikuasai.',
    '1:00: kamu merebut Tebing. Kamu 3 sektor, musuh 2.',
    '11:40: kamu merebut Desa Vierville. Kamu 4 sektor, musuh 1.',
    '20:00: pertempuran selesai. Kamu 4 sektor, musuh 1.',
  ]);
});

test('every sector has an owner on the chart from the start to the end', () => {
  const tenures = tenuresOf([START, BLUFF_MINE, BLUFF_LOST, BLUFF_RETAKEN, VILLAGE_TAKEN], 900);
  const of = (wanted: number) =>
    tenures.filter(({ sector }) => sector === wanted).map(({ own, from, to }) => [own, from, to]);
  assert.deepEqual(of(BLUFF), [
    [NOBODY, 0, 60],
    [MINE, 60, 200],
    [ENEMY, 200, 492],
    [MINE, 492, 900],
  ]);
  assert.deepEqual(of(VILLAGE), [
    [ENEMY, 0, 700],
    [MINE, 700, 900],
  ]);
});
