import { field } from '../core.ts';
import { sandEdge, smooth } from '../materials.ts';
import type { SceneryKit } from '../world.ts';

const { halfWidth, halfDepth } = field;
const [beach, seaWall] = field.sectors;
const landingCraftWrecksFrom = beach.strongpoints[0].z;
const seaWallLine = sandEdge - 3.5;

const BANK_HEIGHT = 0.38;
export const shingleBankHeight = (z: number) =>
  BANK_HEIGHT *
  smooth(sandEdge - 3.4, sandEdge - 1.2, z) *
  (1 - smooth(sandEdge - 0.4, sandEdge + 3.2, z));

const RUST = ['#5a3b2a', '#4b352a', '#65432e'];
const BEAM_LENGTH = 2.2;
const HEDGEHOG_CENTRE = 0.58;
const UPRIGHT_TILT = -Math.atan(Math.SQRT2);
const UPRIGHT_TURN = -Math.PI / 4;

function hedgehog({ P, box, on, at }: SceneryKit, x: number, y: number, z: number, turn: number) {
  const colour = RUST[Math.abs(Math.round(x + z)) % RUST.length];
  const wide = 0.15;
  const thin = 0.03;
  const beams = [
    [BEAM_LENGTH, wide, thin],
    [BEAM_LENGTH, thin, wide],
    [wide, BEAM_LENGTH, thin],
    [thin, BEAM_LENGTH, wide],
    [wide, thin, BEAM_LENGTH],
    [thin, wide, BEAM_LENGTH],
  ].map(([width, height, depth]) => P(box(width, height, depth), colour, 'rust'));
  return at(on(beams, 0, HEDGEHOG_CENTRE, 0, UPRIGHT_TILT, UPRIGHT_TURN), x, y, z, turn);
}

function hedgehogRow(kit: SceneryKit) {
  const { P, rock } = kit;
  return [
    ...[-1.8, 0.05, 1.85].flatMap((x, i) => hedgehog(kit, x, 0.12, (i % 2) * 0.16 - 0.08, i * 0.7)),
    ...[-1.7, -0.1, 1.6].map((x, i) =>
      P(rock(1, i + 2, 1), '#a8977a', 'soil', x, 0.02, 0.05, 0, i, 0, 1.2, 0.5, 0.62),
    ),
    ...[-0.9, 0.95].map((x, i) =>
      P(rock(0.45, i + 7, 1), '#8f8a7e', 'stone', x, 0.2, -0.1, 0, i, 0, 1.1, 0.8, 0.9),
    ),
  ];
}

const MASONRY = ['#aaa28e', '#b5ad99', '#9f9783', '#b0a78f'];
const COPING = '#c0b9a6';
function masonry(
  { P, box, prof }: SceneryKit,
  x: number,
  ground: number,
  z: number,
  length: number,
  height: number,
  tone: number,
) {
  const face = [
    [-0.36, -0.5],
    [0.6, -0.5],
    [0.34, height],
    [-0.36, height],
  ];
  return [
    P(prof(face, length, 0.03), MASONRY[tone % MASONRY.length], 'stone', x, ground, z),
    P(box(length + 0.04, 0.15, 0.86), COPING, 'concrete', x, ground + height + 0.05, z),
  ];
}
function breachedSeaWall(kit: SceneryKit) {
  const { P, rock } = kit;
  const blocks = [0.86, 0.9, 0.82].flatMap((height, i) =>
    masonry(kit, -1.62 + i * 1.44, 0, 0, 1.4, height, i),
  );
  const brokenEnd = [
    [2.35, 0.24, 0.05, 0.5],
    [2.2, 0.55, -0.1, 0.36],
    [-2.5, 0.2, 0.1, 0.36],
    [2.65, 0.1, 0.4, 0.28],
  ].map(([x, y, z, radius], i) =>
    P(rock(radius, i + 3, 1), MASONRY[i], 'stone', x, y, z, i, i * 2, 0, 1, 0.85, 1),
  );
  return [...blocks, ...brokenEnd];
}

const boulders = ({ P, rock }: SceneryKit) => [
  P(rock(1.85, 1, 3), '#8f8a7a', 'stone', -0.35, 0.6, 0.1, 0, 0.4, 0, 1.12, 0.88, 0.95),
  P(rock(1.3, 2, 2), '#9a9484', 'stone', 1.15, 0.4, -0.4, 0.4, 0, 0),
  P(rock(0.85, 3, 1), '#6c7358', 'stone', 0.75, 0.25, 1.05, 0, 1, 0),
  P(rock(0.95, 4, 1), '#747a60', 'stone', -1.45, 0.25, -0.95),
];

