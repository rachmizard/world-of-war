import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import {
  FRAME,
  LAUNCH,
  facingArmies,
  open,
  putCrate,
  putDrop,
  putGarrison,
  putTruckOnTheRoad,
  siegeOfHeadquarters,
  run,
  runUndrawn,
  state,
  takeBluff,
} from './harness.ts';
import type { Tier } from './harness.ts';

const QUIET_MATCH_SEED = 49;
const FIREFIGHT_MATCH_SEED = 6;
const CAMERA = { x: 0, z: 6, h: 34 };
const QUIET_SECOND = 4;
const FIREFIGHT_SECOND = 142;
function eightSquadsWithSupply() {
  const G = facingArmies(8);
  takeBluff(G);
  putCrate(G, 2);
  putTruckOnTheRoad(G, 0, 18, 14);
  putTruckOnTheRoad(G, 1, -18, -8);
  return G;
}
function eightSquadsWithGarrisons() {
  const G = eightSquadsWithSupply();
  G.crates = [];
  putGarrison(G, 1);
  putGarrison(G, 2);
  putGarrison(G, 3);
  return G;
}
function eightSquadsWithDrops() {
  const G = eightSquadsWithSupply();
  G.crates = [];
  putDrop(G, 0, 2, 6.8);
  putDrop(G, 1, 3, 6.8);
  return G;
}
const SCENES = {
  quiet: state(QUIET_MATCH_SEED, QUIET_SECOND),
  firefight: state(FIREFIGHT_MATCH_SEED, FIREFIGHT_SECOND),
  sixSquadsPerSide: facingArmies(6),
  eightSquadsPerSide: facingArmies(8),
  eightSquadsWithSupply: eightSquadsWithSupply(),
  eightSquadsWithGarrisons: eightSquadsWithGarrisons(),
  eightSquadsWithDrops: eightSquadsWithDrops(),
  enemyHeadquarters: siegeOfHeadquarters(),
  ownHeadquarters: siegeOfHeadquarters(),
};
const CAMERA_AT: Partial<Record<keyof typeof SCENES, number>> = {
  enemyHeadquarters: -70,
  ownHeadquarters: 70,
};
const TIERS: Tier[] = ['low', 'mid', 'high'];
const SECONDS_UNTIL_SMOKE_BUILDS_UP = (60 * FRAME) / 1000;
const FRAMES_UNTIL_TARGETS_EXIST = 2;
const EVEN_FRAMES_MEASURED = 4;

interface Load {
  drawCalls: number;
  triangles: number;
  msPerFrame: number;
}
const browser = await chromium.launch(LAUNCH);
async function measure(scene: keyof typeof SCENES, tier: Tier): Promise<Load> {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = await open(page, tier, {
    G: SCENES[scene],
    cam: { ...CAMERA, z: CAMERA_AT[scene] ?? CAMERA.z },
  });
  await page.addStyleTag({ content: '#hud>*{display:none!important}' });
  await page.click('#b1');
  await runUndrawn(page, SECONDS_UNTIL_SMOKE_BUILDS_UP, FRAME);
  await run(page, FRAMES_UNTIL_TARGETS_EXIST);
  const load = await page.evaluate(
    async ([frames, ms]) => {
      const gl = (document.getElementById('gl') as HTMLCanvasElement).getContext('webgl2')!;
      const pixel = new Uint8Array(4);
      const times: number[] = [];
      const { rig } = window;
      rig.gpu.calls = 0;
      rig.gpu.tris = 0;
      for (let i = 0; i < frames; i++) {
        const start = Date.now();
        await rig.run(1, ms);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        times.push(Date.now() - start);
      }
      return {
        drawCalls: Math.round(rig.gpu.calls / frames),
        triangles: Math.round(rig.gpu.tris / frames),
        msPerFrame: times.sort((a, b) => a - b)[Math.floor(frames / 2)],
      };
    },
    [EVEN_FRAMES_MEASURED, FRAME],
  );
  if (errors.length) throw new Error(`${tier} ${scene}: ${errors.join('\n')}`);
  await page.close();
  return load;
}
const loads: Record<string, Record<string, Load>> = {};
for (const tier of TIERS) {
  loads[tier] = {};
  for (const scene of Object.keys(SCENES) as (keyof typeof SCENES)[]) {
    loads[tier][scene] = await measure(scene, tier);
    console.log(tier, scene, loads[tier][scene]);
  }
}
await browser.close();
if (process.argv.includes('--update'))
  writeFileSync(
    fileURLToPath(new URL('../baseline/perf.json', import.meta.url)),
    `${JSON.stringify(
      { machine: `${cpus().length} CPU, SwiftShader (no GPU), 640x360`, ...loads },
      null,
      1,
    )}\n`,
  );
