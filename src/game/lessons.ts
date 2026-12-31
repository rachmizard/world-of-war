import { CFG, Sim } from '../sim.ts';
import type { Crate, Garrison, Match, Pos, Unit } from '../sim.ts';

const MINE = 0;
const LESSONS = ['select', 'capture', 'truck', 'garrison', 'rally'] as const;
type Lesson = (typeof LESSONS)[number];
type Words = string | [mouse: string, touch: string];
interface Situation {
  G: Match;
  selected: Set<number>;
  supplySector: number;
  isShopOpen: boolean;
  isCommandMapOpen: boolean;
  isTappable: (place: Pos) => boolean;
}
type FieldTarget = Pos & {
  on: 'field';
  kind: 'squad' | 'strongpoint' | 'crate' | 'drop' | 'garrison' | 'truck' | 'headquarters';
  id: number;
};
type HudTarget =
  | { on: 'hud'; kind: 'squadCard'; id: number }
  | { on: 'hud'; kind: 'sector'; id: number }
  | {
      on: 'hud';
      kind:
        | 'sendTruck'
        | 'build'
        | 'rally'
        | 'openShop'
        | 'buyInfantry'
        | 'supplies'
        | 'queue'
        | 'closeMap';
    };
type GuideTarget = FieldTarget | HudTarget;
interface Instruction {
  t: Words;
  target: GuideTarget;
  isWait?: boolean;
}

const isOnFoot = ({ k }: Pick<Unit, 'k'>) => k !== 'tank';
const isInfantry = ({ k }: Pick<Unit, 'k'>) => k === 'inf';
const isReady = ({ st }: Unit) => st !== 'retreat';
const mySquads = (G: Match) => G.units.filter(({ s }) => s === MINE);
const myCrates = (G: Match) => G.crates.filter(({ sector }) => G.sectors[sector].own === MINE);
const dropsForMe = (G: Match) => G.drops.filter(({ sector }) => G.sectors[sector].own === MINE);
const myGarrisons = (G: Match) => G.garrisons.filter(({ s }) => s === MINE);
const destinationOf = ({ am, path, x, z }: Unit): Pos => {
  const [endX, endZ] = am ?? path.at(-1) ?? [x, z];
  return { x: endX, z: endZ };
};
const isBoundFor = (u: Unit, place: Pos, metres: number) =>
  isReady(u) && Sim.D(destinationOf(u), place) < metres;

const field = (kind: FieldTarget['kind'], id: number, { x, z }: Pos): FieldTarget => ({
  on: 'field',
  kind,
  id,
  x,
  z,
});
const at = (kind: Exclude<HudTarget['kind'], 'squadCard' | 'sector'>): HudTarget => ({
  on: 'hud',
  kind,
});
const press = (what: string): Words => `Tekan ${what}.`;
const wait = (t: Words, target: GuideTarget): Instruction => ({ t, target, isWait: true });

function selectSquad({ isTappable }: Situation, squads: Unit[]): Instruction {
  const squad = squads.find(isTappable) ?? squads[0];
  const target: GuideTarget = isTappable(squad)
    ? field('squad', squad.id, squad)
    : { on: 'hud', kind: 'squadCard', id: squad.id };
  const name = isInfantry(squad) ? 'infanterimu' : 'senapan mesinmu';
  return { t: [`Klik regu ${name}.`, `Ketuk regu ${name}.`], target };
}
const isOutOfInfantryForGood = (G: Match) =>
  Sim.can(G, MINE, 'inf') === 'full' && !G.sd[MINE].q.length && !mySquads(G).some(isInfantry);
function buyInfantry({ G, isShopOpen }: Situation): Instruction {
  const block = Sim.can(G, MINE, 'inf');
  if (isOutOfInfantryForGood(G)) {
    const { place, i } = strongpointsToTake(G)[0];
    return wait(
      'Lanjutkan serangan, karena regumu penuh tanpa infanteri.',
      field('strongpoint', i, place),
    );
  }
  if (block === 'full')
    return {
      t: 'Tekan regu yang belum tiba ini untuk membatalkannya.',
      target: at('queue'),
    };
  if (block) return wait('Tunggu sampai pasokanmu cukup untuk Infanteri.', at('supplies'));
  return isShopOpen
    ? { t: press('Infanteri untuk membelinya'), target: at('buyInfantry') }
    : { t: press('Beli untuk menambah infanteri'), target: at('openShop') };
}
function findSquad(situation: Situation, isSuitable: (u: Pick<Unit, 'k'>) => boolean) {
  const { G } = situation;
  const suitable = mySquads(G).filter(isSuitable);
  if (suitable.some(isReady)) return null;
  if (suitable.length)
    return wait('Tunggu regumu pulih.', field('squad', suitable[0].id, suitable[0]));
  if (G.sd[MINE].q.some(isSuitable)) return wait('Tunggu infanterimu tiba.', at('queue'));
  return buyInfantry(situation);
}
const strongpointsToTake = (G: Match) =>
  Sim.field(G.map)
    .strongpoints.map((place, i) => ({ place, i }))
    .filter(({ i }) => G.pt[i].own !== MINE);
