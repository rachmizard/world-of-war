import * as T from 'three';
import { createRoot } from '@react-three/fiber';
import { CFG, Sim } from '../sim.ts';
import type { Kind, Side } from '../sim.ts';
import { FIRST_MAP } from '../maps.ts';
import { app } from './state.ts';
import type { Tier } from './state.ts';

const $ = <E extends HTMLElement = HTMLElement>(i: string) => document.getElementById(i) as E;
const C = CFG;
const { U } = C;
const MINUTES_PER_SECTOR = C.breakthrough.secondsPerSector / 60;
const field = Sim.field(FIRST_MAP);
const sectorName = (sector: number) =>
  app.team === 'america' ? field.sectorNames[sector] : field.sectorNames.toReversed()[sector];
const METRES_OF_SURF = 2;
const WATERLINES = [
  field.sectors[0].south - METRES_OF_SURF,
  field.sectors.at(-1)!.north + METRES_OF_SURF,
];
const landingSector = (attacker: Side) => Sim.landingSector({ map: field.id }, attacker);
const frontLines = () => {
  const { attacker, sectors } = app.G;
  const between = field.sectors
    .slice(0, -1)
    .flatMap(({ north }, i) => (sectors[i].own === sectors[i + 1].own ? [] : [north]));
  const isLanding = attacker !== null && sectors[landingSector(attacker)].own !== attacker;
  return isLanding ? [WATERLINES[attacker], ...between] : between;
};
const SC = ['#4aa8ff', '#ff5b3a'];
const SD = ['#1d5fa8', '#b0301a'];
const KS: Kind[] = ['inf', 'mg', 'tank'];
const hyp = Math.hypot;
const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const { clamp } = Sim;
const { wrap } = Sim;
// Ownership has a shape as well as a colour, in a 32 px box: mine is a square, the enemy's a diamond, nobody's a circle. SD: side colours dark enough for white letters
const MARK = [
  'M4 4H28V28H4z',
  'M16 0L32 16L16 32L0 16z',
  'M16 2a14 14 0 1 1 0 28a14 14 0 1 1 0-28z',
];
const TRUCK_SHAPE =
  'M1 5h13v11H1zM15 9h4l4 4v3h-8zM6 15a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM18 15a3 3 0 1 1 0 6 3 3 0 0 1 0-6z';
const DROP_SHAPE =
  'M12 1a10 8 0 0 1 10 8H2a10 8 0 0 1 10-8zM8 16h8v7H8zM2.500 10h2l5 6h-2zM21.500 10h-2l-5 6h2z';
const GARRISON_SHAPE = 'M11 1h10l-3 3 3 3h-8v2l10 12H1L11 9zM12 13l-4.500 8h9z';
const LOCKED_GARRISON_SHAPE = 'M12 7l11 14H1zM12 13l-4.500 8h9z';
const FREE = '#4a4e3c';
const mark = (own: number) => (own < 0 ? 2 : own);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let seedR = 7;
const reseed = (seed: number) => {
  const previousSeed = seedR;
  seedR = seed;
  return previousSeed;
};
const rr = () => {
  const v = Math.sin(seedR++ * 127.1) * 43758.5453;
  return v - Math.floor(v);
};
let ren: T.WebGLRenderer;
try {
  ren = new T.WebGLRenderer({
    canvas: $<HTMLCanvasElement>('gl'),
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  });
} catch (e) {
  $('b1').textContent = 'Game ini butuh WebGL 2. Coba browser lain.';
  throw e;
}
const scene = new T.Scene();
const cam3 = new T.PerspectiveCamera(50, 1, 4, 430);
const cam = { x: 0, z: field.headquarters[0].z - 17, h: 44 };
// React Three Fiber root on the existing canvas. `legacy` turns colour management off: colours are written in linear light, or converted by hand where they are hex.
// The camera and frame loop stay ours: look() moves the camera, src/scene/Scene.tsx advances the loop
Object.assign(cam3, { manual: true });
const stage = createRoot(ren.domElement);
void stage.configure({
  gl: ren,
  scene,
  camera: cam3 as T.PerspectiveCamera & { manual?: boolean },
  legacy: true,
  linear: true,
  flat: true,
  shadows: 'basic',
  frameloop: 'never',
  dpr: 1,
  size: { width: 1, height: 1, top: 0, left: 0 },
});
const stageState = stage.render(null);
const sun = new T.DirectionalLight(new T.Color(1, 0.9, 0.77), 3 * Math.PI);
sun.castShadow = true;
sun.shadow.bias = -0.0004;
Object.assign(sun.shadow.camera, { near: 10, far: 170 });
const AUTO =
  matchMedia('(pointer:coarse)').matches ||
  Math.min(window.screen.width, window.screen.height) < 700
    ? 'mid'
    : ('high' as Tier);
const V = new T.Vector3(); // scratch vector, overwritten by every use

export {
  clamp,
  lerp,
  hyp,
  TAU,
  ren,
  scene,
  stage,
  stageState,
  AUTO,
  C,
  MINUTES_PER_SECTOR,
  field,
  frontLines,
  landingSector,
  sectorName,
  rr,
  reseed,
  U,
  sun,
  cam3,
  V,
  cam,
  $,
  wrap,
  SC,
  SD,
  KS,
  MARK,
  TRUCK_SHAPE,
  DROP_SHAPE,
  GARRISON_SHAPE,
  LOCKED_GARRISON_SHAPE,
  FREE,
  mark,
  calm,
};
