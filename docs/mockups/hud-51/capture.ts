import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from '@playwright/test';
import { PerspectiveCamera, Vector3 } from 'three';
import { FRAME, LAUNCH, open, run, state } from '../../../tests/visual/harness.ts';
import type { Kind, Match } from '../../../src/sim.ts';

type Placed = [side: number, kind: Kind, x: number, z: number, health: number];
type Spot = [name: string, x: number, z: number];

const SCENES = {
  front: {
    units: [
      [0, 'inf', -1, 5.4, 0.76],
      [0, 'mg', -16, 5.6, 0.95],
      [0, 'inf', 7, 12.5, 0.31],
      [0, 'tank', -5, 13, 0.71],
      [0, 'inf', -12, 9, 0.9],
      [0, 'inf', 14.5, 13, 0.84],
      [0, 'tank', 4, 20, 1],
      [1, 'inf', 3, -5.4, 0.7],
      [1, 'mg', 16, -5.2, 0.8],
      [1, 'tank', -6, -13, 0.9],
    ] as Placed[],
    spots: [
      ['s1', -18, 0],
      ['s2', 0, 0],
      ['s3', 18, 0],
      ['garrison', -9, 23],
      ['crate', 11, 25],
    ] as Spot[],
    booms: [
      [5, -2],
      [10, 4],
    ],
    camera: { x: 0, z: 5 },
  },
  hq: {
    units: [
      [0, 'inf', -5, -19, 0.76],
      [0, 'mg', -13, -15, 0.95],
      [0, 'inf', 6, -18, 0.27],
      [0, 'tank', 1.5, -14, 0.71],
      [0, 'inf', -9.5, -21, 0.9],
      [0, 'inf', 12, -16, 0.84],
      [0, 'tank', 8, -11, 1],
      [0, 'mg', -3, -9, 1],
      [1, 'inf', -1, -31, 0.7],
      [1, 'inf', 10, -28, 0.5],
    ] as Placed[],
    spots: [
      ['s1', -11, -25],
      ['s2', 11, -23],
      ['nest1', -6, -34],
      ['nest2', 7, -34],
      ['garrison', -6, -4],
    ] as Spot[],
    booms: [
      [-6, -31],
      [3, -26],
    ],
    camera: { x: 0, z: -22 },
  },
};
const SIZES = {
  upright: { width: 390, height: 700, scale: 1.5, zoom: 36 },
  sideways: { width: 844, height: 390, scale: 1.5, zoom: 27 },
  laptop: { width: 1280, height: 720, scale: 1, zoom: 31 },
};
const RADIANS = Math.PI / 180;
const FULL_HEALTH = { inf: 126, mg: 63, tank: 420 };
const JPEG_QUALITY = 0.76;
const RING_RADIUS = 6;
const RING_STEPS = 36;

function battle(scene: (typeof SCENES)['front']): Match {
  const match = state(424242, 16);
  const pattern = match.units[0];
  match.units = scene.units.map(([side, kind, x, z, health], index) => ({
    ...structuredClone(pattern),
    id: 100 + index,
    s: side,
    k: kind,
    x,
    z,
    px: x,
    pz: z,
    a: side ? 0 : Math.PI,
    ta: side ? 0 : Math.PI,
    hp: FULL_HEALTH[kind] * health,
    path: [],
    cov: -1,
    goal: -1,
    st: 'idle',
    set: 9,
    tgt: 0,
    focus: 0,
    vis: 9,
  }));
  match.ids = 200;
  match.proj = scene.booms.map(([x, z]) => ({
    k: 'gren',
    s: 0,
    t: 0.06,
    T: 1.3,
    x,
    z,
    fx: 0,
    fz: z + 12,
  }));
  match.pt = [
    { own: 0, by: -1, p: 0 },
    { own: -1, by: 0, p: 0.6 },
    { own: 1, by: -1, p: 0 },
  ];
  return match;
}
function projector(size: (typeof SIZES)['laptop'], target: { x: number; z: number }) {
  const { width, height, zoom } = size;
  const pitch = (40 + (15 * (zoom - 16)) / 62) * RADIANS;
  const camera = new PerspectiveCamera(width < height ? 58 : 44, width / height, 0.1, 500);
  camera.position.set(target.x, zoom, target.z + zoom / Math.tan(pitch));
  camera.lookAt(target.x, 0, target.z);
  camera.updateMatrixWorld();
  return (x: number, z: number, y = 0) => {
    const point = new Vector3(x, y, z).project(camera);
    return [
      Math.round(((point.x + 1) / 2) * width),
      Math.round(((1 - point.y) / 2) * height),
    ] as const;
  };
}

const here = fileURLToPath(new URL('.', import.meta.url));
const browser = await chromium.launch({ args: LAUNCH.args });
const fieldFile = `${here}field.json`;
const field: Record<string, object> = existsSync(fieldFile)
  ? JSON.parse(readFileSync(fieldFile, 'utf8'))
  : {};
for (const [sceneName, scene] of Object.entries(SCENES))
  for (const [sizeName, size] of Object.entries(SIZES)) {
    const picture = `${here}${sceneName}-${sizeName}.jpg`;
    if (existsSync(picture)) continue;
    const touch = sizeName !== 'laptop';
    const context = await browser.newContext({
      ...(touch ? { isMobile: true, hasTouch: true, userAgent: devices['iPhone 15'].userAgent } : {}),
      viewport: { width: size.width, height: size.height },
      deviceScaleFactor: size.scale,
    });
    const page = await context.newPage();
    const errors = await open(page, 'mid', {
      G: battle(scene),
      cam: { ...scene.camera, h: size.zoom },
    });
    await page.addStyleTag({
      content: '#hud>*{display:none!important}#ov{visibility:hidden}',
    });
    if (touch) await page.tap('#b1');
    else await page.click('#b1');
    await run(page, 1);
    const jpeg = await page.evaluate(
      ([frameMs, quality]) => {
        void window.rig.run(1, frameMs);
        return document.querySelector<HTMLCanvasElement>('#gl')!.toDataURL('image/jpeg', quality);
      },
      [FRAME, JPEG_QUALITY],
    );
    const project = projector(size, scene.camera);
    field[`${sceneName}-${sizeName}`] = {
      units: scene.units.map(([side, kind, x, z, health]) => [side, kind, ...project(x, z, 3), health]),
      spots: Object.fromEntries(scene.spots.map(([name, x, z]) => [name, project(x, z)])),
      rings: Object.fromEntries(
        scene.spots
          .filter(([name]) => /^s\d/.test(name))
          .map(([name, x, z]) => [
            name,
            Array.from({ length: RING_STEPS }, (_, step) => {
              const angle = (step / RING_STEPS) * 2 * Math.PI;
              return project(x + Math.sin(angle) * RING_RADIUS, z + Math.cos(angle) * RING_RADIUS);
            }).flat(),
          ]),
      ),
    };
    writeFileSync(fieldFile, JSON.stringify(field));
    writeFileSync(picture, Buffer.from(jpeg.split(',')[1], 'base64'));
    console.log(sceneName, sizeName, errors);
    await context.close();
  }
await browser.close();
