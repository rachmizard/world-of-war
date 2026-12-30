import { field, hyp } from '../core.ts';
import type { Part, SceneryKit } from '../world.ts';
import { TRENCH, inlandRoad, metresToTrench, trenchLegs, village } from './inlandGround.ts';

const CONCRETE = '#a19d90';
const DARK_CONCRETE = '#85827a';
const OPENING = '#121210';
const GUN_METAL = '#2a2a28';
const TURF = ['#6f6c3c', '#636437'];
const CHALKY_SOIL = '#a08a60';
const SACKS = ['#a8936a', '#96825b', '#b39e74', '#8d7a56'];
const PLANK = '#7d6646';
const POST = '#4f3f2e';
const STRAW = '#c4a354';
const HEDGE_LEAVES = ['#42552a', '#364825', '#4d5c2e'];
const HEDGE_TUFTS: [x: number, z: number, radius: number][] = [
  [-2, 0.1, 0.42],
  [-1.35, -0.14, 0.6],
  [-0.5, 0.12, 0.46],
  [0.35, -0.05, 0.62],
  [1.2, 0.14, 0.4],
  [1.85, -0.08, 0.54],
];
const FACE_EAST = Math.PI / 2;

const inlandModels = ({ P, box, cyl, rock, prof, rbox, lathe, sack }: SceneryKit) => {
  const casemate = (halfWidth: number, halfDepth: number): Part[] => {
    const front = halfDepth - 0.45;
    return [
      P(
        prof(
          [
            [-halfDepth + 0.25, -0.9],
            [front, -0.9],
            [front, 1.9],
            [-halfDepth + 0.6, 1.9],
          ],
          halfWidth * 2 - 0.9,
          0.08,
        ),
        CONCRETE,
        'concrete',
      ),
      P(
        rbox(halfWidth * 2 - 0.4, 0.45, halfDepth * 2 - 0.4, 0.12),
        DARK_CONCRETE,
        'concrete',
        0,
        2.08,
        0,
      ),
      P(box(halfWidth * 1.15, 0.62, 0.1), OPENING, 'rubber', 0, 1.25, front + 0.06),
      P(box(halfWidth * 1.4, 0.2, 0.4), DARK_CONCRETE, 'concrete', 0, 0.8, front + 0.12),
      P(cyl(0.09, 0.13, 1.5, 8), GUN_METAL, 'steel', 0.2, 1.25, front + 0.55, FACE_EAST),
      P(box(0.8, 1.4, 0.08), OPENING, 'steel', 0.7, 0.75, -halfDepth + 0.33),
      ...[-1, 1].map((side, i) =>
        P(
          rock(1, i + 3, 1),
          TURF[i],
          'soil',
          side * (halfWidth - 0.35),
          0.1,
          -0.1,
          0,
          0,
          0,
          0.6,
          1.5,
          halfDepth,
        ),
      ),
      P(rock(1, 7, 1), TURF[0], 'soil', 0, 2.27, -0.15, 0, 0, 0, halfWidth, 0.36, halfDepth * 0.95),
    ];
  };

  const lookout = (halfWidth: number, halfDepth: number): Part[] => {
    const radius = halfWidth * 0.66;
    return [
      P(rbox(halfWidth * 2 - 0.5, 2.8, halfDepth * 2 - 0.5, 0.12), CONCRETE, 'concrete', 0, 0.4, 0),
      P(cyl(radius, radius, 1.5, 14), CONCRETE, 'concrete', 0, 2.5, 0.1),
      P(cyl(radius + 0.03, radius + 0.03, 0.3, 14), OPENING, 'rubber', 0, 2.72, 0.1),
      P(cyl(radius + 0.12, radius + 0.25, 0.32, 14), DARK_CONCRETE, 'concrete', 0, 3.3, 0.1),
      P(box(halfWidth * 1.1, 0.34, 0.08), OPENING, 'rubber', 0, 1.25, halfDepth - 0.24),
      P(cyl(0.13, 0.13, 1.9, 8), '#4c5138', 'paint', 0, 3.75, 0.1, 0, 0, FACE_EAST),
      P(cyl(0.12, 0.16, 0.35, 8), GUN_METAL, 'steel', 0, 3.55, 0.1),
      P(cyl(0.02, 0.035, 2.8, 5), GUN_METAL, 'steel', -radius + 0.2, 4.6, -0.6),
      P(box(0.75, 1.4, 0.08), OPENING, 'steel', 0.5, 0.8, -halfDepth + 0.24),
      ...[0, 1, 2, 3].map((step) =>
        P(box(0.5, 0.05, 0.05), GUN_METAL, 'steel', -1, 0.5 + step * 0.4, -halfDepth + 0.18),
      ),
      ...[-1, 1].map((side, i) =>
        P(
          rock(1, i + 11, 1),
          TURF[i],
          'soil',
          side * (halfWidth - 0.45),
          -0.1,
          side * 0.4,
          0,
          0,
          0,
          0.6,
          1.1,
          halfDepth * 0.85,
        ),
      ),
    ];
  };

  const haystack = (halfWidth: number, halfDepth: number): Part[] => [
    P(
      lathe(
        [
          [0.84, -0.4],
          [0.92, 0.7],
          [1, 1.35],
          [0.72, 2.05],
          [0.34, 2.6],
          [0.001, 2.85],
        ],
        12,
      ),
      STRAW,
      'wood',
      0,
      0,
      0,
      0,
      0,
      0,
      halfWidth * 0.95,
      1,
      halfDepth * 0.95,
    ),
    P(rock(1, 5, 1), '#b0924a', 'wood', 0, 0, 0, 0, 0, 0, halfWidth, 0.16, halfDepth),
    P(cyl(0.05, 0.05, 1, 5), POST, 'wood', 0, 3, 0),
    ...[-0.22, 0.22].map((x) =>
      P(cyl(0.04, 0.04, 2.5, 5), PLANK, 'wood', x, 1.1, halfDepth * 0.98, -0.2),
    ),
    ...[0, 1, 2, 3].map((rung) =>
      P(
        box(0.44, 0.05, 0.05),
        PLANK,
        'wood',
        0,
        0.4 + rung * 0.5,
        halfDepth * 0.98 + 0.14 - rung * 0.1,
      ),
    ),
  ];

  const hedgebank = (): Part[] => [
    P(rock(1, 4, 1), '#6b5636', 'soil', 0, 0.05, 0, 0, 0, 0, 2.7, 0.45, 0.7),
    P(rock(1, 6, 1), HEDGE_LEAVES[1], 'leaf', 0, 0.5, 0, 0, 0, 0, 2.55, 0.42, 0.5),
    ...HEDGE_TUFTS.map(([x, z, radius], i) =>
      P(
        rock(radius, i * 3 + 2, 1),
        HEDGE_LEAVES[i % 3],
        'leaf',
        x,
        0.66,
        z,
        i * 0.7,
        i * 1.9,
        0,
        1.35,
        0.8,
        0.95,
      ),
    ),
    ...[-2.3, 0.3, 2.2].map((x) => P(cyl(0.05, 0.06, 1.2, 5), POST, 'wood', x, 0.5, 0.6)),
  ];

  const trench = (): Part[] => [
    P(rock(1, 9, 1), CHALKY_SOIL, 'soil', 0, 0.05, 0, 0, 0, 0, 2.75, 0.5, 0.72),
    ...[0, 1].flatMap((row) =>
      Array.from({ length: 6 - row }, (_, i) =>
        P(
          sack(),
          SACKS[(i + row * 2) % 4],
          'sack',
          -2.4 + i * 0.96 + row * 0.48,
          0.5 + row * 0.26,
          0,
          0,
          (i % 3) * 0.08 - 0.08,
          0,
          0.99,
          0.34,
          0.62,
        ),
      ),
    ),
    ...[-1, 1].flatMap((side) => [
      P(box(4.9, 0.5, 0.05), PLANK, 'wood', 0, 0.12, side * 0.68, -side * 0.12),
      ...[-2.1, 0, 2.1].map((x) => P(cyl(0.05, 0.06, 0.95, 5), POST, 'wood', x, 0.2, side * 0.74)),
    ]),
  ];

  return { casemate, lookout, haystack, hedgebank, trench };
};

