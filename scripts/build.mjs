// Gabungkan src/ menjadi satu berkas index.html yang bisa langsung dibuka.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = path => readFileSync(root + path, 'utf8');

const sim = read('src/sim.js').split('if (typeof module')[0].trimEnd(); // buang ekspor untuk Node
const files = readdirSync(root + 'src/game').filter(f => f.endsWith('.js')).sort();
// Semua modul berbagi satu blok, jadi variabelnya tidak bocor ke window.
const game = '{ // ===== TAMPILAN 3D: membaca state G dan memanggil Sim =====\n' + files.map(f => read('src/game/' + f)).join('') + '}';

for (const [name, code] of [['src/sim.js', sim], ['src/game', game]]) {
  try { new Function(code); } catch (e) { console.error(`Kesalahan sintaks di ${name}: ${e.message}`); process.exit(1); }
}
const html = read('src/index.html').replace('/*SIM*/', () => sim).replace('/*GAME*/', () => game);
writeFileSync(root + 'index.html', html);
console.log(`index.html dibuat dari ${files.length} modul, ${(html.length / 1024).toFixed(0)} KB`);
