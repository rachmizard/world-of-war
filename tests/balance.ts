import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { FIRST_MAP } from '../src/maps.ts';
import { CFG as C, Sim, type Bot, type Diff, type Match, type Side } from '../src/sim.ts';

const SAMPLE_EVERY_STEPS = 20;
const SEED_STEP = 7919;
const CORES = 2;
const NAME_WIDTH = 30;
const MATCHES_FOR_A_TARGET = 8;

interface Row {
  name: string;
  diff: Diff;
  player: Bot | null;
  timesMatches?: number;
  isEven?: boolean;
  withoutTruck?: Side[];
  withoutDrops?: Side[];
  attacker?: Side;
}
const PLAYER = 0;
const ENEMY = 1;
const novice = { think: 4, skill: 0.2 };
const average = { think: 2, skill: 0.6 };
const expert = { think: 1.1, skill: 1 };
const PLAYERS = {
  'novice (4s)': novice,
  'average (2s)': average,
  'expert (1s)': expert,
};
const breakthroughRows = (mode: string, attacker: Side, players: Record<string, Bot | null>) => [
  ...(Object.keys(C.diff) as Diff[]).flatMap((diff): Row[] =>
    Object.entries(players).map(([who, player]) => ({
      name: `${mode}: ${who} vs ${diff}`,
      diff,
      player,
      timesMatches: MATCHES_FOR_A_TARGET,
      attacker,
    })),
  ),
  {
    name: `${mode}: same bot and income`,
    diff: 'normal',
    player: average,
    timesMatches: MATCHES_FOR_A_TARGET,
    isEven: true,
    attacker,
  } satisfies Row,
];
const ROWS: Row[] = [
  { name: 'idle vs easy', diff: 'easy', player: null },
  { name: 'novice (4s) vs easy', diff: 'easy', player: novice },
  {
    name: 'novice (4s) vs normal',
    diff: 'normal',
    player: novice,
    timesMatches: MATCHES_FOR_A_TARGET,
  },
  { name: 'novice (4s) vs hard', diff: 'hard', player: novice },
  { name: 'average (2s) vs normal', diff: 'normal', player: average },
  { name: 'average (2s) vs hard', diff: 'hard', player: average },
  { name: 'expert (1s) vs normal', diff: 'normal', player: expert },
  { name: 'expert (1s) vs hard', diff: 'hard', player: expert },
  {
    name: 'same bot, same income',
    diff: 'normal',
    player: average,
    timesMatches: MATCHES_FOR_A_TARGET,
    isEven: true,
  },
  {
    name: 'same bot, only I supply',
    diff: 'normal',
    player: average,
    timesMatches: MATCHES_FOR_A_TARGET,
    isEven: true,
    withoutTruck: [1],
    withoutDrops: [1],
  },
  {
    name: 'same bot, only it supplies',
    diff: 'normal',
    player: average,
    timesMatches: MATCHES_FOR_A_TARGET,
    isEven: true,
    withoutTruck: [0],
    withoutDrops: [0],
  },
  {
    name: 'same bot, no supply',
    diff: 'normal',
    player: average,
    timesMatches: MATCHES_FOR_A_TARGET,
    isEven: true,
    withoutTruck: [0, 1],
    withoutDrops: [0, 1],
  },
  {
    name: 'same bot, only I drop',
    diff: 'normal',
    player: average,
    timesMatches: MATCHES_FOR_A_TARGET,
    isEven: true,
    withoutDrops: [1],
  },
  {
    name: 'same bot, my drops, its truck',
    diff: 'normal',
    player: average,
    timesMatches: MATCHES_FOR_A_TARGET,
    isEven: true,
    withoutTruck: [0],
    withoutDrops: [1],
  },
  ...breakthroughRows('offensive', PLAYER, PLAYERS),
  ...breakthroughRows('defence', ENEMY, { idle: null, ...PLAYERS }),
];
function takeTruckAway(G: Match, side: Side) {
  Object.assign(G.trucks[side], { st: 'lost', hp: 0, replacedIn: Infinity });
}
function takeDropsAway(G: Match, side: Side) {
  G.sd[side].dropReadyAt = Infinity;
}