const PLANK_LENGTH = 1.5;
const isOpenEnded = (x: number, z: number) =>
  metresToTrench(x, z) < TRENCH.halfWidth * 0.78 ||
  field.obstacles.some((o) => Math.abs(x - o.x) < o.w && Math.abs(z - o.z) < o.d);
function trenchBoards({ P, box, hAt }: SceneryKit) {
  const boards: Part[] = [];
  for (const [[fromX, fromZ], [toX, toZ]] of trenchLegs) {
    const length = hyp(toX - fromX, toZ - fromZ);
    const heading = Math.atan2(toX - fromX, toZ - fromZ);
    const [acrossX, acrossZ] = [Math.cos(heading), -Math.sin(heading)];
    const count = Math.floor(length / PLANK_LENGTH);
    for (let i = 0; i < count; i++) {
      const share = (i + 0.5) / count;
      const x = fromX + (toX - fromX) * share;
      const z = fromZ + (toZ - fromZ) * share;
      boards.push(
        P(box(0.5, 0.06, PLANK_LENGTH * 0.92), PLANK, 'wood', x, hAt(x, z) + 0.14, z, 0, heading),
      );
      for (const side of [-1, 1]) {
        const wallX = x + acrossX * side * TRENCH.halfWidth * 0.82;
        const wallZ = z + acrossZ * side * TRENCH.halfWidth * 0.82;
        if (!isOpenEnded(wallX, wallZ))
          boards.push(
            P(
              box(0.05, 0.5, (length / count) * 0.96),
              i % 2 ? PLANK : '#6d5839',
              'wood',
              wallX,
              hAt(x, z) + 0.34,
              wallZ,
              0,
              heading,
              -side * 0.1,
            ),
          );
      }
    }
  }
  return boards;
}

