import { CFG, Sim } from '../sim.ts';
import type { Match, Unit } from '../sim.ts';

const MINE = 0;
const ENEMY = 1;
const ENDING_SECONDS = 120;
const MINUTES_PER_SECTOR = CFG.assault.secondsPerSector / 60;
const UNTIL_THE_END = 'Tahan garis depan sampai waktu habis.';

type NameOf = (sector: number) => string;
const isOnFoot = ({ k }: { k: Unit['k'] }) => k !== 'tank';
const pointsIn = (G: Match, sector: number) =>
  G.pt.filter((_, i) => Sim.field(G.map).strongpoints[i].sector === sector);
const income = (G: Match) => CFG.income + Sim.held(G, MINE) * CFG.perSector;
const secondsToAfford = (G: Match, cost: number) =>
  Math.ceil(Math.max(0, cost - G.sd[MINE].sup) / income(G));

function findSquads(G: Match) {
  const onFoot = G.units.filter((u) => u.s === MINE && isOnFoot(u));
  if (onFoot.some((u) => u.st !== 'retreat')) return null;
  if (onFoot.length) return 'Tunggu regumu pulih.';
  const { q } = G.sd[MINE];
  const next = q.findIndex(isOnFoot);
  if (next >= 0) {
    const seconds = q.slice(0, next + 1).reduce((sum, { t }) => sum + Math.max(0, t), 0);
    return `${CFG.U[q[next].k].n} tiba ${Math.ceil(seconds)} detik lagi.`;
  }
  const block = Sim.can(G, MINE, 'inf');
  if (block === 'full') return 'Jaga garis depan dengan tankmu.';
  if (!block) return 'Beli Infanteri untuk merebut titik.';
  return `Infanteri bisa dibeli ${secondsToAfford(G, CFG.U.inf.cost)} detik lagi.`;
}

function defend(G: Match, nameOf: NameOf) {
  const open = G.sectors.flatMap((_, i) => (Sim.isOpen(G, i) ? [i] : []));
  for (const sector of open) {
    const threatened = pointsIn(G, sector).filter(
      ({ own, by, p }) => own === MINE && by === ENEMY && p > 0,
    ).length;
    if (threatened)
      return `Pertahankan ${threatened > 1 ? `${threatened} ` : ''}titik di ${nameOf(sector)}.`;
  }
  const breached = open.find(
    (sector) =>
      G.sectors[sector].own === MINE && pointsIn(G, sector).some(({ own }) => own !== MINE),
  );
  if (breached === undefined || !hasTimeToCapture(G, breached)) return null;
  const lost = pointsIn(G, breached).filter(({ own }) => own !== MINE).length;
  return `Rebut kembali ${lost} titik di ${nameOf(breached)}.`;
}

function hasTimeToCapture(G: Match, sector: number) {
  const pause = Math.max(0, G.sectors[sector].opensAt - G.t);
  const capture = pointsIn(G, sector)
    .filter(({ own }) => own !== MINE)
    .map(({ by, p }) => CFG.capTime * (by === MINE ? 1 - p : 1));
  return pause + Math.max(0, ...capture) < G.left;
}

function keepLead(G: Match) {
  const lead = Sim.held(G, MINE) - Sim.held(G, ENEMY);
  return G.attacker === null && G.left <= ENDING_SECONDS && lead > 0
    ? `Tahan garis depan. Kamu unggul ${lead} sektor.`
    : null;
}

const SECONDS_UNTIL_STALLED = 30;
const SECONDS_NEST_FIRE_COUNTS = 10;
const breaksNests = ({ k }: { k: Unit['k'] }) => k === 'inf' || k === 'tank';
function breakNests(G: Match, sector: number) {
  const nests = Sim.nestsOf(G, ENEMY);
  const isHeadquarters = sector === G.sectors.length - 1;
  if (!isHeadquarters || !nests.length) return null;
  const isCapturing = pointsIn(G, sector).some(({ by, p }) => by === MINE && p > 0);
  const isHeldUp =
    G.t - G.sectors[sector].opensAt > SECONDS_UNTIL_STALLED ||
    nests.some(({ fire }) => G.t - fire < SECONDS_NEST_FIRE_COUNTS);
  if (isCapturing || !isHeldUp) return null;
  const guard = `Markas dijaga ${nests.length} senapan mesin.`;
  if (G.units.some((u) => u.s === MINE && breaksNests(u) && u.st !== 'retreat'))
    return `${guard} Hancurkan dengan tank atau granat.`;
  return Sim.can(G, MINE, 'inf') ? null : `${guard} Beli Infanteri untuk melempar granat.`;
}

function attack(G: Match, nameOf: NameOf) {
  const target = G.sectors.findIndex(({ own }) => own !== MINE);
  const isAssault = G.attacker === MINE;
  if (target < 0) return UNTIL_THE_END;
  const name = nameOf(target);
  if (!hasTimeToCapture(G, target))
    return isAssault ? `Waktu tidak cukup lagi untuk merebut ${name}.` : UNTIL_THE_END;
  if (!Sim.isOpen(G, target)) {
    const seconds = Math.ceil(G.sectors[target].opensAt - G.t);
    return `Siapkan regumu. ${name} terbuka ${seconds} detik lagi.`;
  }
  const siege = breakNests(G, target);
  if (siege) return siege;
  const points = pointsIn(G, target);
  const left = points.filter(({ own }) => own !== MINE).length;
  const deadline = isAssault && G.left <= ENDING_SECONDS ? ' sebelum waktu habis' : '';
  return `Rebut ${left} titik ${left < points.length ? 'lagi ' : ''}di ${name}${deadline}.`;
}

const nextGoal = (G: Match, nameOf: NameOf) =>
  G.over ? null : (findSquads(G) ?? defend(G, nameOf) ?? keepLead(G) ?? attack(G, nameOf));

export { ENDING_SECONDS, MINUTES_PER_SECTOR, income, nextGoal, secondsToAfford };
