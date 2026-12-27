// Patokan beban render per tingkat grafis. Panggilan gambar dan segitiga tidak bergantung pada mesin,
// ms per frame hanya boleh dibandingkan di mesin yang sama.
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { FRAME, LAUNCH, open, run, state } from './harness.ts';

// N genap: pantulan air di tingkat Sedang digambar tiap dua frame
const G = state(424242, 345), out: Record<string, { drawCalls: number; triangles: number; msPerFrame: number }> = {}, N = 4, b = await chromium.launch(LAUNCH);
for (const gfx of ['low', 'mid', 'high'] as const) {
  const page = await b.newPage({ viewport: { width: 640, height: 360 } }), err = await open(page, gfx, { G, cam: { x: 0, z: 6, h: 34 } });
  await page.addStyleTag({ content: '#hud>*{display:none!important}' }); await page.click('#b1'); await run(page, 3);
  out[gfx] = await page.evaluate(async ([n, ms]) => {
    const gl = (document.getElementById('gl') as HTMLCanvasElement).getContext('webgl2')!, px = new Uint8Array(4), t: number[] = [], uji = window.uji; uji.gpu.calls = uji.gpu.tris = 0;
    for (let i = 0; i < n; i++) { const a = Date.now(); await uji.run(1, ms); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(Date.now() - a); }
    return { drawCalls: Math.round(uji.gpu.calls / n), triangles: Math.round(uji.gpu.tris / n), msPerFrame: t.sort((a, b) => a - b)[n >> 1] };
  }, [N, FRAME]);
  if (err.length) throw new Error(gfx + ': ' + err.join('\n')); await page.close();
}
await b.close(); console.table(out);
if (process.argv.includes('--update')) writeFileSync(fileURLToPath(new URL('../baseline/perf.json', import.meta.url)), JSON.stringify({ mesin: `${cpus().length} CPU, SwiftShader (tanpa GPU), 640x360`, ...out }, null, 1) + '\n');