function sendSquad({ isTappable }: Situation, target: FieldTarget): Instruction {
  if (!isTappable(target))
    return {
      t: [
        'Geser kamera ke arah panah dengan tombol W, A, S, D.',
        'Seret layar sampai titik yang ditunjuk panah terlihat.',
      ],
      target,
    };
  return {
    t: [
      'Klik kanan titik yang ditunjuk panah untuk merebutnya.',
      'Ketuk titik yang ditunjuk panah untuk merebutnya.',
    ],
    target,
  };
}
const isEnemySeenNear = (G: Match, place: Pos) =>
  G.units.some((u) => u.s !== MINE && u.vis && Sim.D(u, place) < CFG.garrison.lockMetres);
function takeStrongpoint(situation: Situation): Instruction {
  const { G, selected } = situation;
  const candidates = strongpointsToTake(G);
  const open = candidates
    .filter(({ i }) => !Sim.captureBlock(G, MINE, i))
    .sort(
      ({ place: a }, { place: b }) =>
        +isEnemySeenNear(G, a) - +isEnemySeenNear(G, b) || Math.abs(a.x) - Math.abs(b.x),
    );
  const squads = mySquads(G).filter(isOnFoot);
  const underWay = open.find(({ place }) => squads.some((u) => isBoundFor(u, place, CFG.capR)));
  if (underWay) {
    const { place, i } = underWay;
    const words = G.pt[i].con
      ? 'Usir musuh di dekat titik ini.'
      : 'Tunggu regumu merebut titik ini.';
    return wait(words, field('strongpoint', i, place));
  }
  const closed = candidates.find(({ i }) => Sim.captureBlock(G, MINE, i)?.why === 'notYetOpen');
  const chosen =
    open.find(({ place }) => situation.isTappable(place)) ?? open[0] ?? closed ?? candidates[0];
  const target = field('strongpoint', chosen.i, chosen.place);
  if (!open.length) return wait('Tunggu sampai sektor ini terbuka.', target);
  const missing = findSquad(situation, isOnFoot);
  if (missing) return missing;
  const ready = squads.filter(isReady).sort((a, b) => +isInfantry(b) - +isInfantry(a));
  if (!ready.some(({ id }) => selected.has(id))) return selectSquad(situation, ready);
  return sendSquad(situation, target);
}

function sectorToSupply({ G, supplySector }: Situation) {
  const { sectors } = Sim.field(G.map);
  const candidates = G.sectors
    .flatMap(({ own }, i) => (own === MINE && !Sim.isSupplied(G, i) ? [i] : []))
    .reverse();
  if (candidates.includes(supplySector)) return supplySector;
  const safe = candidates.find((i) => !isEnemySeenNear(G, sectors[i].depots[MINE]));
  return safe ?? candidates[0];
}
const KINDS_ON_COMMAND_MAP: GuideTarget['kind'][] = ['sector', 'sendTruck', 'rally'];
function pressInSector(
  { supplySector, isCommandMapOpen }: Situation,
  sector: number,
  purpose: string,
  key: Instruction,
): Instruction {
  const isKeyOutOfReach = isCommandMapOpen && !KINDS_ON_COMMAND_MAP.includes(key.target.kind);
  if (supplySector === sector || isKeyOutOfReach) return key;
  const where = `sektor ${sector + 1} di peta untuk ${purpose}`;
  return {
    t: [`Klik ${where}.`, `Ketuk ${where}.`],
    target: { on: 'hud', kind: 'sector', id: sector },
  };
}
function sendTruck(situation: Situation): Instruction {
  const sector = sectorToSupply(situation);
  return pressInSector(situation, sector, 'mengirim truk ke sana', {
    t: press('Truk untuk mengirim peti ke sini'),
    target: at('sendTruck'),
  });
}
function waitForCrate({ G }: Situation): Instruction {
  const [truck] = G.trucks;
  const headquarters = field('headquarters', 0, Sim.field(G.map).headquarters[MINE]);
  if (truck.st === 'lost')
    return wait('Tunggu truk pengganti, karena trukmu hancur.', headquarters);
  const onItsWay = field('truck', truck.id, truck);
  return truck.st === 'out'
    ? wait(`Tunggu truk menurunkan peti di sektor ${truck.sector + 1}.`, onItsWay)
    : wait('Tunggu truk mengambil peti baru di markas.', onItsWay);
}
const isWorkingOn = (G: Match, crate: Crate) =>
  mySquads(G).some((u) => isInfantry(u) && isBoundFor(u, crate, CFG.crate.reach));