function casemateFacingTheSea({ P, box, rbox, prof, cyl, rock }: SceneryKit) {
  const wall = '#97948a';
  const shade = '#7f7c73';
  const dark = '#121210';
  const body = [
    [-1.95, -0.4],
    [2.1, -0.4],
    [1.55, 2.1],
    [-1.95, 2.1],
  ];
  return [
    P(prof(body, 4.4, 0.08), wall, 'concrete'),
    P(rbox(4.8, 0.5, 4.2, 0.14), shade, 'concrete', 0, 2.3, -0.05),
    P(box(3.2, 0.24, 0.7), shade, 'concrete', 0, 1.92, 1.85),
    P(box(3.2, 0.26, 0.6), shade, 'concrete', 0, 1.02, 1.95),
    P(box(2.6, 0.66, 0.1), dark, 'rubber', 0, 1.46, 1.92),
    P(cyl(0.09, 0.12, 1.2, 8), '#2a2a28', 'steel', 0.3, 1.46, 2.3, Math.PI / 2, 0, 0),
    P(box(0.95, 1.6, 0.1), dark, 'steel', -0.8, 0.8, -2.02),
    ...[-1, 1].flatMap((side) => [
      P(box(0.5, 1.8, 0.95), shade, 'concrete', side * 1.85, 0.8, 1.75, 0.26, 0, 0),
      ...[-1.3, 0, 1.2].map((z, i) =>
        P(rock(0.6, i + 3, 1), ['#8d7c5b', '#9a8a68', '#6d6a45'][i], 'soil', side * 2.2, 0.15, z),
      ),
    ]),
    ...[-1.2, 0.15, 1.3].map((x, i) =>
      P(
        rock(1, i + 1, 1),
        ['#7f7450', '#6a6843', '#8a7d5a'][i],
        'soil',
        x,
        2.52,
        -0.2,
        0,
        i * 2,
        0,
        1,
        0.2,
        1.5,
      ),
    ),
    P(rock(0.4, 9, 1), dark, 'concrete', 1.6, 0.75, 1.86, 0, 0, 0, 1, 0.9, 0.35),
  ];
}

function landingCraftWreck({ P, box, prof, on, rock }: SceneryKit) {
  const plywood = '#7d8879';
  const burnt = '#625a4c';
  const hull = [
    [-1.7, 0],
    [2.1, 0],
    [2.35, 0.5],
    [2.35, 1.55],
    [0.3, 1.5],
    [-1.9, 1.15],
  ];
  const craft = [
    ...[-1, 1].map((side) => P(prof(hull, 0.12, 0.02), plywood, 'paint', side * 1.42, 0, 0)),
    P(box(2.8, 0.12, 3.9), burnt, 'wood', 0, 0.14, 0.2),
    P(box(2.84, 1.4, 0.12), plywood, 'paint', 0, 0.85, 2.3),
    P(box(1.1, 0.7, 1.2), burnt, 'rust', 0, 0.55, 1.45),
    P(box(2.6, 0.1, 1.25), '#6b7468', 'paint', 0, 0.16, -1.85, -0.16, 0, 0),
    ...[-1, 1].flatMap((side) =>
      [-1.2, -0.3, 0.6, 1.5].map((z) =>
        P(box(0.08, 1.05, 0.1), burnt, 'wood', side * 1.32, 0.65, z),
      ),
    ),
    P(box(0.14, 0.06, 1.9), '#4a4034', 'wood', 0.5, 0.42, -0.4, 0.2, 0.5, 0.1),
    P(box(0.14, 0.06, 1.5), '#57493a', 'wood', -0.5, 0.36, -0.1, 0.1, -0.7, 0),
  ];
  return [
    ...on(craft, 0, -0.06, 0, 0.04, 0, 0.09),
    P(rock(1, 3, 1), '#a08e6e', 'soil', 1.2, 0, 1.3, 0, 0, 0, 0.6, 0.42, 1.3),
    P(rock(1, 5, 1), '#a08e6e', 'soil', -1.25, 0, -0.5, 0, 1, 0, 0.7, 0.3, 1.1),
  ];
}

export function shoreModel(kit: SceneryKit, kind: string, z: number) {
  if (z < seaWall.north) return undefined;
  const isOnTheBeach = z > beach.north;
  if (kind === 'wall') return isOnTheBeach ? hedgehogRow(kit) : breachedSeaWall(kit);
  if (kind === 'rock') return boulders(kit);
  if (kind === 'oiltank') return casemateFacingTheSea(kit);
  if (kind === 'wreck' && z > landingCraftWrecksFrom) return landingCraftWreck(kit);
  return undefined;
}

