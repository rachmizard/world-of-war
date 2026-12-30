import * as T from 'three';
import { SC, TAU } from './core.ts';
import type { Team } from './state.ts';
import type { ModelKit, Part } from './world.ts';

interface Paint {
  t: string;
  t2: string;
}
const RUBBER = '#1f1c19';
const DARK = '#232320';
const CANVAS = '#6d6a4a';
const PLANK = '#7a6340';
const DARK_PLANK = '#5d4a2f';
const LAMP = '#d8d3bd';
const WHEEL_RADIUS = 0.42;
const TRACK_HALF_WIDTH = 0.86;
const AXLES: Record<Team, number[]> = {
  america: [1.72, -0.85, -1.8],
  germany: [1.62, -1.35],
};
const BED = { height: 1.16, middle: -1.25 };
const SANDBAG = '#a3946c';
const FLAG_POLE = { height: 4.7, x: 1.5, z: 1.35 };
const FLAG_WIDTH = 1.6;
const QUARTER_TURN = Math.PI / 2;

const supplyModels = ({ P, at, on, box, cyl, rbox, prof, star, cross }: ModelKit) => {
  const badge = (team: Team, size: number) => (team === 'germany' ? cross(size) : star(size * 0.6));
  const bed = (paint: Paint): Part[] => [
    P(rbox(2.06, 0.12, 2.9, 0.02), PLANK, 'wood', 0, BED.height - 0.08, BED.middle),
    P(rbox(2.06, 0.66, 0.07, 0.02), paint.t2, 'paint', 0, BED.height + 0.28, 0.22),
    P(rbox(2.06, 0.42, 0.07, 0.02), paint.t, 'paint', 0, BED.height + 0.16, -2.72),
    ...[-1, 1].flatMap((side) => [
      P(rbox(0.06, 0.4, 2.9, 0.02), paint.t, 'paint', side * 1.02, BED.height + 0.15, BED.middle),
      P(box(0.05, 0.1, 2.9), DARK_PLANK, 'wood', side * 1.02, BED.height + 0.52, BED.middle),
      ...[0.1, -1.25, -2.6].map((z) =>
        P(box(0.09, 0.72, 0.1), paint.t2, 'paint', side * 1.05, BED.height + 0.24, z),
      ),
    ]),
  ];
  const chassis = (paint: Paint): Part[] => [
    P(rbox(0.95, 0.2, 4.9, 0.03), DARK, 'steel', 0, 0.74, -0.2),
    P(rbox(1.95, 0.16, 0.12, 0.03), paint.t2, 'paint', 0, 0.72, 2.5),
    ...[-1, 1].flatMap((side) => [
      P(cyl(0.12, 0.12, 0.1, 10), LAMP, 'glass', side * 0.62, 1.2, 2.33, QUARTER_TURN),
      P(rbox(0.42, 0.06, 1, 0.02), paint.t2, 'paint', side * 0.86, 0.72, 0.72),
    ]),
  ];
  const american = (paint: Paint): Part[] => [
    P(rbox(1.12, 0.62, 1.3, 0.1), paint.t, 'paint', 0, 1.24, 1.68),
    P(box(0.9, 0.52, 0.05), DARK, 'steel', 0, 1.22, 2.34),
    ...[-0.36, -0.18, 0, 0.18, 0.36].map((x) =>
      P(box(0.05, 0.52, 0.07), paint.t2, 'paint', x, 1.22, 2.36),
    ),
    ...[-1, 1].flatMap((side) => [
      P(rbox(0.44, 0.09, 1.15, 0.03), paint.t2, 'paint', side * 0.86, 1.06, 1.72),
      P(rbox(0.08, 0.6, 1, 0.03), paint.t, 'paint', side * 0.92, 1.36, 0.76),
      P(box(0.06, 0.66, 0.06), paint.t2, 'paint', side * 0.86, 1.98, 1.24, -0.12),
      ...on(star(0.2), side * 0.97, 1.36, 0.76, 0, side * QUARTER_TURN),
    ]),
    P(rbox(1.84, 0.62, 0.08, 0.03), paint.t, 'paint', 0, 1.35, 1.22),
    P(box(1.66, 0.46, 0.04), '#1b2426', 'glass', 0, 1.93, 1.24, -0.12),
    P(rbox(1.5, 0.5, 0.45, 0.06), DARK_PLANK, 'canvas', 0, 1.25, 0.5),
    P(rbox(1.9, 0.12, 1.2, 0.06), CANVAS, 'canvas', 0, 2.28, 0.72),
    P(rbox(1.84, 0.72, 0.07, 0.03), CANVAS, 'canvas', 0, 1.94, 0.16),
    ...on(star(0.36), 0, 1.565, 1.7, -QUARTER_TURN),
  ];
  const germanHood = [
    [0.98, 0.86],
    [2.28, 0.86],
    [2.2, 1.44],
    [1.15, 1.68],
    [0.98, 1.68],
  ];
  const germanCab = [
    [0.12, 0.92],
    [1.12, 0.92],
    [1.12, 1.66],
    [0.92, 2.28],
    [0.12, 2.34],
  ];
  const german = (paint: Paint): Part[] => [
    P(prof(germanHood, 0.98, 0.08), paint.t, 'paint'),
    P(rbox(0.72, 0.62, 0.06, 0.04), DARK, 'steel', 0, 1.18, 2.3),
    P(rbox(0.8, 0.07, 0.08, 0.02), paint.t2, 'paint', 0, 1.5, 2.28),
    P(prof(germanCab, 1.84, 0.07), paint.t, 'paint'),
    P(box(1.5, 0.46, 0.05), '#1b2426', 'glass', 0, 1.98, 1.09, -0.31),
    P(box(0.07, 0.5, 0.07), paint.t2, 'paint', 0, 1.98, 1.1, -0.31),
    ...[-1, 1].flatMap((side) => [
      P(rbox(0.42, 0.1, 1.2, 0.05), paint.t2, 'paint', side * 0.86, 1.02, 1.62),
      P(rbox(0.42, 0.34, 0.1, 0.04), paint.t2, 'paint', side * 0.86, 0.88, 1.05, 0.4),
      P(box(0.05, 0.42, 0.6), '#1b2426', 'glass', side * 0.93, 1.98, 0.56),
      ...on(cross(0.42), side * 0.96, 1.36, 0.6, 0, side * QUARTER_TURN),
    ]),
  ];
  const truck = (team: Team, side: number, paint: Paint): Part[] => [
    ...chassis(paint),
    ...bed(paint),
    ...(team === 'germany' ? german(paint) : american(paint)),
    P(box(1.9, 0.16, 0.09), SC[side], 'paint', 0, BED.height + 0.34, -2.76),
    ...on(badge(team, 0.34), 0, BED.height + 0.08, -2.78, 0, Math.PI),
  ];
  const wheel = (): Part[] => [
    {
      ...P(new T.TorusGeometry(0.3, 0.12, 6, 14), RUBBER, 'rubber', 0, 0, 0, 0, QUARTER_TURN),
      ao: 0.8,
    },
    P(cyl(0.24, 0.24, 0.14, 10), '#4c4d38', 'paint', 0, 0, 0, 0, 0, QUARTER_TURN),
    ...[0, 1, 2, 3].map((spoke) =>
      P(
        box(0.18, 0.07, 0.07),
        DARK,
        'steel',
        0,
        Math.cos((spoke * TAU) / 4) * 0.14,
        Math.sin((spoke * TAU) / 4) * 0.14,
      ),
    ),
  ];
  const box3 = (team: Team, paint: Paint, [w, h, d]: number[], isWooden: boolean): Part[] => [
    P(rbox(w, h, d, 0.03), isWooden ? PLANK : paint.t, isWooden ? 'wood' : 'paint', 0, h / 2, 0),
    ...[-0.36, 0.36].map((along) =>
      P(box(0.1, h + 0.04, d + 0.05), DARK_PLANK, 'wood', along * w, h / 2, 0),
    ),
    ...[0, Math.PI].flatMap((turn) =>
      at(on(badge(team, h * 0.62), 0, h / 2, d / 2 + 0.03), 0, 0, 0, turn),
    ),
  ];
  const crate = (team: Team, side: number, paint: Paint): Part[] => [
    P(rbox(1.72, 0.1, 1.42, 0.02), DARK_PLANK, 'wood', 0, 0.05, 0),
    ...at(box3(team, paint, [1.5, 0.78, 0.66], true), 0, 0.1, 0.32),
    ...at(box3(team, paint, [0.86, 0.6, 0.58], false), -0.36, 0.1, -0.36),
    ...at(box3(team, paint, [0.96, 0.52, 0.6], false), 0.12, 0.88, 0.24, 0.16),
    ...[0.3, 0.6].map((x) => P(rbox(0.2, 0.52, 0.42, 0.05), paint.t2, 'paint', x, 0.36, -0.36)),
    P(box(1.6, 0.09, 0.72), SC[side], 'paint', 0, 0.84, 0.33),
  ];
  const garrison = (team: Team, side: number, paint: Paint): Part[] => [
    ...[0, 1, 2].flatMap((course) => {
      const y = 0.14 + course * 0.26;
      const shift = course % 2 ? 0.07 : -0.07;
      return [
        P(rbox(3.3, 0.27, 0.42, 0.1), SANDBAG, 'canvas', shift, y, -1.2),
        ...[-1, 1].map((flank) =>
          P(rbox(0.42, 0.27, 2.3, 0.1), SANDBAG, 'canvas', flank * 1.5, y, shift - 0.05),
        ),
      ];
    }),
    ...[-1, 1].flatMap((flank) => [
      P(box(0.1, 1.75, 0.1), DARK_PLANK, 'wood', flank * 1.32, 0.87, 0.95),
      P(rbox(1.82, 0.07, 2.7, 0.03), CANVAS, 'canvas', flank * 0.82, 1.92, 0, 0, 0, flank * -0.42),
      P(box(0.34, 0.09, 2.74), SC[side], 'paint', flank * 1.34, 1.72, 0, 0, 0, flank * -0.42),
      ...on(badge(team, 0.62), flank * 0.7, 2.03, 0, -QUARTER_TURN, 0, flank * -0.42),
    ]),
    P(box(0.12, 0.12, 2.8), DARK_PLANK, 'wood', 0, 2.24, 0),
    ...at(box3(team, paint, [0.8, 0.5, 0.5], true), 0.55, 0, 0.1, 0.2),
    P(rbox(0.5, 0.42, 0.3, 0.04), paint.t2, 'paint', -0.5, 0.7, -0.75),
    P(cyl(0.012, 0.012, 1.5, 5), DARK, 'steel', -0.68, 1.6, -0.8),
    P(
      cyl(0.05, 0.065, FLAG_POLE.height, 8),
      LAMP,
      'paint',
      FLAG_POLE.x,
      FLAG_POLE.height / 2,
      FLAG_POLE.z,
    ),
  ];
  const flag = (team: Team, side: number): Part[] => [
    P(box(FLAG_WIDTH, 0.95, 0.04), SC[side], 'canvas', FLAG_WIDTH / 2 + 0.05, 0, 0),
    ...[0, Math.PI].flatMap((turn) =>
      at(on(badge(team, 0.5), 0, 0, 0.035), FLAG_WIDTH / 2 + 0.05, 0, 0, turn),
    ),
  ];
  return { truck, wheel, crate, garrison, flag };
};

export { AXLES, BED, FLAG_POLE, TRACK_HALF_WIDTH, WHEEL_RADIUS, supplyModels };
