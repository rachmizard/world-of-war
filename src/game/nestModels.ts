import { SC, TAU } from './core.ts';
import type { Team } from './state.ts';
import type { ModelKit, Part } from './world.ts';

const SACKS = ['#a8936a', '#96825b', '#b39e74', '#8d7a56'];
const BURNT_SACKS = ['#4a4132', '#3a3329', '#574c3a', '#2f2a23'];
const TIMBER = '#6b5236';
const BURNT = '#26211c';
const SOOT = '#1d1a17';
const CONCRETE = '#918d7d';
const CONCRETE_EDGE = '#7e7a6a';
const BROKEN_CONCRETE = '#6a665a';
const STEEL = '#3a3b38';
const AMMUNITION = '#4c5138';
const NETTING = '#5f6540';
const QUARTER_TURN = Math.PI / 2;
const WALL_RADIUS = 1.42;
const HALF_OPENING_AT_THE_BACK = 0.62;
const SACK_LENGTH = 0.86;
const SACK_HEIGHT = 0.27;

const nestModels = ({ P, at, on, box, cyl, rbox, rock, sack, star, cross, rr }: ModelKit) => {
  const badge = (team: Team, size: number) => (team === 'germany' ? cross(size) : star(size * 0.6));
  const around = (angle: number, radius: number, y: number) =>
    [Math.sin(angle) * radius, y, Math.cos(angle) * radius] as const;
  const sackRow = (radius: number, y: number, count: number, reach: number, shift: number) =>
    Array.from({ length: count }, (_, i) => {
      const angle = -reach + ((i + 0.5 + shift) / count) * 2 * reach;
      return P(
        sack(),
        SACKS[(i + Math.round(y * 10)) % SACKS.length],
        'sack',
        ...around(angle, radius + (rr() - 0.5) * 0.05, y),
        0,
        angle + (rr() - 0.5) * 0.16,
        (rr() - 0.5) * 0.1,
        SACK_LENGTH,
        0.34,
        0.52,
      );
    });
  const sideMark = (side: number) => [
    P(box(0.92, 0.12, 0.07), SC[side], 'paint', 0, 0.98, -1.74),
    P(box(0.07, 1.04, 0.07), TIMBER, 'wood', -0.38, 0.52, -1.76),
    P(box(0.07, 1.04, 0.07), TIMBER, 'wood', 0.38, 0.52, -1.76),
  ];
  const ammunition = (): Part[] => [
    P(rbox(0.34, 0.26, 0.2, 0.02), AMMUNITION, 'paint', 0.86, 0.14, -0.6, 0, 0.5),
    P(rbox(0.34, 0.26, 0.2, 0.02), AMMUNITION, 'paint', 0.94, 0.14, -0.28, 0, 0.2),
  ];
  const sandbagWall = Math.PI - HALF_OPENING_AT_THE_BACK;
  const american = (): Part[] => [
    ...sackRow(WALL_RADIUS, 0.13, 9, sandbagWall, 0),
    ...sackRow(WALL_RADIUS, 0.13 + SACK_HEIGHT, 8, sandbagWall * 0.94, 0),
    ...sackRow(WALL_RADIUS - 0.04, 0.13 + SACK_HEIGHT * 2, 7, sandbagWall * 0.84, 0),
    ...[-1, 1].flatMap((side) => [
      P(cyl(0.06, 0.07, 1.5, 6), TIMBER, 'wood', side * 1.5, 0.72, -0.9),
      P(cyl(0.05, 0.05, 1.2, 6), TIMBER, 'wood', side * 1.62, 0.62, 0.1, 0.2),
      P(
        rbox(0.5, 0.05, 1.5, 0.02),
        NETTING,
        'canvas',
        side * 1.62,
        1.16,
        -0.35,
        0.1,
        0,
        side * 0.5,
      ),
    ]),
    ...ammunition(),
  ];
  const GERMAN_WALLS = 8;
  const wallSection = (section: number, height: number, colour: string) => {
    const angle = (section / GERMAN_WALLS) * TAU;
    return P(
      rbox(1.24, height, 0.42, 0.05),
      colour,
      'concrete',
      ...around(angle, WALL_RADIUS, height / 2 - 0.05),
      0,
      angle,
    );
  };
  const WAY_IN = GERMAN_WALLS / 2;
  const german = (): Part[] => [
    ...Array.from({ length: GERMAN_WALLS }, (_, section) => section)
      .filter((section) => section !== WAY_IN)
      .map((section) =>
        wallSection(section, section === 0 ? 0.7 : 0.86, section % 2 ? CONCRETE : CONCRETE_EDGE),
      ),
    ...sackRow(WALL_RADIUS + 0.42, 0.13, 6, 1.35, 0),
    ...[-1, 1].map((side) =>
      P(rbox(0.3, 0.12, 1.3, 0.04), CONCRETE_EDGE, 'concrete', side * 1.46, 0.9, -0.2),
    ),
    ...ammunition(),
  ];
  const intact = (team: Team, side: number): Part[] => [
    ...(team === 'germany' ? german() : american()),
    ...sideMark(side),
    ...on(badge(team, 0.42), 0, 0.72, -1.8, 0, Math.PI),
  ];

  const scattered = (count: number, make: (i: number, angle: number, radius: number) => Part) =>
    Array.from({ length: count }, (_, i) =>
      make(i, (i / count) * TAU + rr() * 0.4, 1.05 + rr() * 1.05),
    );
  const brokenGun = (): Part[] =>
    at(
      [
        P(cyl(0.07, 0.07, 1.1, 8), STEEL, 'steel', 0, 0.62, 0.5, 0.95, 0.35),
        P(rbox(0.18, 0.2, 0.8, 0.03), STEEL, 'steel', 0.12, 0.3, -0.12, 0.4, 0.35, 0.5),
        P(cyl(0.03, 0.03, 1, 5), STEEL, 'steel', -0.3, 0.2, 0.1, QUARTER_TURN, 0.9),
      ],
      0.1,
      0,
      0.1,
    );
  const fallenTimber = (): Part[] => [
    P(cyl(0.07, 0.08, 1.9, 6), BURNT, 'wood', -0.5, 0.3, 0.3, 1.25, 0.7),
    P(cyl(0.06, 0.07, 1.6, 6), BURNT, 'wood', 0.8, 0.24, -0.5, 1.35, -0.9),
    P(cyl(0.06, 0.06, 0.8, 6), BURNT, 'wood', -1.4, 0.36, -0.8, 0.3, 0, 0.35),
  ];
  const ash = () => P(cyl(1.5, 1.95, 0.12, 14), SOOT, 'soil', 0, 0.02, 0);
  const ruined = (team: Team): Part[] => [
    ash(),
    ...scattered(team === 'germany' ? 6 : 13, (i, angle, radius) =>
      P(
        sack(),
        BURNT_SACKS[i % BURNT_SACKS.length],
        'sack',
        ...around(angle, radius, 0.12 + (i % 3) * 0.09),
        (rr() - 0.5) * 0.8,
        rr() * TAU,
        (rr() - 0.5) * 0.8,
        SACK_LENGTH * 0.9,
        0.26,
        0.46,
      ),
    ),
    ...(team === 'germany'
      ? [
          wallSection(1, 0.62, BROKEN_CONCRETE),
          wallSection(6, 0.44, BROKEN_CONCRETE),
          P(rbox(1.2, 0.4, 0.8, 0.05), BROKEN_CONCRETE, 'concrete', 0.5, 0.34, 1.2, 0.5, 0.3, 0.35),
          P(rbox(1, 0.36, 0.7, 0.05), CONCRETE_EDGE, 'concrete', -1, 0.28, 0.9, -0.4, -0.6, 0.3),
          ...scattered(9, (i, angle, radius) =>
            P(
              rock(0.24 + rr() * 0.14, i, 1),
              i % 2 ? BROKEN_CONCRETE : CONCRETE_EDGE,
              'concrete',
              ...around(angle, radius, 0.12),
            ),
          ),
        ]
      : fallenTimber()),
    ...brokenGun(),
  ];
  return { intact, ruined };
};

export { nestModels };
