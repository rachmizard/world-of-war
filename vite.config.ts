import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Hasilnya satu berkas index.html yang bisa dibuka dengan klik dua kali
export default defineConfig({
  root: at('src'), publicDir: false, build: { outDir: at('dist'), emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  plugins: [react(), viteSingleFile(), { name: 'salin-ke-akar', apply: 'build', closeBundle() { copyFileSync(at('dist/index.html'), at('index.html')); } }],
});
