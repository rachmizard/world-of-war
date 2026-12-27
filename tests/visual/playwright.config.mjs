import { defineConfig } from '@playwright/test';
import { LAUNCH } from './harness.mjs';

// Di mesin yang sama hasilnya sama sampai ke byte, jadi bawaannya ketat.
// TOLERANSI: bagian piksel yang boleh beda. WARNA: beda warna per piksel yang diabaikan (0-1).
// Longgarkan hanya saat memeriksa pindah versi Three.js, lalu lihat gambarnya
export default defineConfig({
  testDir: '.', testMatch: '*.spec.mjs', workers: 1, timeout: 180_000, reporter: [['list'], ['html', { open: 'never', outputFolder: '../../test-results/report' }]], outputDir: '../../test-results/visual',
  snapshotPathTemplate: '{testDir}/../baseline/gambar/{arg}{ext}',
  expect: { toMatchSnapshot: { threshold: +(process.env.WARNA ?? .01), maxDiffPixelRatio: +(process.env.TOLERANSI ?? .001) } },
  use: { actionTimeout: 15_000, browserName: 'chromium', channel: LAUNCH.channel, launchOptions: { args: LAUNCH.args }, viewport: { width: 640, height: 360 } },
});
