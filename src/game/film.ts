import { Sim } from '../sim.ts';
import type { Kind, Match, XZ } from '../sim.ts';
import { calm, cam, cam3, clamp, field, lerp } from './core.ts';
import { app, ui } from './state.ts';
import type { Screen, Team } from './state.ts';
import { riseAt } from './world.ts';
import { film, size, vh, vw } from './camera.ts';
import type { Shot } from './camera.ts';

type Station = Pick<Shot, 'eye' | 'target' | 'fov'>;
type StationName = 'title' | 'root' | 'setup' | 'aside';
type Placement = [kind: Kind, x: number, z: number, heading: number];
interface Stage {
  stations: Record<StationName, Station>;
  units: Placement[];
  route: { from: XZ; to: XZ };
}

const southEdge = field.halfDepth;
const STAGES: Record<Team, Stage> = {
  america: {
    stations: {
      title: { eye: [2, 3.6, southEdge + 9], target: [0, 2.6, southEdge - 10], fov: 38 },
      root: { eye: [6.4, 2.3, southEdge + 2.5], target: [1.2, 2.3, southEdge - 10], fov: 40 },
      setup: { eye: [2.6, 1.7, southEdge - 21], target: [-1.8, 1.9, southEdge - 8], fov: 38 },
      aside: { eye: [-4, 2, southEdge - 1], target: [6, 1.8, southEdge - 11], fov: 36 },
    },
    units: [
      ['tank', 0, southEdge - 8, 2.6],
      ['inf', 5, southEdge - 7, 2.8],
      ['inf', -5, southEdge - 10, 3],
    ],
    route: { from: [-9.4, southEdge - 1], to: [-11, southEdge - 38] },
  },
  germany: {
    stations: {
      title: { eye: [9.6, 4.4, southEdge - 6], target: [0.4, 2.2, southEdge - 17], fov: 44 },
      root: { eye: [7.2, 2.3, southEdge - 5.6], target: [1.2, 2.3, southEdge - 16.6], fov: 42 },
      setup: { eye: [2.6, 1.7, southEdge - 27], target: [-1.8, 1.9, southEdge - 14], fov: 38 },
      aside: { eye: [-4, 2, southEdge - 7], target: [6, 1.8, southEdge - 17], fov: 36 },
    },
    units: [
      ['tank', 0, southEdge - 14, 2.6],
      ['inf', 5, southEdge - 13, 2.8],
      ['inf', -5, southEdge - 16, 3],
    ],
    route: { from: [-19, southEdge - 2], to: [-19, southEdge - 36] },
  },
};
const STATION_OF: Record<Screen, StationName> = {
  title: 'title',
  root: 'root',
  operation: 'setup',
  setup: 'setup',
  settings: 'aside',
  manual: 'aside',
  credits: 'aside',
  leave: 'root',
};

const FLIGHT_SECONDS = 1.9;
const LIFT_PER_METRE = 0.08;
const SHADOW_REACH = 36;
const NARROWEST_VIEW = Math.tan((38 / 2) * (Math.PI / 180));
const WIDEST_FOV = 74;
const SUBJECT_BESIDE_PANEL: [number, number] = [-0.21, 0];
const SUBJECT_RAISED_BY: Record<StationName, number> = {
  title: 0.06,
  root: 0.2,
  setup: 0.29,
  aside: 0.29,
};

let runners = 0;
let raised = SUBJECT_RAISED_BY.title;
let secondsToBlast = 3;
let heading: { station: Station; from: Station; progress: number } | null = null;
const pointer = { x: 0, y: 0 };
const parallax = { x: 0, y: 0 };

window.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse') return;
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
});