const METRES_BETWEEN_POLES = 18;
const POLE_FROM_THE_CENTRE = field.halfWidth + 1;
const LEANS = [0.12, -0.05, 0.05, -0.12, 0.1, -0.08];
function powerPoles({ P, at, box, cyl, hAt }: SceneryKit) {
  const poles: Part[] = [];
  const northernmost = inlandRoad.north + 6;
  for (let i = 0; northernmost + i * METRES_BETWEEN_POLES < village.south; i++) {
    const z = northernmost + i * METRES_BETWEEN_POLES;
    const lean = LEANS[i % LEANS.length];
    const pole = [
      P(cyl(0.11, 0.15, 7, 6), '#5b4a37', 'wood', 0, 3.4, 0, 0, 0, lean),
      P(box(1.9, 0.12, 0.12), POST, 'wood', -lean * 6.2, 6.3, 0, 0, 0, lean),
      ...[-0.8, 0, 0.8].map((along) =>
        P(cyl(0.06, 0.08, 0.2, 5), '#cfd4cf', 'glass', -lean * 6.4 + along, 6.48 + along * lean, 0),
      ),
    ];
    poles.push(...at(pole, POLE_FROM_THE_CENTRE, hAt(POLE_FROM_THE_CENTRE, z), z, 0.4));
  }
  return poles;
}

