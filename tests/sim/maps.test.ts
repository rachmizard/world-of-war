import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAPS, type BattleMap } from '../../src/maps.ts';
import { CFG, Sim, type Kind, type Match } from '../../src/sim.ts';

const SHORT_MAP: BattleMap = {
  attackingTeam: 'america',
  width: 80,
  depth: 100,
  headquarters: [
    { x: 0, z: 43 },
    { x: 0, z: -43 },
  ],
  nests: [[{ x: 8, z: 38 }], [{ x: -8, z: -38 }]],
  sectors: [
    {
      south: 50,
      north: 14,
      strongpoints: [
        { x: -18, z: 20 },
        { x: 18, z: 20 },
      ],
      depots: [
        { x: 0, z: 30 },
        { x: 0, z: 17 },
      ],
    },
    {
      south: 14,
      north: -14,
      strongpoints: [{ x: 0, z: 0 }],
      depots: [
        { x: -8, z: 10 },
        { x: 8, z: -10 },
      ],
    },
    {
      south: -14,
      north: -50,
      strongpoints: [
        { x: -18, z: -20 },
        { x: 18, z: -20 },
      ],
      depots: [
        { x: 0, z: -17 },
        { x: 0, z: -30 },
      ],
    },
  ],
  sectorNames: ['South', 'Middle', 'North'],
  obstacles: [{ k: 'house', x: 6, z: 11, w: 4, d: 2 }],
  cover: [[34, 30, 0, 'wall']],
  roads: [],
};
MAPS.short = SHORT_MAP;

const KINDS: Kind[] = ['inf', 'mg', 'tank'];
const newMatch = (map?: string) => Sim.newGame(5, 'normal', true, map);
const passSeconds = (match: Match, seconds: number) => {
  const end = match.t + seconds;
  while (match.t < end) Sim.step(match);
};

test('a match names its map, and starts with the strongpoints and headquarters of that map', () => {
  const omaha = newMatch();
  const short = newMatch('short');

  assert.equal(omaha.map, 'omaha');
  assert.equal(omaha.pt.length, 11);
  assert.deepEqual([omaha.units[0].z, omaha.units[2].z], [78, -78]);

  assert.equal(short.map, 'short');
  assert.equal(short.pt.length, 5);
  assert.deepEqual([short.units[0].z, short.units[2].z], [38, -38]);
});

test('Omaha is 60 by 180 m, with 2, 2, 3, 2 and 2 strongpoints from the sea inland', () => {
  const { width, depth, sectors, sectorNames } = Sim.field('omaha');

  assert.deepEqual([width, depth], [60, 180]);
  assert.deepEqual(
    sectors.map(({ strongpoints }) => strongpoints.length),
    [2, 2, 3, 2, 2],
  );
  assert.equal(sectorNames.length, sectors.length);
  let previousEdge = 90;
  for (const { south, north, strongpoints } of sectors) {
    assert.equal(south, previousEdge);
    previousEdge = north;
    for (const { z } of strongpoints) assert.ok(z < south && z > north);
  }
  assert.equal(previousEdge, -90);
});

test('Omaha gives both sides the same layout', () => {
  const { sectors, obstacles, slots } = Sim.field('omaha');
  const spot = (x: number, z: number) => `${(x + 0).toFixed(2)},${(z + 0).toFixed(2)}`;
  const turned = (x: number, z: number) => spot(0 - x, 0 - z);
  const places = [
    sectors.flatMap(({ strongpoints }) => strongpoints),
    slots,
    obstacles.filter(({ k }) => k === 'wreck'),
    obstacles.filter(({ k }) => k !== 'wreck'),
  ];
  for (const group of places)
    assert.deepEqual(
      group.map(({ x, z }) => spot(x, z)).sort(),
      group.map(({ x, z }) => turned(x, z)).sort(),
    );
});

test('infantry walks from one headquarters to the other in about 30 seconds', () => {
  for (const [start, targetZ] of [
    [0, -78],
    [2, 78],
  ]) {
    const match = newMatch();
    const squad = match.units[start];
    match.units = [squad];
    match.nests = [];
    Sim.move(match, squad, 0, targetZ, false);
    while (squad.st === 'move' && match.t < 60) Sim.step(match);

    assert.ok(Math.hypot(squad.x, squad.z - targetZ) < 1, `stopped at ${squad.x}, ${squad.z}`);
    assert.ok(match.t > 27 && match.t < 33, `took ${match.t} s`);
  }
});

test('squads and tanks reach every strongpoint of Omaha together, from both headquarters', () => {
  const { halfWidth, halfDepth, sectors } = Sim.field('omaha');
  for (const strongpoint of sectors.flatMap(({ strongpoints }) => strongpoints))
    for (const side of [0, 1]) {
      const match = newMatch();
      match.units = [];
      KINDS.forEach((kind, i) => Sim.spawn(match, side, kind, (i - 1) * 4));
      match.units.forEach((squad, i) =>
        Sim.move(match, squad, strongpoint.x + (i - 1) * 4, strongpoint.z),
      );
      while (match.units.some(({ st }) => st === 'move') && match.t < 60) {
        Sim.step(match);
        for (const { x, z } of match.units)
          assert.ok(Math.abs(x) <= halfWidth && Math.abs(z) <= halfDepth);
      }
      for (const squad of match.units) {
        const where = `${squad.k} of side ${side} to ${strongpoint.x}, ${strongpoint.z}`;
        assert.equal(squad.st, 'idle', where);
        assert.ok(Sim.D(squad, strongpoint) < CFG.capR + 1, where);
      }
    }
});

test('squads take cover behind the walls of their own map', () => {
  const sendToWall = (map: string) => {
    const match = newMatch(map);
    const [squad] = match.units;
    match.units = [squad];
    Sim.move(match, squad, 34, 30);
    passSeconds(match, 25);
    return squad;
  };

  const onShortMap = sendToWall('short');
  assert.ok(onShortMap.cov >= 0);
  assert.ok(Math.hypot(onShortMap.x - 34, onShortMap.z - 31.25) < 0.2);

  const onOmaha = sendToWall('omaha');
  assert.equal(onOmaha.cov, -1);
  assert.ok(onOmaha.x < 30, 'stays on the narrower map');
});

test('only an obstacle on the map of the match blocks the view', () => {
  const south = { x: 6, z: 15 };
  const north = { x: 6, z: 7 };
  assert.equal(Sim.los(newMatch('short'), south, north), false);
  assert.equal(Sim.los(newMatch('omaha'), south, north), true);
});

test('both sides fight over the middle of their map without leaving it', () => {
  for (const map of ['short', 'omaha']) {
    const { halfWidth, halfDepth, strongpoints, sectors } = Sim.field(map);
    const middle = (sectors.length - 1) / 2;
    const match = Sim.newGame(11, 'hard', false, map);
    const taken = new Set<number>();
    while (!match.over) {
      Sim.ai(match, 0, { think: 1.35, skill: 0.8 });
      Sim.step(match);
      for (const event of match.ev) if (event.k === 'cap') taken.add(event.i);
      match.ev.length = 0;
      for (const { x, z } of match.units)
        assert.ok(Math.abs(x) <= halfWidth && Math.abs(z) <= halfDepth);
    }
    strongpoints.forEach(({ sector }, i) => {
      if (sector === middle) assert.ok(taken.has(i), `${map}: strongpoint ${i}`);
    });
  }
});

test('a match on a map that does not exist is refused', () => {
  assert.throws(() => newMatch('atlantis'), /Unknown map: atlantis/);
});
