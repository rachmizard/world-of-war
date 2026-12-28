import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// The result is one index.html that opens with a double click
export default defineConfig({
  root: at('src'),
  publicDir: false,
  build: { outDir: at('dist'), emptyOutDir: true, chunkSizeWarningLimit: 2000 },
  plugins: [
    react(),
    tailwindcss(),
    viteSingleFile(),
    {
      name: 'copy-to-root',
      apply: 'build',
      closeBundle() {
        copyFileSync(at('dist/index.html'), at('index.html'));
      },
    },
  ],
});
