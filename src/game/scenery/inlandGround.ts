import { field, hyp } from '../core.ts';
import { smooth } from '../materials.ts';

type Spot = [x: number, z: number];
type Crop = 'wheat' | 'plough';
interface Parcel {
  crop: Crop;
  west: number;
  east: number;
  south: number;
  north: number;
}

const [, , bluff, village, inlandRoad] = field.sectors;

const BLUFF_RISES_BY = 3;
const CREST_FROM_THE_FOOT = 20;
const bluffRise = (z: number) =>
  BLUFF_RISES_BY * (1 - smooth(bluff.south - CREST_FROM_THE_FOOT, bluff.south, z));

const turned = (line: Spot[]) => line.map(([x, z]): Spot => [-x, -z]);
const SEAWARD_TRENCHES: Spot[][] = [
  [
    [-29, 14.6],
    [-26, 15.9],
    [-18, 15.75],
    [-14.6, 14],
    [-13, 14.4],
  ],
  [
    [-8, 13.6],
    [-6, 12.75],
    [-1, 12.75],
    [0.8, 10.25],
    [6.6, 10.25],
    [9, 13],
    [9.4, 15.2],
  ],
  [
    [12.8, 15.2],
    [15.4, 12.75],
    [20.6, 12.75],
    [23.5, 13.9],
    [29, 13.4],
  ],
  [
    [-20, 15.7],
    [-19.4, 10],
    [-22.6, 7.2],
    [-23.25, 1],
    [-20.8, -5],
    [-21, -8.6],
    [-18.5, -12.75],
  ],
  [
    [0.8, 10.25],
    [-3.7, 7.4],
    [-4.6, 1.2],
  ],
  [
    [6.6, 10.25],
    [8.6, 5.85],
    [13.2, 9],
    [15.4, 12.75],
  ],
];
const trenches = [...SEAWARD_TRENCHES, ...SEAWARD_TRENCHES.map(turned)];
const trenchLegs = trenches.flatMap((line) =>
  line.slice(1).map((to, i): [Spot, Spot] => [line[i], to]),
);

const TRENCH = { halfFloor: 0.45, halfWidth: 1, depth: 0.6, spoilReach: 2, spoilHeight: 0.2 };
function metresToTrench(x: number, z: number) {
  let nearest = Infinity;
  if (z > bluff.south + TRENCH.spoilReach || z < bluff.north - TRENCH.spoilReach) return nearest;
  for (const [[fromX, fromZ], [toX, toZ]] of trenchLegs) {
    const alongX = toX - fromX;
    const alongZ = toZ - fromZ;
    const share =
      ((x - fromX) * alongX + (z - fromZ) * alongZ) / (alongX * alongX + alongZ * alongZ);
    const reached = Math.min(1, Math.max(0, share));
    nearest = Math.min(nearest, hyp(x - fromX - alongX * reached, z - fromZ - alongZ * reached));
  }
  return nearest;
}
function withTrenches(x: number, z: number, height: number, lowestFloor: number) {
  const metres = metresToTrench(x, z);
  if (metres >= TRENCH.spoilReach) return height;
  if (metres >= TRENCH.halfWidth) {
    const share = (metres - TRENCH.halfWidth) / (TRENCH.spoilReach - TRENCH.halfWidth);
    return height + TRENCH.spoilHeight * Math.sin(share * Math.PI);
  }
  const dug = TRENCH.depth * (1 - smooth(TRENCH.halfFloor, TRENCH.halfWidth, metres));
  return Math.min(height, Math.max(height - dug, lowestFloor));
}

const PATH_SHARE_OF_ROAD = 0.4;
const ROAD_NARROWS_OVER = 7;
const roadWidthOnBluff = (z: number) => {
  const fromEdge = Math.min(bluff.south - z, z - bluff.north);
  return 1 - (1 - PATH_SHARE_OF_ROAD) * smooth(0, ROAD_NARROWS_OVER, fromEdge);
};

const parcel = (crop: Crop, west: number, east: number, south: number, north: number): Parcel => ({
  crop,
  west,
  east,
  south,
  north,
});
const parcels = [
  parcel('wheat', -31, -19, -56, -70),
  parcel('plough', -31, -18, -72.5, -91),
  parcel('plough', -11.5, -3, -56, -73),
  parcel('wheat', 3, 11.5, -57, -73.5),
  parcel('plough', 19, 31, -56, -68),
  parcel('wheat', 18, 31, -70.5, -91),
  parcel('plough', -11, -4.5, -22, -29),
  parcel('plough', 21, 28.5, -44, -51),
  parcel('plough', -29, -22, -31, -37),
  parcel('plough', 4, 10.5, -49.5, -53),
];
const isIn = ({ west, east, south, north }: Parcel, x: number, z: number) =>
  x > west && x < east && z < south && z > north;
const cropAt = (x: number, z: number) => parcels.find((area) => isIn(area, x, z))?.crop;

const EDGE = 3;
const landAt = (x: number, z: number) => {
  const crop = cropAt(x, z);
  return [
    smooth(bluff.north - EDGE, bluff.north + EDGE, z) *
      (1 - smooth(bluff.south - EDGE, bluff.south + EDGE, z)),
    smooth(village.north - EDGE, village.north + EDGE, z) *
      (1 - smooth(village.south - EDGE, village.south + EDGE, z)),
    crop === 'wheat' ? 1 : 0,
    crop === 'plough' ? 1 : 0,
  ];
};

const isOnBluff = (z: number) => z < bluff.south && z > bluff.north;
const isInVillage = (z: number) => z < village.south && z > village.north;

export {
  TRENCH,
  bluff,
  bluffRise,
  cropAt,
  inlandRoad,
  isInVillage,
  isOnBluff,
  landAt,
  metresToTrench,
  roadWidthOnBluff,
  trenchLegs,
  trenches,
  village,
  withTrenches,
};
