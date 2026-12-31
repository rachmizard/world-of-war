import * as T from 'three';
import { SC, TAU } from './core.ts';
import type { Team } from './state.ts';
import type { ModelKit, Part } from './world.ts';

const CLOTH = '#e6e3d6';
const ROPE = '#cfc8ae';
const DARK = '#232320';
const GLASS = '#1b2426';
const GORES = 8;
const RIM = { radius: 2.3, height: 3.1 };
const CANOPY_PROFILE = [
  [RIM.radius, 0],
  [2.22, 0.5],
  [1.8, 1.05],
  [1.1, 1.45],
  [0.4, 1.62],
  [0, 1.64],
].map(([radius, height]) => new T.Vector2(radius, height));
const HALF_SPAN = 5.2;
const QUARTER_TURN = Math.PI / 2;
const PAINT: Record<Team, { top: string; engine: string }> = {
  america: { top: '#5b6040', engine: '#484c33' },
  germany: { top: '#59615c', engine: '#454b48' },
};
const NOSE_ENGINE: Record<Team, boolean> = { america: false, germany: true };

const dropModels = ({ P, on, box, cyl, rbox, limb, star, cross }: ModelKit) => {
  const parachute = (side: number): Part[] => [
    ...Array.from({ length: GORES }, (_, gore) =>
      P(
        new T.LatheGeometry(CANOPY_PROFILE, 2, (gore * TAU) / GORES, TAU / GORES),
        gore % 2 ? SC[side] : CLOTH,
        'canvas',
        0,
        RIM.height,
        0,
      ),
    ),
    ...Array.from({ length: GORES / 2 }, (_, line) => {
      const angle = (line * 2 * TAU) / GORES;
      return limb(
        [Math.sin(angle) * 0.5, 0, Math.cos(angle) * 0.5],
        [Math.sin(angle) * RIM.radius, RIM.height, Math.cos(angle) * RIM.radius],
        0.03,
        ROPE,
        'canvas',
      );
    }),
  ];
  const engine = (x: number, z: number, team: Team): Part[] => [
    P(cyl(0.34, 0.4, 1.3, 9), PAINT[team].engine, 'paint', x, 0, z, QUARTER_TURN),
    P(cyl(0.85, 0.85, 0.03, 14), '#6b6b62', 'glass', x, 0, z + 0.72, QUARTER_TURN),
    P(box(1.6, 0.12, 0.05), DARK, 'steel', x, 0, z + 0.75, 0, 0, 0.5),
  ];
  const aircraft = (team: Team, side: number): Part[] => {
    const { top } = PAINT[team];
    const badge = () => (team === 'germany' ? cross(1.1) : star(0.62));
    return [
      P(cyl(0.62, 0.62, 3.6, 10), top, 'paint', 0, 0, 0.7, QUARTER_TURN),
      P(cyl(0.36, 0.62, 1, 10), top, 'paint', 0, 0, 3, QUARTER_TURN),
      P(cyl(0.62, 0.16, 3, 10), top, 'paint', 0, 0.1, -2.6, QUARTER_TURN),
      P(rbox(0.8, 0.3, 0.6, 0.08), GLASS, 'glass', 0, 0.46, 2.5),
      P(rbox(2 * HALF_SPAN, 0.16, 1.5, 0.07), top, 'paint', 0, -0.15, 1),
      P(rbox(3.6, 0.1, 0.85, 0.04), top, 'paint', 0, 0.25, -3.7),
      P(rbox(0.1, 1.3, 1, 0.04), top, 'paint', 0, 0.85, -3.75),
      ...[-1, 1].flatMap((wing) => [
        ...engine(wing * 1.7, 1.9, team),
        P(box(0.5, 0.18, 1.52), SC[side], 'paint', wing * (HALF_SPAN - 0.8), -0.15, 1),
        ...on(badge(), wing * 3.1, -0.05, 1, -QUARTER_TURN, Math.PI),
      ]),
      ...(NOSE_ENGINE[team] ? engine(0, 3.4, team) : []),
    ];
  };
  return { parachute, aircraft };
};

export { dropModels };
