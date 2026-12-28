import { defineConfig } from '@playwright/test';
import { LAUNCH } from './harness.ts';

// On the same machine results match to the byte, so the defaults are strict.
// MAX_DIFF: share of pixels that may differ. THRESHOLD: colour difference per pixel to ignore (0-1).
// Loosen only when checking a Three.js upgrade, then look at the images
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  workers: 1,
  timeout: 180_000,
  reporter: [['list'], ['html', { open: 'never', outputFolder: '../../test-results/report' }]],
  outputDir: '../../test-results/visual',
  snapshotPathTemplate: '{testDir}/../baseline/screens/{arg}{ext}',
  expect: {
    toMatchSnapshot: {
      threshold: +(process.env.THRESHOLD ?? 0.01),
      maxDiffPixelRatio: +(process.env.MAX_DIFF ?? 0.001),
    },
  },
  use: {
    actionTimeout: 15_000,
    browserName: 'chromium',
    channel: LAUNCH.channel,
    launchOptions: { args: LAUNCH.args },
    viewport: { width: 640, height: 360 },
  },
});
