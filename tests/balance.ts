import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { CFG as C, Sim, type Bot, type Diff, type Match, type Side } from '../src/sim.ts';

const SAMPLE_EVERY_STEPS = 20;
const SEED_STEP = 7919;
const CORES = 2;
const MATCHES_FOR_A_TARGET = 8;

interface Row {
  name: string;
  diff: Diff;
  player: Bot | null;
  timesMatches?: number;
  isEven?: boolean;
  trucksOf?: Side[];
  buildersOf?: Side[];
  ralliesOf?: Side[];
}
const novice = { think: 4, skill: 0.2 };
const average = { think: 2, skill: 0.6 };
const expert = { think: 1.1, skill: 1 };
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
    name: 'same bot, my truck',
    diff: 'normal',
    player: average,
    timesMatches: MATCHES_FOR_A_TARGET,
    isEven: true,
    trucksOf: [0],
  },
  {
    name: 'same bot, both trucks',
    diff: 'normal',
    player: average,
    timesMatches: MATCHES_FOR_A_TARGET,
    isEven: true,
    trucksOf: [0, 1],
  },
  {
    name: 'same bot, both build',
    diff: 'normal',
    player: average,
    timesMatches: MATCHES_FOR_A_TARGET,
    isEven: true,
    trucksOf: [0, 1],
    buildersOf: [0, 1],
  },
  {
    name: 'same bot, both rally',
    diff: 'normal',
    player: average,
    timesMatches: MATCHES_FOR_A_TARGET,
    isEven: true,
    trucksOf: [0, 1],
    buildersOf: [0, 1],
    ralliesOf: [0, 1],
  },
  {
    name: 'same bot, only I rally',
    diff: 'normal',
    player: average,
    timesMatches: MATCHES_FOR_A_TARGET,
    isEven: true,
    trucksOf: [0],
    buildersOf: [0],
    ralliesOf: [0],
  },
];
function sendTruckToTheFront(G: Match, side: Side) {
  const owners = G.sectors.map(({ own }) => own);
  const front = side ? owners.indexOf(side) : owners.lastIndexOf(side);
  if (front >= 0) Sim.sendTruck(G, side, front);
}

const STEPS_BETWEEN_BUILD_ORDERS = 20;
const SECONDS_LEFT_TO_BUILD = 14;
function sendBuilder(G: Match, side: Side) {
  const crate = G.crates.find(({ sector }) => !Sim.buildBlock(G, side, sector));
  if (!crate) return;
  const [builder] = G.units
    .filter((u) => u.s === side && u.k === 'inf' && u.st !== 'retreat')
    .sort((a, b) => Sim.D(a, crate) - Sim.D(b, crate));
  if (!builder || Sim.D(builder, crate) < C.crate.reach) return;
  if (Sim.workOn(G, builder, crate)) builder.think = G.t + SECONDS_LEFT_TO_BUILD;
}

function rallyAtTheFront(G: Match, side: Side) {
  const sectors = G.sectors.map((_, i) => i);
  const fromTheFront = side ? sectors : sectors.toReversed();
  const nearest = fromTheFront.find((sector) => !Sim.rallyBlock(G, side, sector));
  if (nearest !== undefined) Sim.setRally(G, side, nearest);
}

function play(seed: number, { diff, player, trucksOf = [], buildersOf = [], ralliesOf = [] }: Row) {
  const G = Sim.newGame(seed, diff, 0);
  const { halfWidth, halfDepth } = Sim.field(G.map);
  let prone = 0;
  let broken = 0;
  let frontMoves = 0;
  let retaken = 0;
  let steps = 0;
  const crates = [0, 0];
  const trucksLost = [0, 0];
  const looted = [0, 0];
  const garrisonsBuilt = [0, 0];
  const garrisonsLost = [0, 0];
  const arrivedAtGarrison = [0, 0];
  const lostBy = G.sectors.map(() => new Set<number>());
  while (!G.over) {
    const ownersBefore = G.sectors.map(({ own }) => own);
    if (player) Sim.ai(G, 0, player);
    for (const side of trucksOf) sendTruckToTheFront(G, side);
    if (steps % STEPS_BETWEEN_BUILD_ORDERS === 0)
      for (const side of buildersOf) sendBuilder(G, side);
    for (const side of ralliesOf) rallyAtTheFront(G, side);
    Sim.step(G);
    for (const event of G.ev) {
      if (event.k === 'crate') crates[event.s]++;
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
    crates,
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
    name.padEnd(23),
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
    'kill/lost',
    mean(({ kill }) => kill).toFixed(1),
    mean(({ lost }) => lost).toFixed(1),
    'prone',
    mean(({ prone }) => prone).toFixed(0),
    'crates',
    ofBothSides(({ crates }) => crates),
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
  const jobs = ROWS.flatMap(({ timesMatches = 1 }, row) =>
    Array.from({ length: matchesPerRow * timesMatches }, (_, i) => ({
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
  ROWS.forEach(({ name }, row) =>
    report(
      name,
      played.filter((match) => match.row === row).map(({ result }) => result),
    ),
  );
}

if (isMainThread) await main();
else parentPort!.postMessage(playJobs(workerData));
