import { CFG as C, Sim, type Bot, type Diff } from '../src/sim.ts';
// pemain: null (diam), atau profil AI {think, skill}
function play(seed: number, diff: Diff, me: Bot | null) {
  const G = Sim.newGame(seed, diff, 0), st = { prone: 0, nan: 0 }; let n = 0;
  while (!G.over && G.t < 1200) { if (me) Sim.ai(G, 0, me); Sim.step(G); G.ev.length = 0; if (++n % 20 === 0) for (const u of G.units) { if (u.sup > C.prone) st.prone++; if (!isFinite(u.x + u.z + u.hp + u.a)) st.nan++; if (Math.abs(u.x) > 30 || Math.abs(u.z) > 44) st.nan++; } }
  return { G, st };
}
export { play };
if (import.meta.main) {
  const N = +process.argv[2] || 40;
  const row = (name: string, diff: Diff, me: Bot | null) => { let w = 0, t: number[] = [], k = 0, l = 0, p = 0, bad = 0; for (let s = 1; s <= N; s++) { const { G, st } = play(s * 7919, diff, me); if (G.over?.win === 0) w++; t.push(G.t); k += G.sd[0].kill; l += G.sd[0].lost; p += st.prone; bad += st.nan; } t.sort((a, b) => a - b); console.log(name.padEnd(30), 'menang', (100 * w / N).toFixed(0) + '%', 'durasi mnt p10/50/90', [.1, .5, .9].map(q => (t[N * q | 0] / 60).toFixed(1)).join('/'), 'kill/lost', (k / N).toFixed(1), (l / N).toFixed(1), 'prone', (p / N).toFixed(0), 'rusak', bad); };
  row('diam lawan mudah', 'mudah', null);
  row('pemula (4s) lawan mudah', 'mudah', { think: 4, skill: .2 });
  row('pemula (4s) lawan normal', 'normal', { think: 4, skill: .2 });
  row('sedang (2s) lawan normal', 'normal', { think: 2, skill: .6 });
  row('jago (1s) lawan normal', 'normal', { think: 1.1, skill: 1 });
  row('jago (1s) lawan sulit', 'sulit', { think: 1.1, skill: 1 });
  row('sedang (2s) lawan sulit', 'sulit', { think: 2, skill: .6 });
}
