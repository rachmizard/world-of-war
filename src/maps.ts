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
export interface Sector {
  south: number;
  north: number;
  strongpoints: Pos[];
  depots: [forSouth: Pos, forNorth: Pos];
}
export type RoadBend = [controlX: number, controlZ: number, x: number, z: number];
export interface Road {
  relativeWidth: number;
  from: [x: number, z: number];
  bends: RoadBend[];
}
export interface BattleMap {
  attackingTeam: 'america' | 'germany';
  width: number;
  depth: number;
  headquarters: [south: Pos, north: Pos];
  nests: [south: Pos[], north: Pos[]];
  sectors: Sector[];
  sectorNames: string[];
  obstacles: Obstacle[];
  cover: Cover[];
  roads: Road[];
}

const negate = (value: number) => (value === 0 ? 0 : -value);
const mirrored = ({ x, z }: Pos): Pos => ({ x: negate(x), z: negate(z) });
const withMirroredObstacles = ({ obstacles, northernKind }: SectorLayout) =>
  obstacles.flatMap((obstacle) => [
    obstacle,
    { ...obstacle, ...mirrored(obstacle), k: northernKind[obstacle.k] ?? obstacle.k },
  ]);
const withMirroredCover = ({ cover, northernKind }: SectorLayout) =>
  cover.flatMap((southern): Cover[] => {
    const [x, z, wallAngle, kind] = southern;
    return [southern, [negate(x), negate(z), wallAngle, northernKind[kind] ?? kind]];
  });

const withMirroredSectors = (southernSectors: Sector[], middle: Sector) => [
  ...southernSectors,
  middle,
  ...southernSectors
    .map(({ south, north, strongpoints, depots: [forSouth, forNorth] }) => ({
      south: negate(north),
      north: negate(south),
      strongpoints: strongpoints.map(mirrored),
      depots: [mirrored(forNorth), mirrored(forSouth)] satisfies Sector['depots'],
    }))
    .reverse(),
];