const GATE_COLOUR = '#4d3a2e';
function belgianGate({ P, box, at }: SceneryKit, x: number, y: number, z: number, turn: number) {
  const bars = [-1.3, -0.65, 0, 0.65, 1.3].map((along) =>
    P(box(0.1, 2.2, 0.1), GATE_COLOUR, 'rust', along, 1.15, 0),
  );
  const rails = [0.15, 1.15, 2.2].map((height) =>
    P(box(2.8, 0.1, 0.12), GATE_COLOUR, 'rust', 0, height, 0),
  );
  const braces = [-1, 1].flatMap((side) => [
    P(box(0.1, 0.1, 2), GATE_COLOUR, 'rust', side * 1.1, 0.1, -0.95),
    P(box(0.09, 2.5, 0.09), GATE_COLOUR, 'rust', side * 1.1, 1.1, -0.9, 0.72, 0, 0),
  ]);
  return at([...bars, ...rails, ...braces], x, y, z, turn);
}
function minedStake({ P, cyl, at }: SceneryKit, x: number, y: number, z: number, turn: number) {
  const lean = 0.42;
  const parts = [
    P(cyl(0.1, 0.14, 3, 6), '#54432f', 'wood', 0, 1.1, 0, lean, 0, 0),
    P(cyl(0.19, 0.19, 0.12, 8), '#3a3c36', 'steel', 0, 2.5, 0.64, lean, 0, 0),
  ];
  return at(parts, x, y, z, turn);
}

type Placer = typeof hedgehog;
type Spot = [x: number, z: number];
const IN_THE_SURF: [place: Placer, spots: Spot[]][] = [
  [
    hedgehog,
    [
      [-34, 90.8],
      [-28, 91.6],
      [-22.5, 90.6],
      [-17, 91.4],
      [21.5, 90.7],
      [26.5, 91.5],
      [31.5, 90.6],
      [37, 91.4],
    ],
  ],
  [
    belgianGate,
    [
      [-25, 94.4],
      [-15.5, 95],
      [24, 94.8],
      [34.5, 94.2],
    ],
  ],
  [
    minedStake,
    [
      [-36, 97],
      [-31, 98],
      [-20, 97.5],
      [20.5, 97.6],
      [29, 98.2],
      [38, 97.2],
    ],
  ],
];
const BESIDE_THE_FIELD: [place: Placer, spots: Spot[]][] = [
  [
    hedgehog,
    [
      [31.6, 62],
      [35, 65.5],
      [31.8, 71],
      [36.5, 74],
      [32, 86],
    ],
  ],
  [belgianGate, [[36, 84]]],
];

function beachObstacles(kit: SceneryKit) {
  const put = (place: Placer, x: number, z: number) =>
    place(kit, x, kit.hAt(x, z) - 0.06, z, kit.rr() * 0.8 - 0.4);
  return [
    ...IN_THE_SURF.flatMap(([place, spots]) => spots.flatMap(([x, z]) => put(place, x, z))),
    ...BESIDE_THE_FIELD.flatMap(([place, spots]) =>
      spots.flatMap(([x, z]) => [...put(place, x, z), ...put(place, -x, z + 1.4)]),
    ),
  ];
}

const UNBROKEN_BLOCK = 3;
const UNBROKEN_BLOCKS = 3;
function seaWallBesideTheField(kit: SceneryKit) {
  return [-1, 1].flatMap((side) =>
    Array.from({ length: UNBROKEN_BLOCKS }, (_, i) => {
      const x = side * (halfWidth + 0.4 + (i + 0.5) * UNBROKEN_BLOCK);
      return masonry(kit, x, kit.hAt(x, seaWallLine), seaWallLine, UNBROKEN_BLOCK, 1.25, i);
    }).flat(),
  );
}

const PEBBLES = 60;
const BANK_DEPTH = 5;
const PEBBLE_COLOURS = ['#a39c8c', '#8f8a7e', '#b0a894'];
function loosePebbles({ P, rock, hAt, rr }: SceneryKit) {
  return Array.from({ length: PEBBLES }, (_, i) => {
    const x = (rr() - 0.5) * field.width;
    const z = seaWallLine + rr() * BANK_DEPTH;
    const radius = 0.1 + rr() * 0.13;
    const colour = PEBBLE_COLOURS[i % PEBBLE_COLOURS.length];
    return P(rock(radius, i, 0), colour, 'stone', x, hAt(x, z), z, 0, rr() * 6, 0, 1, 0.6, 1);
  });
}

export const landingSite = {
  craft: { x: -9, z: halfDepth + 6.1 },
  pontoon: { x: 14, z: halfDepth + 3.6 },
  tent: { x: halfWidth + 3.4, z: halfDepth - 12.5 },
};
export const DECK_HEIGHT = 0.12;
function pontoon({ P, box, at }: SceneryKit) {
  const { x, z } = landingSite.pontoon;
  const deck = [
    P(box(6, 0.9, 8), '#4c554f', 'paint', 0, -0.45, 0),
    ...[-2, 0, 2].map((along) => P(box(1.9, 0.05, 7.9), '#5e675f', 'paint', along, 0.02, 0)),
    ...[-2.85, 2.85].flatMap((along) =>
      [-3.4, 0, 3.4].map((away) => P(box(0.18, 0.35, 0.3), '#2f322d', 'steel', along, 0.18, away)),
    ),
  ];
  return at(deck, x, DECK_HEIGHT, z);
}

export const shore = (kit: SceneryKit) => [
  ...loosePebbles(kit),
  ...seaWallBesideTheField(kit),
  ...beachObstacles(kit),
  ...pontoon(kit),
];