function place(match: Match, [kind, x, z, angle]: Placement) {
  Sim.spawn(match, 0, kind);
  const unit = match.units.at(-1)!;
  Object.assign(unit, { x, z, px: x, pz: z, a: angle, ta: angle });
  return unit;
}
function sendRunners(match: Match) {
  const { from, to } = STAGES[app.team].route;
  const squad = Sim.get(match, runners);
  if (!squad || squad.st !== 'idle') return;
  Object.assign(squad, { x: from[0], z: from[1], px: from[0], pz: from[1], cov: -1, goal: -1 });
  Sim.move(match, squad, ...to);
}
function stageScene() {
  const match = Sim.newGame((Math.random() * 1e9) | 0, 'normal', true, field.id);
  const { units, route } = STAGES[app.team];
  match.units = [];
  units.forEach((unit) => place(match, unit));
  runners = place(match, ['inf', ...route.from, Math.PI]).id;
  heading = null;
  return match;
}
function shellTheDistance(dt: number) {
  secondsToBlast -= dt;
  if (secondsToBlast > 0) return;
  secondsToBlast = 3 + Math.random() * 5;
  const x = (Math.random() - 0.5) * (field.width - 10);
  app.G.ev.push({ k: 'boom', x, z: southEdge - 60 - Math.random() * 18, r: 3.4 });
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const between = (a: Shot['eye'], b: Shot['eye'], t: number): Shot['eye'] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
function bearing({ eye, target }: Station) {
  const x = eye[0] - target[0];
  const z = eye[2] - target[2];
  return { angle: Math.atan2(x, z), radius: Math.hypot(x, z) };
}
function fly(station: Station, dt: number): Station {
  if (!heading) heading = { station, from: station, progress: 1 };
  if (heading.station !== station) {
    heading = { station, from: glide(heading), progress: calm.matches ? 1 : 0 };
  }
  heading.progress = Math.min(1, heading.progress + dt / FLIGHT_SECONDS);
  return glide(heading);
}
function orbit(from: Station, to: Station, centre: Shot['target'], t: number): Shot['eye'] {
  const start = bearing(from);
  const end = bearing(to);
  const turn = Math.atan2(Math.sin(end.angle - start.angle), Math.cos(end.angle - start.angle));
  const angle = start.angle + turn * t;
  const radius = lerp(start.radius, end.radius, t);
  return [
    centre[0] + Math.sin(angle) * radius,
    lerp(from.eye[1], to.eye[1], t),
    centre[2] + Math.cos(angle) * radius,
  ];
}
function glide({ station, from, progress }: NonNullable<typeof heading>): Station {
  const t = ease(progress);
  const target = between(from.target, station.target, t);
  const eye = orbit(from, station, target, t);
  const distance = Math.hypot(station.eye[0] - from.eye[0], station.eye[2] - from.eye[2]);
  eye[1] += Math.sin(t * Math.PI) * distance * LIFT_PER_METRE;
  return {
    eye,
    target,
    fov: lerp(from.fov, station.fov, t),
  };
}
function fitFov(fov: number) {
  const needed = (2 * Math.atan(NARROWEST_VIEW / (vw / vh)) * 180) / Math.PI;
  return clamp(Math.max(fov, needed), 20, WIDEST_FOV);
}

function direct(dt: number, now: number) {
  sendRunners(app.G);
  shellTheDistance(dt);
  const name = STATION_OF[ui.getState().screen];
  const { eye, target, fov } = fly(STAGES[app.team].stations[name], dt);
  const follow = calm.matches ? 1 : 1 - Math.exp(-dt * 3);
  raised += (SUBJECT_RAISED_BY[name] - raised) * follow;
  parallax.x += (pointer.x - parallax.x) * follow;
  parallax.y += (pointer.y - parallax.y) * follow;
  const sway = calm.matches ? 0 : 1;
  const swayX = (Math.sin(now / 3100) * 0.2 + parallax.x * 0.55) * sway;
  const swayY = (Math.sin(now / 4300) * 0.07 - parallax.y * 0.22) * sway;
  const stageHeight = riseAt(southEdge);
  film.shot = {
    eye: [eye[0] + swayX, stageHeight + eye[1] + swayY, eye[2]],
    target: [target[0], stageHeight + target[1], target[2]],
    fov: fitFov(fov),
    shift: vw < vh ? [0, raised] : SUBJECT_BESIDE_PANEL,
    reach: SHADOW_REACH,
  };
  Object.assign(cam, { x: target[0], z: target[2], h: 20 });
}
function stopFilm() {
  film.shot = null;
  cam3.clearViewOffset();
  size();
}

export { direct, stageScene, stopFilm };