interface SectorLayout {
  sector: Sector;
  obstacles: Obstacle[];
  cover: Cover[];
  northernKind: Record<string, string>;
}
const beachAndInlandRoad: SectorLayout = {
  sector: {
    south: 90,
    north: 54,
    strongpoints: [
      { x: -15, z: 62 },
      { x: 15, z: 62 },
    ],
    depots: [
      { x: 4.7, z: 66.2 },
      { x: 4, z: 55.5 },
    ],
  },
  obstacles: [
    { k: 'wreck', x: -23, z: 72, w: 1.6, d: 2.4 },
    { k: 'wreck', x: 5.5, z: 60, w: 1.6, d: 2.4 },
    { k: 'rock', x: 24, z: 58, w: 2.2, d: 1.8 },
    { k: 'rock', x: -25, z: 57, w: 2.2, d: 1.8 },
  ],
  cover: [
    [-15, 58.1, 0, 'sandbags'],
    [-15, 65.9, 0, 'sandbags'],
    [15, 58.1, 0, 'sandbags'],
    [15, 65.9, 0, 'sandbags'],
    [-5, 57, 0, 'sandbags'],
    [23, 69, 0, 'wall'],
    [-6, 68, 0, 'wall'],
  ],
  northernKind: { rock: 'haystack', wall: 'hedgebank' },
};
const seaWallAndVillage: SectorLayout = {
  sector: {
    south: 54,
    north: 18,
    strongpoints: [
      { x: -16, z: 37 },
      { x: 13, z: 34 },
    ],
    depots: [
      { x: 6, z: 46 },
      { x: -5.5, z: 28 },
    ],
  },
  obstacles: [
    { k: 'oiltank', x: -24, z: 29, w: 2.6, d: 2.2 },
    { k: 'oiltank', x: -6.5, z: 44, w: 2.6, d: 2.2 },
    { k: 'oiltank', x: 23, z: 42, w: 2.6, d: 2.2 },
    { k: 'wreck', x: 4.5, z: 24, w: 1.6, d: 2.4 },
  ],
  cover: [
    [-16, 33.1, 0, 'sandbags'],
    [-16, 40.9, 0, 'sandbags'],
    [13, 30.1, 0, 'sandbags'],
    [13, 37.9, 0, 'sandbags'],
    [-22, 50, 0, 'wall'],
    [-9, 51, 0, 'wall'],
    [8, 50, 0, 'wall'],
    [22, 51, 0, 'wall'],
    [-3, 23, 0, 'sandbags'],
    [9, 26, 0, 'sandbags'],
  ],
  northernKind: { oiltank: 'house' },
};
const bluff: SectorLayout = {
  sector: {
    south: 18,
    north: -18,
    strongpoints: [
      { x: -18, z: 0 },
      { x: 0, z: 0 },
      { x: 18, z: 0 },
    ],
    depots: [
      { x: -4.8, z: 16.8 },
      { x: 4.8, z: -16.8 },
    ],
  },
  obstacles: [
    { k: 'casemate', x: -10.5, z: 14, w: 2.6, d: 2.2 },
    { k: 'casemate', x: 11, z: 17, w: 2.4, d: 2.6 },
    { k: 'rock', x: -23.5, z: 13, w: 2.2, d: 1.8 },
    { k: 'rock', x: 24, z: 9, w: 1.8, d: 2.2 },
    { k: 'lookout', x: -8.8, z: 3.4, w: 2.3, d: 2.3 },
  ],
  cover: [
    [-18, 3.9, 0, 'sandbags'],
    [0, 3.9, 0, 'sandbags'],
    [18, 3.9, 0, 'sandbags'],
    [-12.6, -1.5, 1.571, 'sandbags'],
    [-24.5, 4, 1.571, 'trench'],
    [4.5, 11.5, 0, 'trench'],
    [-3.5, 14, 0, 'trench'],
    [-18, 17, 0, 'trench'],
    [18, 14, 0, 'trench'],
    [11.8, 6.5, 0.6, 'trench'],
  ],
  northernKind: {},
};
const southernLayouts = [beachAndInlandRoad, seaWallAndVillage, bluff];

const southernNests: Pos[] = [
  { x: -10, z: 76.5 },
  { x: 10, z: 76.5 },
];

const omaha: BattleMap = {
  attackingTeam: 'america',
  width: 60,
  depth: 180,
  headquarters: [
    { x: 0, z: 83 },
    { x: 0, z: -83 },
  ],
  nests: [southernNests, southernNests.map(mirrored)],
  sectors: withMirroredSectors([beachAndInlandRoad.sector, seaWallAndVillage.sector], bluff.sector),
  sectorNames: ['Pantai', 'Tembok laut', 'Tebing', 'Desa Vierville', 'Jalan pedalaman'],
  obstacles: southernLayouts.flatMap(withMirroredObstacles),
  cover: southernLayouts.flatMap(withMirroredCover),
  roads: [
    {
      relativeWidth: 1,
      from: [0, 82],
      bends: [
        [-1, 62, 0, 42],
        [1, 20, 0, 0],
        [-1, -20, 0, -42],
        [1, -62, 0, -82],
      ],
    },
    {
      relativeWidth: 1,
      from: [0, 76],
      bends: [
        [-14, 74, -15, 62],
        [-17, 50, -16, 37],
        [-17, 18, -18, 0],
        [-18, -18, -13, -34],
        [-11, -48, -15, -62],
        [-14, -74, 0, -76],
      ],
    },
    {
      relativeWidth: 1,
      from: [0, 76],
      bends: [
        [14, 74, 15, 62],
        [11, 48, 13, 34],
        [18, 18, 18, 0],
        [17, -18, 16, -37],
        [17, -50, 15, -62],
        [14, -74, 0, -76],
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
