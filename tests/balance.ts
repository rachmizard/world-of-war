import { CFG as C, Sim, type Bot, type Diff } from '../src/sim.ts';
// me: null (idle), or an AI profile {think, skill}
function play(seed: number, diff: Diff, me: Bot | null) {
  const G = Sim.newGame(seed, diff, 0);
  const { halfWidth, halfDepth } = Sim.field(G.map);
  const st = { prone: 0, nan: 0 };
  let n = 0;
  while (!G.over && G.t < 1200) {
    if (me) Sim.ai(G, 0, me);
    Sim.step(G);
    G.ev.length = 0;
    if (++n % 20 === 0)
      for (const u of G.units) {
        if (u.sup > C.prone) st.prone++;
        if (!Number.isFinite(u.x + u.z + u.hp + u.a)) st.nan++;
        if (Math.abs(u.x) > halfWidth || Math.abs(u.z) > halfDepth) st.nan++;
      }
  }
  return { G, st };
}
export { play };
if (import.meta.main) {
  const perRow = +process.argv[2] || 40;
  const evenMatches = perRow * 8;
  const row = (name: string, diff: Diff, me: Bot | null, N = perRow) => {
    let w = 0;
    const t: number[] = [];
    let k = 0;
    let l = 0;
    let p = 0;
    let bad = 0;
    for (let s = 1; s <= N; s++) {
      const { G, st } = play(s * 7919, diff, me);
      if (G.over?.win === 0) w++;
      t.push(G.t);
      k += G.sd[0].kill;
      l += G.sd[0].lost;
      p += st.prone;
      bad += st.nan;
    }
    t.sort((a, b) => a - b);
    console.log(
      name.padEnd(30),
      'wins',
      `${((100 * w) / N).toFixed(0)}%`,
      'minutes p10/50/90',
      [0.1, 0.5, 0.9].map((q) => (t[(N * q) | 0] / 60).toFixed(1)).join('/'),
      'kill/lost',
      (k / N).toFixed(1),
      (l / N).toFixed(1),
      'prone',
      (p / N).toFixed(0),
      'broken',
      bad,
    );
  };
  row('idle vs easy', 'easy', null);
  row('novice (4s) vs easy', 'easy', { think: 4, skill: 0.2 });
  row('novice (4s) vs normal', 'normal', { think: 4, skill: 0.2 });
  row('average (2s) vs normal', 'normal', { think: 2, skill: 0.6 });
  row('expert (1s) vs normal', 'normal', { think: 1.1, skill: 1 });
  row('expert (1s) vs hard', 'hard', { think: 1.1, skill: 1 });
  row('average (2s) vs hard', 'hard', { think: 2, skill: 0.6 });
  const evenBot = { think: 2, skill: 0.6 };
  Object.assign(C.diff.normal, evenBot, { inc: 1 });
  row('same bot, same income', 'normal', evenBot, evenMatches);
}
