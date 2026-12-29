import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAPS, type BattleMap } from '../../src/maps.ts';
import { Sim, type Match } from '../../src/sim.ts';

const LONG_MAP: BattleMap = {
  width: 80,
  depth: 180,
  headquarters: [
    { x: 0, z: 83 },
    { x: 0, z: -83 },
  ],
  points: [
    { n: 'A', x: -18, z: 50 },
    { n: 'B', x: 18, z: 50 },
    { n: 'C', x: 0, z: 0 },
    { n: 'D', x: -18, z: -50 },
    { n: 'E', x: 18, z: -50 },
  ],
  obstacles: [{ k: 'house', x: 0, z: 60, w: 4, d: 2 }],
  cover: [[30, 66, 0, 'wall']],
  roads: [],
};
MAPS.long = LONG_MAP;

const newMatch = (map?: string) => Sim.newGame(5, 'normal', true, map);
const passSeconds = (match: Match, seconds: number) => {
  const end = match.t + seconds;
  while (match.t < end) Sim.step(match);
};

test('a match names its map, and starts with the points and headquarters of that map', () => {
  const omaha = newMatch();
  const long = newMatch('long');

  assert.equal(omaha.map, 'omaha');
  assert.equal(omaha.pt.length, 3);
  assert.deepEqual([omaha.units[0].z, omaha.units[2].z], [32, -32]);

  assert.equal(long.map, 'long');
  assert.equal(long.pt.length, 5);
  assert.deepEqual([long.units[0].z, long.units[2].z], [78, -78]);
});

test('infantry walks from one headquarters to the other on a longer map', () => {
  const match = newMatch('long');
  const [squad] = match.units;
  match.units = [squad];
  Sim.move(match, squad, 0, -78, false);
  passSeconds(match, 45);

  assert.equal(squad.st, 'idle');
  assert.ok(Math.hypot(squad.x, squad.z + 78) < 1, `stopped at ${squad.x}, ${squad.z}`);
});

test('squads take cover behind the walls of their own map', () => {
  const sendToWall = (map: string) => {
    const match = newMatch(map);
    const [squad] = match.units;
    match.units = [squad];
    Sim.move(match, squad, 30, 66);
    passSeconds(match, 20);
    return squad;
  };

  const onLongMap = sendToWall('long');
  assert.ok(onLongMap.cov >= 0);
  assert.ok(Math.hypot(onLongMap.x - 30, onLongMap.z - 67.25) < 0.2);

  const onOmaha = sendToWall('omaha');
  assert.equal(onOmaha.cov, -1);
  assert.ok(onOmaha.x < 30 && onOmaha.z < 44, 'stays on the smaller map');
});

test('only an obstacle on the map of the match blocks the view', () => {
  const south = { x: 0, z: 70 };
  const north = { x: 0, z: 50 };
  assert.equal(Sim.los(newMatch('long'), south, north), false);
  assert.equal(Sim.los(newMatch('omaha'), south, north), true);
});

test('both sides fight over every point of a longer map without leaving it', () => {
  const match = Sim.newGame(11, 'hard', false, 'long');
  const taken = new Set<number>();
  while (!match.over && match.t < 600) {
    Sim.ai(match, 0, { think: 1.35, skill: 0.8 });
    Sim.step(match);
    for (const event of match.ev) if (event.k === 'cap') taken.add(event.i);
    match.ev.length = 0;
    for (const squad of match.units) {
      assert.ok(Math.abs(squad.x) <= 40 && Math.abs(squad.z) <= 90);
    }
  }
  assert.deepEqual([...taken].sort(), [0, 1, 2, 3, 4]);
});

test('a match on a map that does not exist is refused', () => {
  assert.throws(() => newMatch('atlantis'), /Unknown map: atlantis/);
});
