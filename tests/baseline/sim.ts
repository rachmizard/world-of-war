// Patokan simulasi untuk migrasi: sidik jari state G harus sama persis bit demi bit.
// `bun run baseline:sim` membandingkan, tambah `--update` untuk menulis ulang.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CFG, Sim, type Diff } from '../../src/sim.ts';

if (process.versions.bun) { console.error('Jalankan dengan Node: pembulatan angka di Bun beda dari Chrome.'); process.exit(1); }
const file = fileURLToPath(new URL('sim.json', import.meta.url)), update = process.argv.includes('--update');
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);

// Bot lawan AI. Kejadian (G.ev) ikut dihitung karena tampilan bergantung padanya.
function trace(seed: number, diff: Diff) {
  const G = Sim.newGame(seed, diff, 0), marks: string[] = []; let ev = createHash('sha256');
  for (let n = 1; !G.over && G.t < 1200; n++) {
    Sim.ai(G, 0, { think: 2, skill: .6 }); Sim.step(G); ev.update(JSON.stringify(G.ev)); G.ev.length = 0;
    if (n % 600 === 0) marks.push(hash(G));
  }
  return { t: +G.t.toFixed(2), win: G.over?.win ?? null, marks, end: hash(G), ev: ev.digest('hex').slice(0, 16) };
}

type Trace = ReturnType<typeof trace>; type Prints = { cfg: string; runs: Record<string, Trace> };
const now: Prints = { cfg: hash(CFG), runs: {} };
for (const diff of Object.keys(CFG.diff) as Diff[]) for (const seed of [1, 7919, 424242, 987654321]) now.runs[`${diff}/${seed}`] = trace(seed, diff);
if (update) { writeFileSync(file, JSON.stringify(now, null, 1) + '\n'); console.log('sim.json ditulis, Node ' + process.version); process.exit(0); }
if (!existsSync(file)) { console.error('sim.json belum ada. Jalankan dengan --update.'); process.exit(1); }

const old: Prints = JSON.parse(readFileSync(file, 'utf8')); let bad = 0;
if (old.cfg !== now.cfg) { bad++; console.error('BEDA  CFG'); }
for (const k of new Set([...Object.keys(old.runs), ...Object.keys(now.runs)])) {
  const a: Trace | undefined = old.runs[k], b: Trace | undefined = now.runs[k]; if (JSON.stringify(a) === JSON.stringify(b)) continue; bad++;
  const i = a && b ? a.marks.findIndex((m, j) => m !== b.marks[j]) : -1;
  console.error(`BEDA  ${k}` + (i >= 0 ? `, mulai sebelum detik ${(i + 1) * 30}` : ''));
}
console.log(bad ? `${bad} perbedaan` : `Sama persis: ${Object.keys(now.runs).length} match`); process.exit(bad ? 1 : 0);