function play(seed: number, { diff, player, withoutTruck = [], withoutDrops = [], attacker }: Row) {
  const G = Sim.newGame(seed, diff, 0, FIRST_MAP, attacker);
  for (const side of withoutTruck) takeTruckAway(G, side);
  for (const side of withoutDrops) takeDropsAway(G, side);
  const { halfWidth, halfDepth } = Sim.field(G.map);
  let prone = 0;
  let broken = 0;
  let frontMoves = 0;
  let retaken = 0;
  let steps = 0;
  const cratesByTruck = [0, 0];
  const drops = [0, 0];
  const trucksLost = [0, 0];
  const looted = [0, 0];
  const garrisonsBuilt = [0, 0];
  const garrisonsLost = [0, 0];
  const arrivedAtGarrison = [0, 0];
  const lostBy = G.sectors.map(() => new Set<number>());
  while (!G.over) {
    const ownersBefore = G.sectors.map(({ own }) => own);
    if (player) Sim.ai(G, 0, player);
    Sim.step(G);
    for (const event of G.ev) {
      if (event.k === 'crate') (event.isByAir ? drops : cratesByTruck)[event.s]++;
      if (event.k === 'truckLost') trucksLost[event.s]++;
      if (event.k === 'looted') looted[event.s]++;
      if (event.k === 'built') garrisonsBuilt[event.s]++;
      if (event.k === 'garrisonLost') garrisonsLost[event.s]++;
      if (event.k === 'spawn' && event.i !== undefined) arrivedAtGarrison[event.s]++;
      if (event.k === 'sector') {
        frontMoves++;
        if (lostBy[event.i].has(event.s)) retaken++;
        lostBy[event.i].add(ownersBefore[event.i]);
      }
    }
    G.ev.length = 0;
    if (++steps % SAMPLE_EVERY_STEPS === 0)
      for (const u of G.units) {
        if (u.sup > C.prone) prone++;
        if (!Number.isFinite(u.x + u.z + u.hp + u.a)) broken++;
        if (Math.abs(u.x) > halfWidth || Math.abs(u.z) > halfDepth) broken++;
      }
  }
  return {
    winner: G.over.win,
    minutes: G.t / 60,
    ranOut: !G.left,
    kill: G.sd[0].kill,
    lost: G.sd[0].lost,
    prone,
    broken,
    frontMoves,
    retaken,
    sectorsHeld: [0, 1].map((side) => Sim.held(G, side)),
    cratesByTruck,
    drops,
    trucksLost,
    looted,
    garrisonsBuilt,
    garrisonsLost,
    arrivedAtGarrison,
  };
}
type Result = ReturnType<typeof play>;
interface Job {
  row: number;
  seed: number;
}

function playJobs(jobs: Job[]) {
  const normal = { ...C.diff.normal };
  return jobs.map(({ row, seed }) => {
    const { player, isEven } = ROWS[row];
    Object.assign(C.diff.normal, normal, isEven && { ...player, inc: 1 });
    return { row, result: play(seed, ROWS[row]) };
  });
}

function report(name: string, matches: Result[]) {
  const count = matches.length;
  const share = (counts: (match: Result) => boolean) =>
    `${((100 * matches.filter(counts).length) / count).toFixed(0)}%`;
  const mean = (value: (match: Result) => number) =>
    matches.reduce((sum, match) => sum + value(match), 0) / count;
  const ofBothSides = (value: (match: Result) => number[]) =>
    [0, 1].map((side) => mean((match) => value(match)[side]).toFixed(1)).join('/');
  const minutes = matches.map((match) => match.minutes).sort((a, b) => a - b);
  console.log(
    name.padEnd(NAME_WIDTH),
    'matches',
    String(count).padStart(3),
    'wins',
    share(({ winner }) => winner === 0),
    'draws',
    share(({ winner }) => winner === null),
    'to the clock',
    share(({ ranOut }) => ranOut),
    'minutes p10/50/90',
    [0.1, 0.5, 0.9].map((q) => minutes[(count * q) | 0].toFixed(1)).join('/'),
    'front moves',
    mean(({ frontMoves }) => frontMoves).toFixed(1),
    'retaken',
    mean(({ retaken }) => retaken).toFixed(1),
    'sectors held',
    ofBothSides(({ sectorsHeld }) => sectorsHeld),
    'kill/lost',
    mean(({ kill }) => kill).toFixed(1),
    mean(({ lost }) => lost).toFixed(1),
    'prone',
    mean(({ prone }) => prone).toFixed(0),
    'crates by truck',
    ofBothSides(({ cratesByTruck }) => cratesByTruck),
    'by air',
    ofBothSides(({ drops }) => drops),
    'trucks lost',
    ofBothSides(({ trucksLost }) => trucksLost),
    'looted',
    ofBothSides(({ looted }) => looted),
    'garrisons built',
    ofBothSides(({ garrisonsBuilt }) => garrisonsBuilt),
    'lost',
    ofBothSides(({ garrisonsLost }) => garrisonsLost),
    'arrived at garrisons',
    ofBothSides(({ arrivedAtGarrison }) => arrivedAtGarrison),
    'broken',
    matches.reduce((sum, { broken }) => sum + broken, 0),
  );
}

async function main() {
  const matchesPerRow = Number(process.argv[2]) || 24;
  const firstSeed = Number(process.argv[3]) || 0;
  const wanted = process.argv[4] ?? '';
  const jobs = ROWS.flatMap(({ name, timesMatches = 1 }, row) =>
    Array.from({ length: name.includes(wanted) ? matchesPerRow * timesMatches : 0 }, (_, i) => ({
      row,
      seed: firstSeed + (i + 1) * SEED_STEP,
    })),
  );
  const shares = await Promise.all(
    Array.from(
      { length: CORES },
      (_, core) =>
        new Promise<ReturnType<typeof playJobs>>((resolve, reject) => {
          const share = jobs.filter((_job, i) => i % CORES === core);
          const worker = new Worker(new URL(import.meta.url), { workerData: share });
          worker.once('message', resolve);
          worker.once('error', reject);
        }),
    ),
  );
  const played = shares.flat();
  ROWS.forEach(({ name }, row) => {
    const results = played.filter((match) => match.row === row).map(({ result }) => result);
    if (results.length) report(name, results);
  });
}

if (isMainThread) await main();
else parentPort!.postMessage(playJobs(workerData));