function buildGarrison(situation: Situation): Instruction {
  const { G, supplySector } = situation;
  const crates = myCrates(G);
  const [truck] = G.trucks;
  const isTruckServing =
    truck.sector >= 0 && G.sectors[truck.sector].own === MINE && !Sim.isSupplied(G, truck.sector);
  const [drop] = dropsForMe(G);
  if (!crates.length && drop)
    return wait(`Tunggu peti mendarat di sektor ${drop.sector + 1}.`, field('drop', drop.id, drop));
  if (!crates.length) return isTruckServing ? waitForCrate(situation) : sendTruck(situation);
  const byUse = (crate: Crate) =>
    +isWorkingOn(G, crate) * 4 + +(crate.sector === supplySector) * 2 + +!crate.con;
  const [crate] = crates.sort((a, b) => byUse(b) - byUse(a) || b.sector - a.sector);
  const target = field('crate', crate.id, crate);
  if (crate.con) return wait('Usir musuh di dekat peti ini.', target);
  if (isWorkingOn(G, crate)) return wait('Tunggu infanterimu membangun garnisun di sini.', target);
  const missing = findSquad(situation, isInfantry);
  if (missing) return missing;
  return pressInSector(situation, crate.sector, 'membangun garnisun dari petinya', {
    t: press('Bangun supaya infanterimu mulai bekerja'),
    target: at('build'),
  });
}
function setRally(situation: Situation): Instruction {
  const { G, supplySector } = situation;
  const byUse = ({ isLocked, sector }: Garrison) => +!isLocked * 2 + +(sector === supplySector);
  const [garrison] = myGarrisons(G).sort((a, b) => byUse(b) - byUse(a));
  if (!garrison) return buildGarrison(situation);
  if (garrison.isLocked)
    return wait(
      'Usir musuh di dekat garnisunmu supaya terbuka lagi.',
      field('garrison', garrison.id, garrison),
    );
  return pressInSector(situation, garrison.sector, 'memasang titik kumpul', {
    t: press('Titik kumpul supaya regu baru tiba di sini'),
    target: at('rally'),
  });
}

const IS_DONE: Record<Lesson, (situation: Situation) => boolean> = {
  select: ({ G, selected }) =>
    G.sd[MINE].cap > 0 || mySquads(G).some((u) => isOnFoot(u) && selected.has(u.id)),
  capture: ({ G }) => G.sd[MINE].cap > 0,
  truck: ({ G }) =>
    G.trucks[MINE].sector >= 0 ||
    dropsForMe(G).some(({ s }) => s === MINE) ||
    myCrates(G).length > 0 ||
    myGarrisons(G).length > 0,
  garrison: ({ G }) => myGarrisons(G).length > 0,
  rally: ({ G }) => !!Sim.rallyPoint(G, MINE),
};
const TEACH: Record<Lesson, (situation: Situation) => Instruction> = {
  select: (situation) => {
    const { G } = situation;
    const missing = findSquad(situation, isOnFoot);
    const squads = mySquads(G).filter((u) => isOnFoot(u) && isReady(u));
    return missing ?? selectSquad(situation, squads);
  },
  capture: takeStrongpoint,
  truck: sendTruck,
  garrison: buildGarrison,
  rally: setRally,
};
const lessonsDone = (situation: Situation) =>
  LESSONS.filter((lesson) => IS_DONE[lesson](situation));
const nextLesson = (learned: Set<Lesson>) => LESSONS.findIndex((lesson) => !learned.has(lesson));

function instructionFor(lesson: Lesson, situation: Situation): Instruction {
  const instruction = TEACH[lesson](situation);
  const { isCommandMapOpen } = situation;
  if (!isCommandMapOpen || KINDS_ON_COMMAND_MAP.includes(instruction.target.kind))
    return instruction;
  return { t: 'Tutup peta ini untuk lanjut.', target: at('closeMap') };
}
const hasTakenFromEnemy = (G: Match) =>
  Sim.field(G.map).strongpoints.some(
    ({ sector }, i) => G.sectors[sector].own === 1 && G.pt[i].own === MINE,
  );
const isEnemyWaitOver = (G: Match, learned: Set<Lesson>) =>
  (learned.has('garrison') && learned.has('capture')) ||
  hasTakenFromEnemy(G) ||
  isOutOfInfantryForGood(G);

export { LESSONS, instructionFor, isEnemyWaitOver, lessonsDone, nextLesson };
export type { FieldTarget, GuideTarget, HudTarget, Instruction, Lesson, Situation };
