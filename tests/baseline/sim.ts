// Simulation baseline for the migration: fingerprints of state G must match bit for bit.
// `bun run baseline:sim` compares, add `--update` to rewrite.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MAPS } from '../../src/maps.ts';
import { CFG, Sim, type Diff } from '../../src/sim.ts';

if (process.versions.bun) {
  console.error('Run this with Node: Bun rounds numbers differently from Chrome.');
  process.exit(1);
}
const file = fileURLToPath(new URL('sim.json', import.meta.url));
const update = process.argv.includes('--update');
const hash = (v: unknown) =>
  createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);

// Bot against AI. Events (G.ev) count too, because the view depends on them.
function trace(seed: number, diff: Diff) {
  const G = Sim.newGame(seed, diff, 0);
  const marks: string[] = [];
  const ev = createHash('sha256');
  for (let n = 1; !G.over && G.t < 1200; n++) {
    Sim.ai(G, 0, { think: 2, skill: 0.6 });
    Sim.step(G);
    ev.update(JSON.stringify(G.ev));
    G.ev.length = 0;
    if (n % 600 === 0) marks.push(hash(G));
  }
  return {
    t: +G.t.toFixed(2),
    win: G.over?.win ?? null,
    marks,
    end: hash(G),
    ev: ev.digest('hex').slice(0, 16),
  };
}

type Trace = ReturnType<typeof trace>;
interface Prints {
  cfg: string;
  maps: Record<string, string>;
  runs: Record<string, Trace>;
}
const now: Prints = {
  cfg: hash(CFG),
  maps: Object.fromEntries(Object.entries(MAPS).map(([id, map]) => [id, hash(map)])),
  runs: {},
};
for (const diff of Object.keys(CFG.diff) as Diff[])
  for (const seed of [1, 7919, 424242, 987654321]) now.runs[`${diff}/${seed}`] = trace(seed, diff);
if (update) {
  writeFileSync(file, `${JSON.stringify(now, null, 1)}\n`);
  console.log(`sim.json written, Node ${process.version}`);
  process.exit(0);
}
if (!existsSync(file)) {
  console.error('sim.json is missing. Run with --update.');
  process.exit(1);
}

const old: Prints = JSON.parse(readFileSync(file, 'utf8'));
let bad = 0;
if (old.cfg !== now.cfg) {
  bad++;
  console.error('DIFF  CFG');
}
for (const id of new Set([...Object.keys(old.maps ?? {}), ...Object.keys(now.maps)])) {
  if (old.maps?.[id] === now.maps[id]) continue;
  bad++;
  console.error(`DIFF  map ${id}`);
}
for (const k of new Set([...Object.keys(old.runs), ...Object.keys(now.runs)])) {
  const a: Trace | undefined = old.runs[k];
  const b: Trace | undefined = now.runs[k];
  if (JSON.stringify(a) === JSON.stringify(b)) continue;
  bad++;
  const i = a && b ? a.marks.findIndex((m, j) => m !== b.marks[j]) : -1;
  console.error(`DIFF  ${k}${i >= 0 ? `, starts before second ${(i + 1) * 30}` : ''}`);
}
console.log(bad ? `${bad} differences` : `Identical: ${Object.keys(now.runs).length} matches`);
process.exit(bad ? 1 : 0);