const LIMESTONE = ['#c2b59a', '#b4a78c', '#cbbfa6'];
const ROOFS = ['#9a5238', '#525b66', '#a65f40', '#5d666e'];
const SHUTTERS = ['#5d7378', '#7a3f33', '#4d6650'];
interface Cottage {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  isBurnt?: boolean;
}
const COTTAGES: Cottage[] = [
  { x: -36, z: -23, width: 8, depth: 5.6, height: 3.4 },
  { x: -36.4, z: -33, width: 9, depth: 5.8, height: 4.6 },
  { x: -35.6, z: -42.5, width: 7, depth: 5.4, height: 3.2, isBurnt: true },
  { x: -36.2, z: -51, width: 7.6, depth: 5.6, height: 3.8 },
  { x: 36, z: -22.5, width: 7.4, depth: 5.6, height: 3.6, isBurnt: true },
  { x: 36.4, z: -46, width: 8.6, depth: 5.8, height: 4.4 },
  { x: -45, z: -28, width: 8, depth: 5.6, height: 3.6 },
  { x: -45, z: -46, width: 8, depth: 5.6, height: 3.6 },
  { x: 47, z: -26, width: 8, depth: 5.6, height: 3.6 },
];
function cottage(
  { P, box, prof }: SceneryKit,
  { width, depth, height, isBurnt }: Cottage,
  index: number,
) {
  const stone = LIMESTONE[index % LIMESTONE.length];
  const shutter = SHUTTERS[index % SHUTTERS.length];
  const gable = (length: number, rise: number, overhang: number) =>
    prof(
      [
        [-depth / 2 - overhang, 0],
        [depth / 2 + overhang, 0],
        [0, rise],
      ],
      length,
      0.02,
    );
  const roofLength = isBurnt ? width * 0.45 : width - 0.7;
  const windows = [-0.32, 0.32].map((share) => share * width);
  return [
    P(box(width, height + 1.5, depth), stone, 'stone', 0, height / 2 - 0.75, 0),
    P(gable(width, 2.5, 0), stone, 'stone', 0, height, 0),
    P(
      gable(roofLength, 2.75, 0.3),
      ROOFS[index % ROOFS.length],
      'tile',
      (roofLength - width) / 2 + 0.35,
      height + 0.02,
      0,
    ),
    ...(isBurnt
      ? [0.1, 0.22, 0.34].flatMap((share) =>
          [-1, 1].map((side) =>
            P(
              box(0.16, 0.16, depth * 0.66),
              '#2c2119',
              'wood',
              share * width,
              height + 1.4,
              (side * depth) / 4,
              side * 0.74,
            ),
          ),
        )
      : []),
    ...[-1, 1].map((side) =>
      P(box(0.7, 1.5, 0.9), '#8f5a44', 'brick', side * (width / 2 - 0.4), height + 2.7, 0),
    ),
    P(box(1, 2, 0.1), '#4b3a28', 'wood', 0, 1, depth / 2 + 0.03),
    ...windows.flatMap((x) => [
      P(box(0.8, 1.1, 0.08), OPENING, 'rubber', x, 1.7, depth / 2 + 0.02),
      ...[-0.62, 0.62].map((beside) =>
        P(box(0.4, 1.1, 0.08), shutter, 'wood', x + beside, 1.7, depth / 2 + 0.05),
      ),
    ]),
  ];
}
function church({ P, box, cyl, prof, rock }: SceneryKit) {
  const nave = (length: number, rise: number, overhang: number) =>
    prof(
      [
        [-3.6 - overhang, 0],
        [3.6 + overhang, 0],
        [0, rise],
      ],
      length,
      0.02,
    );
  return [
    P(box(5, 13.5, 5), LIMESTONE[1], 'stone', -7.2, 5.2, 0),
    P(box(5.5, 0.4, 5.5), DARK_CONCRETE, 'stone', -7.2, 11.9, 0),
    P(cyl(0.05, 3.6, 5.6, 4), ROOFS[1], 'tile', -7.2, 14.8, 0, 0, Math.PI / 4),
    P(box(13, 6.8, 7.2), LIMESTONE[0], 'stone', 1.6, 2.4, 0),
    P(nave(13, 3.4, 0), LIMESTONE[0], 'stone', 1.6, 5.8, 0),
    P(nave(12.3, 3.6, 0.35), ROOFS[1], 'tile', 1.6, 5.85, 0),
    ...[-1, 1].flatMap((side) => [
      P(box(1.1, 2, 0.1), OPENING, 'rubber', -7.2, 9.6, side * 2.52),
      ...[-2, 1.6, 5.2].map((x) => P(box(0.9, 2.8, 0.1), OPENING, 'rubber', x, 3.2, side * 3.62)),
      ...[-3.8, -0.2, 3.4, 7].map((x) =>
        P(box(0.6, 4.4, 0.8), DARK_CONCRETE, 'stone', x, 1.6, side * 3.9),
      ),
    ]),
    P(box(0.1, 2, 1.1), OPENING, 'rubber', -9.72, 9.6, 0),
    P(box(0.1, 3, 1.6), POST, 'wood', -9.74, 1.4, 0),
    P(rock(1.3, 4, 1), OPENING, 'rubber', 3.4, 7.6, 2.2, 0.75, 0, 0, 1, 0.3, 0.8),
  ];
}
const CHURCH = { x: 43.5, z: -34.5 };
const GARDEN_WALLS: [x: number, south: number, north: number][] = [
  [-31.8, -19, -21.5],
  [-31.8, -24.5, -31.5],
  [-31.8, -34.5, -41],
  [-31.8, -44, -49.5],
  [-31.8, -52.5, -54],
  [31.8, -18.5, -21],
  [31.8, -24, -31.5],
  [31.8, -37.5, -44.5],
  [31.8, -47.5, -54],
];
function vierville(kit: SceneryKit) {
  const { P, at, box, hAt } = kit;
  const facingTheField = (x: number) => (x < 0 ? FACE_EAST : -FACE_EAST);
  return [
    ...COTTAGES.flatMap((home, i) =>
      at(cottage(kit, home, i), home.x, hAt(home.x, home.z), home.z, facingTheField(home.x)),
    ),
    ...at(church(kit), CHURCH.x, hAt(CHURCH.x - 6, CHURCH.z), CHURCH.z),
    ...GARDEN_WALLS.map(([x, south, north]) =>
      P(
        box(0.4, 2, south - north),
        LIMESTONE[1],
        'stone',
        x,
        hAt(x, (south + north) / 2),
        (south + north) / 2,
      ),
    ),
  ];
}

const HAYSTACKS_BESIDE_THE_FIELD: [x: number, z: number][] = [
  [-35, -62],
  [-36, -80],
  [35.5, -66],
  [36, -84],
];
function farmland(kit: SceneryKit) {
  const { at, hAt } = kit;
  const { haystack } = inlandModels(kit);
  return HAYSTACKS_BESIDE_THE_FIELD.flatMap(([x, z]) => at(haystack(2, 2), x, hAt(x, z), z, x));
}

const inland = (kit: SceneryKit) => [
  ...trenchBoards(kit),
  ...vierville(kit),
  ...farmland(kit),
  ...powerPoles(kit),
];

export { inland, inlandModels };
