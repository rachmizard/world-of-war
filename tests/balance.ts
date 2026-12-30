import { CFG as C, Sim, type Bot, type Diff } from '../src/sim.ts';

const SAMPLE_EVERY_STEPS = 20;

function play(seed: number, diff: Diff, me: Bot | null) {
  const G = Sim.newGame(seed, diff, 0);
  const { halfWidth, halfDepth } = Sim.field(G.map);
  const st = { prone: 0, nan: 0, frontMoves: 0 };
  let n = 0;
  while (!G.over) {
    if (me) Sim.ai(G, 0, me);
    Sim.step(G);
    st.frontMoves += G.ev.filter(({ k }) => k === 'sector').length;
    G.ev.length = 0;
    if (++n % SAMPLE_EVERY_STEPS === 0)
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
    const matches = Array.from({ length: N }, (_, i) => play((i + 1) * 7919, diff, me));
    const share = (counts: (match: (typeof matches)[number]) => boolean) =>
      `${((100 * matches.filter(counts).length) / N).toFixed(0)}%`;
    const mean = (value: (match: (typeof matches)[number]) => number) =>
      matches.reduce((sum, match) => sum + value(match), 0) / N;
    const minutes = matches.map(({ G }) => G.t / 60).sort((a, b) => a - b);
    console.log(
      name.padEnd(24),
      'wins',
      share(({ G }) => G.over!.win === 0),
      'draws',
      share(({ G }) => G.over!.win === null),
      'to the clock',
      share(({ G }) => !G.left),
      'minutes p10/50/90',
      [0.1, 0.5, 0.9].map((q) => minutes[(N * q) | 0].toFixed(1)).join('/'),
      'front moves',
      mean(({ st }) => st.frontMoves).toFixed(1),
      'kill/lost',
      mean(({ G }) => G.sd[0].kill).toFixed(1),
      mean(({ G }) => G.sd[0].lost).toFixed(1),
      'prone',
      mean(({ st }) => st.prone).toFixed(0),
      'broken',
      matches.reduce((sum, { st }) => sum + st.nan, 0),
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
