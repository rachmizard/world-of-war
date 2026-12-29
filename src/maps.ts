export interface Pos {
  x: number;
  z: number;
}
export interface Obstacle extends Pos {
  k: string;
  w: number;
  d: number;
}
export type Cover = [x: number, z: number, wallAngle: number, kind: string];
export interface MapPoint extends Pos {
  n: string;
}
export type RoadBend = [controlX: number, controlZ: number, x: number, z: number];
export interface Road {
  relativeWidth: number;
  from: [x: number, z: number];
  bends: RoadBend[];
}
export interface BattleMap {
  width: number;
  depth: number;
  headquarters: [south: Pos, north: Pos];
  points: MapPoint[];
  obstacles: Obstacle[];
  cover: Cover[];
  roads: Road[];
}

const negate = (value: number) => (value === 0 ? 0 : -value);
const NORTHERN_KIND: Record<string, string> = { house: 'oiltank' };
const withMirroredObstacles = (southernHalf: Obstacle[]) =>
  southernHalf.flatMap((obstacle) => [
    obstacle,
    {
      ...obstacle,
      x: negate(obstacle.x),
      z: negate(obstacle.z),
      k: NORTHERN_KIND[obstacle.k] ?? obstacle.k,
    },
  ]);
const withMirroredCover = (southernHalf: Cover[]) =>
  southernHalf.flatMap((cover): Cover[] => {
    const [x, z, wallAngle, kind] = cover;
    return [cover, [negate(x), negate(z), wallAngle, kind]];
  });

const omaha: BattleMap = {
  width: 60,
  depth: 88,
  headquarters: [
    { x: 0, z: 37 },
    { x: 0, z: -37 },
  ],
  points: [
    { n: 'A', x: -18, z: 0 },
    { n: 'B', x: 0, z: 0 },
    { n: 'C', x: 18, z: 0 },
  ],
  obstacles: withMirroredObstacles([
    { k: 'house', x: -10.5, z: 14, w: 2.6, d: 2.2 },
    { k: 'house', x: 11, z: 17, w: 2.4, d: 2.6 },
    { k: 'rock', x: -23.5, z: 13, w: 2.2, d: 1.8 },
    { k: 'rock', x: 24, z: 9, w: 1.8, d: 2.2 },
    { k: 'derrick', x: -8.8, z: 3.4, w: 2.3, d: 2.3 },
    { k: 'wreck', x: 4.5, z: 24, w: 1.6, d: 2.4 },
  ]),
  cover: withMirroredCover([
    [-18, 3.9, 0, 'sandbags'],
    [0, 3.9, 0, 'sandbags'],
    [18, 3.9, 0, 'sandbags'],
    [-12.6, -1.5, 1.571, 'sandbags'],
    [-24.5, 4, 1.571, 'wall'],
    [4.5, 11.5, 0, 'wall'],
    [-3.5, 14, 0, 'wall'],
    [-18, 17, 0, 'wall'],
    [18, 14, 0, 'wall'],
    [11.8, 6.5, 0.6, 'wall'],
    [-3, 23, 0, 'sandbags'],
    [9, 26, 0, 'sandbags'],
  ]),
  roads: [
    {
      relativeWidth: 1,
      from: [0, 36],
      bends: [
        [-1, 18, 0, 0],
        [1, -18, 0, -36],
      ],
    },
    {
      relativeWidth: 1,
      from: [0, 30],
      bends: [
        [-16, 24, -18, 0],
        [-17, -22, 0, -30],
      ],
    },
    {
      relativeWidth: 1,
      from: [0, 30],
      bends: [
        [17, 22, 18, 0],
        [16, -24, 0, -30],
      ],
    },
    {
      relativeWidth: 0.7,
      from: [-18, 0],
      bends: [
        [-9, -2, 0, 0],
        [9, 2, 18, 0],
      ],
    },
  ],
};

export const MAPS: Record<string, BattleMap> = { omaha };
export const FIRST_MAP = 'omaha';
