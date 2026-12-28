// Render load baseline per graphics tier. Draw calls and triangles do not depend on the machine,
// ms per frame may only be compared on the same machine.
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { FRAME, LAUNCH, open, run, state } from './harness.ts';

// N is even: the Medium tier draws the water reflection every second frame
const G = state(424242, 345);
const out: Record<string, { drawCalls: number; triangles: number; msPerFrame: number }> = {};
const N = 4;
const b = await chromium.launch(LAUNCH);
for (const gfx of ['low', 'mid', 'high'] as const) {
  const page = await b.newPage({ viewport: { width: 640, height: 360 } });
  const err = await open(page, gfx, { G, cam: { x: 0, z: 6, h: 34 } });
  await page.addStyleTag({ content: '#hud>*{display:none!important}' });
  await page.click('#b1');
  await run(page, 3);
  out[gfx] = await page.evaluate(
    async ([n, ms]) => {
      const gl = (document.getElementById('gl') as HTMLCanvasElement).getContext('webgl2')!;
      const px = new Uint8Array(4);
      const t: number[] = [];
      const { rig } = window;
      rig.gpu.calls = 0;
      rig.gpu.tris = 0;
      for (let i = 0; i < n; i++) {
        const a = Date.now();
        await rig.run(1, ms);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        t.push(Date.now() - a);
      }
      return {
        drawCalls: Math.round(rig.gpu.calls / n),
        triangles: Math.round(rig.gpu.tris / n),
        msPerFrame: t.sort((x, y) => x - y)[n >> 1],
      };
    },
    [N, FRAME],
  );
  if (err.length) throw new Error(`${gfx}: ${err.join('\n')}`);
  await page.close();
}
await b.close();
console.table(out);
if (process.argv.includes('--update'))
  writeFileSync(
    fileURLToPath(new URL('../baseline/perf.json', import.meta.url)),
    `${JSON.stringify(
      { machine: `${cpus().length} CPU, SwiftShader (no GPU), 640x360`, ...out },
      null,
      1,
    )}\n`,
  );
