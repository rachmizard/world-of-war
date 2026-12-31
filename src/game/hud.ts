import { Sim } from '../sim.ts';
import type {
  BuildBlock,
  CaptureBlock,
  Crate,
  DropBlock,
  Kind,
  Mover,
  Pos,
  RallyBlock,
  Target,
  TruckBlock,
  Unit,
} from '../sim.ts';
import {
  C,
  DROP_SHAPE,
  GARRISON_SHAPE,
  KS,
  LOCKED_GARRISON_SHAPE,
  MARK,
  MINUTES_PER_SECTOR,
  SD,
  TAU,
  TRUCK_SHAPE,
  U,
  cam,
  cam3,
  clamp,
  field,
  frontLines,
  hyp,
  mark,
  sectorName,
} from './core.ts';
import { app, ui } from './state.ts';
import { isDamaged } from './garrison.ts';
import type {
  Danger,
  DropView,
  GarrisonView,
  MessageIcon,
  Queued,
  SectorView,
  TruckView,
} from './state.ts';
import { UU } from './materials.ts';
import { tone } from './audio.ts';
import { riseAt } from './world.ts';
import { centreOf, float, nameOfRefuge, say, vis } from './fx.ts';
import { atHeight, covered, scr, vh, vw } from './camera.ts';
import { commandMapView } from './commandMap.ts';
import { STEP, mine } from './steps.ts';
import { distanceFromCamera, isBehindPanels, isFighting, status, wayOut } from './overlay.ts';
import { ENDING_SECONDS, income, nextGoal, secondsToAfford } from './goal.ts';

// --- HUD: data for the components in src/ui, and the orders behind their buttons ---
const picked = () => mine().filter((u) => app.sel.has(u.id));
const throws = (u: Unit) => u.k === 'inf' && u.st !== 'retreat'; // can be told to throw a grenade
const able = () => picked().filter((u) => u.st !== 'retreat');
const KEYS = Array.from({ length: C.popMax }, (_, i) => i + 1);
const group = (n: number) => (app.groups[n] ?? []).filter((id) => Sim.get(app.G, id)); // an empty group counts as not saved
// A squad keeps its card, and so its number key, until it is lost
function seat(a: Unit[]) {
  const s = app.slots.map((id) => (a.some((u) => u.id === id) ? id : 0));
  app.slots = s;
  for (const { id } of a)
    if (!s.includes(id)) {
      const i = s.indexOf(0);
      if (i < 0) s.push(id);
      else s[i] = id;
    }
}
const SECONDS_UNDER_FIRE = 3;
const SECONDS_BETWEEN_ALARMS = 6;
let taggedId = 0;
let taggedAt = 0;
const isTruckInDanger = () => {
  const [truck] = app.G.trucks;
  return Sim.isOnTheRoad(truck) && app.G.t - truck.hit < SECONDS_UNDER_FIRE;
};
function danger(a: Unit[]): Danger | null {
  const { t } = app.G;
  const isNewMatch = t < taggedAt;
  if (isNewMatch) {
    taggedId = 0;
    taggedAt = 0;
  }
  const away = (u: Mover) => {
    const [x, y] = scr(u.x, 0, u.z);
    return x < 0 || x > vw || y < 0 || y > vh || u.z > cam3.position.z - 2 || isBehindPanels(x, y);
  };
  const underFire: Mover[] = a.filter((o) => o.st !== 'retreat' && t - o.hit < SECONDS_UNDER_FIRE);
  if (isTruckInDanger()) underFire.push(app.G.trucks[0]);
  const [u] = underFire
    .filter((hurt) => app.isCommandMapOpen || away(hurt))
    .sort((i, j) => +(j.id === taggedId) - +(i.id === taggedId) || j.hit - i.hit);
  if (!u) return null;
  if (u.id !== taggedId || t - taggedAt > SECONDS_BETWEEN_ALARMS) tone([330, 330], 0.05);
  taggedId = u.id;
  taggedAt = t;
  app.alert = { x: u.x, z: u.z };
  const dx = u.x - cam.x;
  const dz = u.z - cam.z;
  const w = (vw - covered.right) / 2;
  const h = (vh - covered.bottom) / 2;
  const n = app.slots.indexOf(u.id) + 1;
  return Math.abs(dx) * h >= Math.abs(dz) * w
    ? { k: u.k, n, edge: dx < 0 ? 'l' : 'r', at: h + (dz / Math.abs(dx)) * w }
    : { k: u.k, n, edge: dz < 0 ? 't' : 'b', at: w + (dx / Math.abs(dz)) * h };
}
const SECONDS_BETWEEN_WARNINGS = 20;
let warnedAt: number[] = [];
function warnOfCaptures() {
  const { t, pt } = app.G;
  if (warnedAt.some((earlier) => earlier > t)) warnedAt = [];
  pt.forEach((p, i) => {
    const isBeingLost = p.own === 0 && p.by === 1 && p.p > 0;
    if (!isBeingLost || t - (warnedAt[i] ?? -Infinity) < SECONDS_BETWEEN_WARNINGS) return;
    warnedAt[i] = t;
    const place = field.strongpoints[i];
    say(`Musuh mulai merebut titik di ${sectorName(place.sector)}`, place);
    tone([330, 294], 0.04);
  });
}
function warningPerSector(symbol: MessageIcon) {
  let warnedOfSectorAt: number[] = [];
  return (place: Pos & { sector: number }, words: string) => {
    const { t } = app.G;
    if (warnedOfSectorAt.some((earlier) => earlier > t)) warnedOfSectorAt = [];
    if (t - (warnedOfSectorAt[place.sector] ?? -Infinity) < SECONDS_BETWEEN_WARNINGS) return;
    warnedOfSectorAt[place.sector] = t;
    say(`${words} di ${sectorName(place.sector)}`, place, false, symbol);
    tone([330, 294], 0.04);
  };
}
const isInMySector = ({ sector }: { sector: number }) => app.G.sectors[sector].own === 0;
const warnOfLoot = warningPerSector('crate');
function warnOfLooting() {
  for (const crate of app.G.crates.filter(isInMySector))
    if (crate.looted > 0 && !crate.con) warnOfLoot(crate, 'Musuh mulai menjarah petimu');
}
const warnOfRaid = warningPerSector('garrison');
function warnOfRaids() {
  for (const garrison of app.G.garrisons)
    if (!garrison.s && isDamaged(garrison) && !garrison.isDefended)
      warnOfRaid(garrison, 'Musuh mulai menghancurkan garnisunmu');
}
const warnOfContest = warningPerSector('garrison');
function warnOfContestedCrates() {
  for (const crate of app.G.crates.filter(isInMySector))
    if (crate.con && crate.built > 0) warnOfContest(crate, 'Musuh menghentikan pembangunan');
}
const SECONDS_BETWEEN_SIGHTINGS = 60;
let sightedTruckAt = -Infinity;
function reportEnemyTruck() {
  const { t, trucks } = app.G;
  const [, truck] = trucks;
  if (sightedTruckAt > t) sightedTruckAt = -Infinity;
  const isSeenWithCrate = truck.st === 'out' && truck.vis;
  if (!isSeenWithCrate || t - sightedTruckAt < SECONDS_BETWEEN_SIGHTINGS) return;
  sightedTruckAt = t;
  say('Truk musuh terlihat. Hancurkan sebelum garnisunnya berdiri', truck, false, 'truck');
  tone([523, 392], 0.04);
}
let warnedOfNestsAt = -Infinity;
function warnOfAttackOnHeadquarters() {
  const { t } = app.G;
  if (warnedOfNestsAt > t) warnedOfNestsAt = -Infinity;
  const attacked = Sim.nestsOf(app.G, 0).find(({ hit }) => t - hit < 1);
  if (!attacked || t - warnedOfNestsAt < SECONDS_BETWEEN_WARNINGS) return;
  warnedOfNestsAt = t;
  say('Musuh menyerang senapan mesin markasmu', attacked, false, 'nest');
  tone([330, 294], 0.04);
}
function warnOfEndingOffensive() {
  const sector = firstToTake();
  const isLast = sector === app.G.sectors.length - 1;
  const gain = isLast ? 'untuk menang' : `untuk menambah ${MINUTES_PER_SECTOR} menit`;
  say(`Sisa 2 menit. Rebut ${sectorName(sector)} ${gain}.`, undefined, true);
  tone([523, 392], 0.05);
}
function warnOfEndingDefence() {
  const sector = Sim.nextToTake(app.G, 1);
  say(`Sisa 2 menit. Tahan ${sectorName(sector)}, lalu kamu menang.`);
  tone([523, 392], 0.05);
}
function warnOfEnding() {
  if (app.tips.has('ending')) return;
  app.tips.add('ending');
  if (app.G.attacker === 0) {
    warnOfEndingOffensive();
    return;
  }
  if (app.G.attacker === 1) {
    warnOfEndingDefence();
    return;
  }
  const lead = Sim.held(app.G, 0) - Sim.held(app.G, 1);
  if (lead > 0) say('Sisa 2 menit. Kamu unggul, tahan garis depan.');
  else if (lead < 0) say('Sisa 2 menit. Kamu kalah sektor, rebut lagi.', undefined, true);
  else say('Sisa 2 menit. Sektor masih seri, rebut satu lagi.');
  tone([523, 392], 0.05);
}
const fromLeftToRight = (sector: number) =>
  field.strongpoints
    .flatMap((place, i) => (place.sector === sector ? [i] : []))
    .sort((i, j) => field.strongpoints[i].x - field.strongpoints[j].x);
function garrisonView(sector: number): GarrisonView | null {
  const garrison = Sim.garrisonIn(app.G, sector);
  if (!garrison) return null;
  const { isLocked, razed, isDefended } = garrison;
  const isRally = Sim.rallyPoint(app.G, 0) === garrison;
  return { isLocked, isRaided: razed > 0 && !isDefended, isRally };
}
function dropView(sector: number): DropView | null {
  const drop = Sim.dropInto(app.G, sector);
  return drop ? { side: drop.s, secondsLeft: Math.ceil(drop.landsIn) } : null;
}
const sectorViews = (): SectorView[] =>
  app.G.sectors.map(({ own, opensAt }, i) => ({
    own,
    hasCrate: !!Sim.crateIn(app.G, i),
    built: Sim.crateIn(app.G, i)?.built ?? 0,
    hasBuilder:
      !!Sim.crateIn(app.G, i) && !!Sim.workersAt(app.G, own, Sim.crateIn(app.G, i)!).length,
    garrison: garrisonView(i),
    buildBlock: Sim.buildBlock(app.G, 0, i)?.why ?? null,
    isCrateForMe: Sim.crateIn(app.G, i)?.waitsFor === 0,
    drop: dropView(i),
    dropBlock: Sim.dropBlock(app.G, 0, i),
    isCrateContested: !!Sim.crateIn(app.G, i)?.con,
    touchesFront: Sim.touchesFront(app.G, i),
    isFrontLineNorth: i + 1 < app.G.sectors.length && app.G.sectors[i + 1].own !== own,
    opensIn: Math.max(0, Math.ceil(opensAt - app.G.t)),
    strongpoints: fromLeftToRight(i).map((j) => {
      const { own: holder, by, p } = app.G.pt[j];
      return { own: holder, by, p };
    }),
  }));
const truckView = (): TruckView => {
  const [{ st, sector, replacedIn }] = app.G.trucks;
  return {
    st,
    sector,
    isWaiting: st === 'home' && sector >= 0,
    replacedIn: Math.ceil(replacedIn),
  };
};
let chosenBefore = '';
let wasGuideBuying = false;
function followShop(isArmyFull: boolean, isGuideBuying: boolean) {
  const chosen = [...app.sel].join();
  if (isGuideBuying && !wasGuideBuying) app.isShopOpen = true;
  else if (isArmyFull || chosen !== chosenBefore) app.isShopOpen = false;
  if (chosen !== chosenBefore && !app.isCommandMapOpen) app.supplySector = -1;
  chosenBefore = chosen;
  wasGuideBuying = isGuideBuying;
}
function hud() {
  if (!app.G || app.mode === 'menu') return;
  const { G } = app;
  if (G.over) app.isCommandMapOpen = false;
  const sd = G.sd[0];
  const a = mine();
  const s = picked();
  const inf = s.filter(throws);
  const g = KEYS.map(group);
  seat(a);
  if (app.aim && !(app.aim === 'gren' ? inf : able()).length) app.aim = '';
  const isEnding = G.left <= ENDING_SECONDS;
  if (app.mode === 'play') {
    warnOfCaptures();
    warnOfLooting();
    warnOfAttackOnHeadquarters();
    warnOfRaids();
    warnOfContestedCrates();
    reportEnemyTruck();
    if (isEnding) warnOfEnding();
    else if (G.attacker !== null) app.tips.delete('ending');
  }
  const buyable = KS.map((k) => {
    const why = Sim.can(G, 0, k);
    return { k, why, pulse: STEP[app.step]?.el === k && !why };
  });
  const isArmyFull = Sim.count(G, 0) >= C.popMax;
  followShop(
    isArmyFull,
    buyable.some(({ pulse }) => pulse),
  );
  let n = 0;
  let left = 0;
  const wait = (): Queued | null => {
    const o = sd.q[n];
    if (!o) return null;
    left += Math.max(0, o.t);
    return { q: n++, k: o.k, left: Math.ceil(left), prog: 1 - Math.max(0, o.t) / U[o.k].build };
  };
  ui.setState({
    hud: {
      commandMap: app.isCommandMapOpen ? commandMapView() : null,
      secondsLeft: Math.ceil(G.left),
      secondsToPrepare: Math.ceil(Sim.preparationLeft(G)),
      isEnding,
      goal: app.step < 0 ? nextGoal(G, sectorName) : null,
      sectors: sectorViews(),
      sup: Math.floor(sd.sup),
      inc: income(G),
      cards: Array.from({ length: C.popMax }, (_, i) => {
        const u = a.find((o) => o.id === app.slots[i]);
        return u
          ? {
              id: u.id,
              k: u.k,
              hp: u.hp / U[u.k].hp,
              on: app.sel.has(u.id),
              st: status(u),
              keys: KEYS.filter((_key, j) => (g[j].length ? g[j].includes(u.id) : j === i)).join(
                ' ',
              ),
            }
          : wait();
      }),
      buy: buyable,
      isShopOpen: app.isShopOpen,
      isArmyFull,
      units: a.length,
      sel: s.length,
      able: able().length,
      aim: app.aim,
      gren: inf.length ? Math.max(0, Math.min(...inf.map((u) => u.gcd))) : null,
      danger: app.mode === 'play' ? danger(a) : null,
      truck: truckView(),
      supplySector: app.supplySector,
      arrivesAtHeadquarters: !Sim.arrivalPoint(G, 0),
    },
  });
}
const MINI = MARK.map((d) => new Path2D(d));
const TERRAIN_FROM_THE_SEA = ['#cdb77f', '#9b9366', '#5f7040', '#6d7050', '#4c5c33'];
const ROOMY_MAP_PIXELS = 150;
const BESIDE_THE_NAMES = { from: 0.5, to: 0.97 };
const WHOLE_WIDTH = { from: 0, to: 1 };
const detailOn = (width: number) => (width > ROOMY_MAP_PIXELS ? BESIDE_THE_NAMES : WHOLE_WIDTH);
const TRUCK_PICTURE = new Path2D(TRUCK_SHAPE);
const DROP_PICTURE = new Path2D(DROP_SHAPE);
const GARRISON_PICTURE = new Path2D(GARRISON_SHAPE);
const LOCKED_GARRISON_PICTURE = new Path2D(LOCKED_GARRISON_SHAPE);
const ROADS = field.roads.map(({ from, bends }) => {
  const path = new Path2D();
  path.moveTo(...from);
  bends.forEach((bend) => path.quadraticCurveTo(...bend));
  return path;
});
const ROAD_METRES = 3.6;
const FRAME_INSET = 1.5;
const PICTURE_PIXELS = 13;
const TOOTH_PIXELS = 8;
const TOOTH_HEIGHT = 5;
function drawTeeth(m: CanvasRenderingContext2D, width: number, y: number) {
  const teeth = Math.round(width / TOOTH_PIXELS);
  const tooth = width / teeth;
  m.beginPath();
  m.moveTo(0, y + TOOTH_HEIGHT / 2);
  for (let i = 0; i < teeth; i++) {
    m.lineTo((i + 0.5) * tooth, y - TOOTH_HEIGHT / 2);
    m.lineTo((i + 1) * tooth, y + TOOTH_HEIGHT / 2);
  }
  m.lineWidth = 4.5;
  m.strokeStyle = '#141a0e';
  m.stroke();
  m.lineWidth = 2;
  m.strokeStyle = '#fff';
  m.stroke();
}
function drawPicture(
  m: CanvasRenderingContext2D,
  picture: Path2D,
  x: number,
  y: number,
  colour: string,
) {
  m.save();
  m.translate(x - PICTURE_PIXELS / 2, y - PICTURE_PIXELS / 2);
  m.scale(PICTURE_PIXELS / 24, PICTURE_PIXELS / 24);
  m.lineWidth = 6;
  m.strokeStyle = '#141a0e';
  m.stroke(picture);
  m.fillStyle = colour;
  m.fill(picture, 'evenodd');
  m.restore();
}
function drawMini(cv: HTMLCanvasElement) {
  const m = cv.getContext('2d')!;
  const { clientWidth: width, clientHeight: height } = cv;
  const density = devicePixelRatio || 1;
  cv.width = width * density;
  cv.height = height * density;
  m.scale(density, density);
  const { from, to } = detailOn(width);
  const across = ((to - from) * width) / field.width;
  const down = height / field.depth;
  const X = (x: number) => from * width + (x + field.halfWidth) * across;
  const Z = (z: number) => (z + field.halfDepth) * down;
  const isTurned = UU.uTurn.value < 0;
  const terrain = isTurned ? TERRAIN_FROM_THE_SEA.toReversed() : TERRAIN_FROM_THE_SEA;
  const fillSectors = (paint: (sector: number) => void) =>
    field.sectors.forEach(({ south, north }, i) => {
      paint(i);
      m.fillRect(0, Z(north), width, Z(south) - Z(north));
    });
  fillSectors((i) => {
    m.fillStyle = terrain[i % terrain.length];
  });
  m.save();
  m.translate(X(0), Z(0));
  m.scale(isTurned ? -across : across, isTurned ? -down : down);
  m.strokeStyle = '#a08a5c';
  m.globalAlpha = 0.6;
  field.roads.forEach(({ relativeWidth }, i) => {
    m.lineWidth = ROAD_METRES * relativeWidth;
    m.stroke(ROADS[i]);
  });
  m.restore();
  m.globalAlpha = 0.32;
  fillSectors((i) => {
    const { own } = app.G.sectors[i];
    m.fillStyle = own < 0 ? '#0000' : SD[own];
  });
  m.globalAlpha = 1;
  const fronts = frontLines();
  field.sectors.slice(0, -1).forEach(({ north }) => {
    if (fronts.includes(north)) return;
    m.setLineDash([3, 3]);
    m.lineWidth = 1;
    m.strokeStyle = '#ffffff73';
    m.beginPath();
    m.moveTo(0, Z(north));
    m.lineTo(width, Z(north));
    m.stroke();
    m.setLineDash([]);
  });
  fronts.forEach((z) => drawTeeth(m, width, Z(z)));
  const shape = (own: number, x: number, z: number, r: number) => {
    m.save();
    m.translate(X(x) - r, Z(z) - r);
    m.scale(r / 16, r / 16);
    m.fill(MINI[mark(own)]);
    m.restore();
  };
  for (const u of app.G.units)
    if (vis(u)) {
      const r = (u.k === 'tank' ? 4 : 3) * (u.s ? 1.25 : 1);
      m.fillStyle = '#141a0e';
      shape(u.s, u.x, u.z, r + 1.2);
      const sideColour = u.s ? '#ff7a5c' : '#8fcaff';
      m.fillStyle = app.sel.has(u.id) ? '#ffcf3a' : sideColour;
      shape(u.s, u.x, u.z, r);
    }
  const drawCrate = (x: number, z: number) => {
    m.fillStyle = '#141a0e';
    m.fillRect(X(x) - 4, Z(z) - 4, 8, 8);
    m.fillStyle = '#e8c98c';
    m.fillRect(X(x) - 2.5, Z(z) - 2.5, 5, 5);
  };
  if (width > ROOMY_MAP_PIXELS) {
    for (const { x, z } of app.G.crates) drawCrate(x, z);
    for (const { x, z, s } of app.G.drops)
      drawPicture(m, DROP_PICTURE, X(x), Z(z), s ? '#ffb9a6' : '#fff');
    for (const { x, z, s, isLocked } of app.G.garrisons) {
      const picture = isLocked ? LOCKED_GARRISON_PICTURE : GARRISON_PICTURE;
      drawPicture(m, picture, X(x), Z(z), s ? '#ffb9a6' : '#fff');
    }
  }
  for (const truck of app.G.trucks)
    if (Sim.isOnTheRoad(truck) && (!truck.s || truck.vis)) {
      const { s, x, z } = truck;
      drawPicture(m, TRUCK_PICTURE, X(x), Z(z), s ? '#ffb9a6' : '#fff');
    }
  m.strokeStyle = '#fff';
  m.lineWidth = 1.5;
  if (ui.getState().hud?.danger && app.alert) {
    m.beginPath();
    m.arc(X(app.alert.x), Z(app.alert.z), 7, 0, TAU);
    m.stroke();
  }
  const corners = [
    [0, 0],
    [vw - covered.right, 0],
    [vw - covered.right, vh - covered.bottom],
    [0, vh - covered.bottom],
  ].map(([x, y]) => atHeight(x, y, riseAt(cam.z)));
  if (corners.every((corner) => corner !== null)) {
    m.beginPath();
    corners.forEach(({ x, z }) =>
      m.lineTo(
        clamp(X(x), from * width + FRAME_INSET, to * width - FRAME_INSET),
        clamp(Z(z), FRAME_INSET, height - FRAME_INSET),
      ),
    );
    m.closePath();
    m.stroke();
  }
}
function lookAtSector(sector: number) {
  const { x, z } = centreOf(sector);
  cam.x = x;
  cam.z = z;
  openSupply(sector);
}
const hasNoSector = () => !Sim.held(app.G, 0);
const firstToTake = () => Sim.nextToTake(app.G, 0);
const refuseUntilFirstSector = () => sendTruck(firstToTake());
function openSupply(sector: number) {
  app.supplySector = sector;
  app.aim = '';
  tone([880], 0.03);
  hud();
}
function closeSupply() {
  app.supplySector = -1;
  hud();
}
const finishSupplyOrder = () => (app.isCommandMapOpen ? hud() : closeSupply());
function openCommandMap() {
  app.isCommandMapOpen = true;
  app.box = null;
  tone([392, 523], 0.03);
  hud();
}
function closeCommandMap() {
  app.isCommandMapOpen = false;
  tone([523, 392], 0.03);
  closeSupply();
}
function chooseSector(sector: number) {
  app.supplySector = sector;
  tone([880], 0.03);
  hud();
}
function stepSector(northward: number) {
  if (app.supplySector < 0) openNearestSupply();
  else chooseSector(clamp(app.supplySector + northward, 0, field.sectors.length - 1));
}
const nearestSector = (isSuitable: (sector: number) => boolean): number | undefined =>
  app.G.sectors
    .flatMap((_, i) => (isSuitable(i) ? [i] : []))
    .sort((i, j) => distanceFromCamera(i) - distanceFromCamera(j))[0];
function openNearestSupply() {
  const nearest = nearestSector((sector) => app.G.sectors[sector].own === 0);
  if (app.isCommandMapOpen) chooseSector(nearest ?? firstToTake());
  else if (nearest !== undefined) openSupply(nearest);
  else refuseUntilFirstSector();
}
function reportTruck() {
  const [{ st, sector, replacedIn }] = app.G.trucks;
  const name = sectorName(sector);
  const drop = Sim.dropInto(app.G, sector);
  if (drop)
    return `${drop.s ? 'Peti musuh' : 'Peti Droping'} sedang jatuh di ${name}. Truk menunggu di markas.`;
  if (st === 'lost') return `Truk baru siap ${Math.ceil(replacedIn)} detik lagi, lalu ke ${name}.`;
  if (Sim.isSupplied(app.G, sector)) {
    const supply = Sim.garrisonIn(app.G, sector) ? 'garnisun' : 'peti';
    return `${name} sudah punya ${supply}. Truk menunggu di markas.`;
  }
  if (st === 'back') return `Truk pulang dulu untuk memuat peti, lalu ke ${name}.`;
  return `Truk menuju ${name}.`;
}
const isSectorBlock = (block: BuildBlock | RallyBlock | DropBlock): block is TruckBlock =>
  block.why === 'notOurs' || block.why === 'fallen';
function onlyInMySector(rule: string, block: TruckBlock) {
  const wayToOne =
    block.why === 'fallen'
      ? 'Sektor ini sudah jatuh. Pilih sektor lain.'
      : `Rebut dulu ${sectorName(block.takeFirst)}.`;
  return `${rule} ${wayToOne}`;
}
function sendTruck(sector: number) {
  const block = Sim.truckBlock(app.G, 0, sector);
  if (block) {
    say(onlyInMySector('Truk hanya melayani sektormu.', block));
    tone([262], 0.04);
    return;
  }
  Sim.sendTruck(app.G, 0, sector);
  say(reportTruck(), undefined, false, 'truck');
  tone([440, 554], 0.05);
  finishSupplyOrder();
}
function toggleTruck(sector: number) {
  if (app.G.trucks[0].sector === sector) recallTruck();
  else sendTruck(sector);
}
const minutesAndSeconds = (seconds: number) => {
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};
function whyNotSupplied(sector: number) {
  const name = sectorName(sector);
  const { own } = app.G.sectors[sector];
  const drop = Sim.dropInto(app.G, sector);
  if (drop)
    return drop.s
      ? `Peti musuh sedang jatuh di ${name}. Tunggu mendarat.`
      : `Droping sudah menuju ${name}. Tunggu mendarat.`;
  if (own === 0)
    return Sim.garrisonIn(app.G, sector)
      ? `${name} sudah punya garnisun, jadi tidak butuh peti.`
      : `${name} sudah punya peti. Bangun garnisun dengan infanteri.`;
  const supply = Sim.garrisonIn(app.G, sector) ? 'garnisun musuh' : 'peti';
  return `Sudah ada ${supply} di ${name}. Rebut sektornya dulu.`;
}
function whyNotDrop(block: DropBlock, sector: number) {
  if (isSectorBlock(block))
    return onlyInMySector(
      `Droping hanya ke sektormu${block.why === 'fallen' ? '' : ' atau garis depan'}.`,
      block,
    );
  if (block.why === 'alreadySupplied') return whyNotSupplied(sector);
  const canSendTruck = app.G.sectors[sector].own === 0 && app.G.trucks[0].st !== 'lost';
  const instead = canSendTruck ? ' Pakai truk dulu.' : '';
  if (block.why === 'coolingDown')
    return `Droping siap ${minutesAndSeconds(block.secondsLeft)} lagi.${instead}`;
  const seconds = secondsToAfford(app.G, C.drop.cost);
  return `Kurang ${Math.ceil(block.missing)} pasokan untuk Droping. Tunggu ${seconds} detik.${instead}`;
}
function callDrop(sector: number) {
  const block = Sim.dropBlock(app.G, 0, sector);
  if (block) {
    say(whyNotDrop(block, sector), undefined, false, 'drop');
    tone([262], 0.04);
    return;
  }
  Sim.callDrop(app.G, 0, sector);
  finishSupplyOrder();
}
const isInDropRange = (sector: number) => {
  const block = Sim.dropBlock(app.G, 0, sector);
  return !block || !isSectorBlock(block);
};
function openNearestDrop() {
  const nearest = nearestSector(isInDropRange);
  if (nearest === undefined) return;
  if (app.isCommandMapOpen) chooseSector(nearest);
  else openSupply(nearest);
}
function whyNotBuild(block: BuildBlock, sector: number) {
  const name = sectorName(sector);
  if (isSectorBlock(block))
    return onlyInMySector('Garnisun hanya bisa dibangun di sektormu.', block);
  if (block.why === 'alreadyBuilt')
    return `${name} sudah punya garnisun. Satu sektor hanya bisa punya satu.`;
  const drop = Sim.dropInto(app.G, sector);
  if (drop) return `Peti untuk ${name} mendarat ${Math.ceil(drop.landsIn)} detik lagi.`;
  const [truck] = app.G.trucks;
  return truck.sector === sector && truck.st === 'out'
    ? `Peti untuk ${name} masih di jalan. Tunggu truk tiba.`
    : `Belum ada peti di ${name}. Kirim truk ke sana dulu.`;
}
const refuseToBuild = (reason: string) => {
  say(reason, undefined, false, 'garrison');
  tone([262], 0.04);
};
function nearestBuilder(at: Pos) {
  const [builder] = mine('inf')
    .filter((u) => u.st !== 'retreat')
    .sort((a, b) => +isFighting(a) - +isFighting(b) || Sim.D(a, at) - Sim.D(b, at));
  return builder;
}
function buildGarrison(sector: number) {
  const block = Sim.buildBlock(app.G, 0, sector);
  if (block) {
    refuseToBuild(whyNotBuild(block, sector));
    return;
  }
  const crate = Sim.crateIn(app.G, sector)!;
  const name = sectorName(sector);
  const chosen = able().filter((u) => u.k === 'inf');
  if (!chosen.length && crate.con) {
    refuseToBuild(`Peti di ${name} diperebutkan. Usir musuh dulu.`);
    return;
  }
  if (!chosen.length && Sim.workersAt(app.G, 0, crate).length) {
    say(`Infanterimu sedang membangun di ${name}`, crate, false, 'garrison');
    closeSupply();
    return;
  }
  const nearest = nearestBuilder(crate);
  const builders = chosen.length || !nearest ? chosen : [nearest];
  if (!builders.length) {
    refuseToBuild('Hanya infanteri yang bisa membangun. Beli Infanteri atau tunggu regumu pulih.');
    return;
  }
  builders.forEach((u) => Sim.workOn(app.G, u, crate));
  app.sel = new Set(builders.map(({ id }) => id));
  const numbers = builders.map(({ id }) => app.slots.indexOf(id) + 1).join(', ');
  say(`Regu ${numbers} membangun garnisun di ${name}`, undefined, false, 'garrison');
  tone([440, 554], 0.05);
  closeSupply();
}
function buildNearestGarrison() {
  const byDistance = app.G.sectors
    .flatMap(({ own }, i) => (own === 0 ? [i] : []))
    .sort((i, j) => distanceFromCamera(i) - distanceFromCamera(j));
  const buildable = byDistance.find((i) => !Sim.buildBlock(app.G, 0, i));
  const nearest = buildable ?? byDistance[0];
  buildGarrison(nearest ?? firstToTake());
}
function recallTruck() {
  if (hasNoSector()) {
    refuseUntilFirstSector();
    return;
  }
  if (!Sim.recallTruck(app.G, 0)) {
    say('Truk tidak sedang melayani sektor. Pilih sektormu di peta untuk mengirimnya.');
    tone([262], 0.04);
    return;
  }
  const [{ st }] = app.G.trucks;
  say(
    st === 'back' ? 'Truk kembali ke markas.' : 'Tujuan truk dihapus. Truk menunggu perintah.',
    undefined,
    false,
    'truck',
  );
  tone([392, 330], 0.05);
  finishSupplyOrder();
}
const refuseRally = (reason: string) => {
  say(reason, undefined, false, 'i-flag');
  tone([262], 0.04);
};
function whyNotRally(block: RallyBlock, sector: number) {
  const name = sectorName(sector);
  if (isSectorBlock(block)) return onlyInMySector('Titik kumpul hanya bisa di sektormu.', block);
  if (block.why === 'noGarrison')
    return `Belum ada garnisun di ${name}. Kirim truk, lalu bangun dari petinya.`;
  const isChosen = Sim.rallyPoint(app.G, 0)?.sector === sector;
  const meanwhile = isChosen ? ' Sementara ini regu baru tiba di markas.' : '';
  return `Garnisun di ${name} terkunci. Usir musuh di dekatnya.${meanwhile}`;
}
function confirmRally() {
  say(
    `Regu baru tiba di ${nameOfRefuge(Sim.rallyPoint(app.G, 0)?.sector)}.`,
    undefined,
    false,
    'i-flag',
  );
  tone([440, 554], 0.05);
  finishSupplyOrder();
}
function rallyAtGarrison(sector: number) {
  const block = Sim.rallyBlock(app.G, 0, sector);
  if (block) {
    refuseRally(whyNotRally(block, sector));
    return;
  }
  Sim.setRally(app.G, 0, sector);
  confirmRally();
}
function rallyAtHeadquarters() {
  Sim.clearRally(app.G, 0);
  confirmRally();
}
const HOME_SECTOR = 0;
function toggleRally(sector: number) {
  const isInUse = Sim.arrivalPoint(app.G, 0)?.sector === sector;
  const hasOnlyHeadquarters = sector === HOME_SECTOR && Sim.garrisonIn(app.G, sector)?.s !== 0;
  if (isInUse || hasOnlyHeadquarters) rallyAtHeadquarters();
  else rallyAtGarrison(sector);
}
function toggleNearestRally() {
  if (hasNoSector()) {
    rallyAtGarrison(firstToTake());
    return;
  }
  const garrisons = app.G.garrisons.filter(({ s }) => !s);
  if (!garrisons.length) {
    refuseRally('Belum ada garnisun. Kirim truk ke sektormu, lalu bangun dari petinya.');
    return;
  }
  const [nearest] = garrisons.sort((a, b) => Sim.D(a, cam) - Sim.D(b, cam));
  if (Sim.D(nearest, cam) < Sim.D(field.headquarters[0], cam)) toggleRally(nearest.sector);
  else rallyAtHeadquarters();
}
const hasSelection = () => picked().length > 0;
function lookAtMap(cv: HTMLCanvasElement, clientX: number, clientY: number) {
  const { left, top, width, height } = cv.getBoundingClientRect();
  const { from, to } = detailOn(width);
  const across = clamp(((clientX - left) / width - from) / (to - from), 0, 1);
  cam.x = across * field.width - field.halfWidth;
  cam.z = clamp((clientY - top) / height, 0, 1) * field.depth - field.halfDepth;
}
// Tapping a card that is already selected moves the camera to its squad. more: add the squad to the selection, or take it out
function pick(id: number, more = false) {
  const u = Sim.get(app.G, id);
  if (!u) return;
  if (more) {
    const s = new Set(app.sel);
    if (!s.delete(id)) s.add(id);
    app.sel = s;
    app.aim = '';
    tone([880], 0.03);
    hud();
    return;
  }
  if (app.sel.size === 1 && app.sel.has(id)) {
    cam.x = u.x;
    cam.z = u.z;
  }
  app.sel = new Set([id]);
  app.aim = '';
  tone([880], 0.03);
  hud();
}
const ARMY_FULL = `Regumu sudah ${C.popMax}. Kamu bisa membeli lagi kalau ada regu yang hilang.`;
function refuseToBuy(k: Kind) {
  const { cost } = U[k];
  const missing = Math.ceil(cost - app.G.sd[0].sup);
  say(
    Sim.can(app.G, 0, k) === 'full'
      ? ARMY_FULL
      : `Kurang ${missing} pasokan untuk ${U[k].n}. Tunggu ${secondsToAfford(app.G, cost)} detik, atau rebut sektor.`,
  );
  tone([262], 0.04);
}
function buy(k: Kind) {
  if (Sim.buy(app.G, 0, k)) {
    tone([440, 554], 0.05);
    hud();
  } else refuseToBuy(k);
}
function toggleShop() {
  if (Sim.count(app.G, 0) >= C.popMax) {
    say(ARMY_FULL);
    tone([262], 0.04);
    return;
  }
  app.isShopOpen = !app.isShopOpen;
  app.aim = '';
  hud();
}
// The queue may have moved since the card was drawn, so check that it is still the same kind
function cancel(i: number, k: Kind) {
  if (app.G.sd[0].q[i]?.k === k && Sim.cancel(app.G, 0, i)) {
    tone([440, 330], 0.05);
    hud();
  }
}
const ORDER_MARGIN = 3;
function refuse(p?: Pos) {
  const u = picked()[0];
  if (u) {
    float('Sedang mundur', u.x, u.z);
    say('Regu ini sedang mundur. Tunggu sampai pulih.');
  } else if (p) float('Pilih regu dulu', p.x, p.z);
  else say('Pilih regu dulu');
  tone([262], 0.04);
}
function refuseCapture(strongpoint: number, block: CaptureBlock) {
  const place = field.strongpoints[strongpoint];
  float('Terkunci', place.x, place.z);
  say(`${sectorName(place.sector)} belum bisa direbut. ${wayOut(block)}.`);
}
const breaksNests = (u: Unit) => u.k === 'inf' || u.k === 'tank';
function refuseNest(nest: Pos) {
  float('Butuh tank atau granat', nest.x, nest.z);
  say('Senapan mesin markas tahan peluru. Kirim tank atau infanteri dengan granat.');
  tone([262], 0.04);
}
const crateAt = (p: Pos) => app.G.crates.find((crate) => hyp(crate.x - p.x, crate.z - p.z) < 3);
function sayWorkOn({ sector }: Crate, hasInfantry: boolean, p: Pos) {
  const isOurs = app.G.sectors[sector].own === 0;
  const block = Sim.buildBlock(app.G, 0, sector);
  if (!hasInfantry) {
    const work = isOurs ? 'membangun' : 'menjarah';
    float(`Hanya infanteri yang bisa ${work}`, p.x, p.z);
    say(`Hanya infanteri yang bisa ${work}${isOurs ? '' : ' peti'}. Kirim infanteri.`);
  } else if (!isOurs) float('Jarah peti', p.x, p.z);
  else if (block) refuseToBuild(whyNotBuild(block, sector));
  else float('Bangun garnisun', p.x, p.z);
}
function attackTarget(a: Unit[], foe: Target) {
  const attackers = a.filter((u) => Sim.attack(app.G, u, foe.id));
  if (!attackers.length) {
    float('Butuh infanteri atau tank', foe.x, foe.z);
    say('Senapan mesin tidak bisa menghancurkan garnisun. Kirim infanteri atau tank.');
    tone([262], 0.04);
    return;
  }
  a.filter((u) => !attackers.includes(u)).forEach((u) => Sim.move(app.G, u, foe.x, foe.z));
  float(foe.k === 'garrison' ? 'Hancurkan' : 'Serang', foe.x, foe.z);
  tone([600, 600], 0.04);
}
function order(p: Pos, foe?: Target | null, go = false) {
  const a = able();
  app.aim = '';
  app.supplySector = -1;
  if (!a.length) refuse(p);
  else if (foe?.k === 'nest' && !a.some(breaksNests)) refuseNest(foe);
  else if (foe) attackTarget(a, foe);
  else {
    const crate = crateAt(p);
    a.sort((i, j) => i.x - j.x).forEach((u, i) => {
      if (crate && !go && Sim.workOn(app.G, u, crate)) return;
      (go ? Sim.attackMove : Sim.move)(
        app.G,
        u,
        clamp(
          p.x + (i - (a.length - 1) / 2) * 4.5,
          -field.halfWidth + ORDER_MARGIN,
          field.halfWidth - ORDER_MARGIN,
        ),
        clamp(p.z, -field.halfDepth + ORDER_MARGIN, field.halfDepth - ORDER_MARGIN),
      );
    });
    const target = field.strongpoints.findIndex((o) => hyp(o.x - p.x, o.z - p.z) < C.capR);
    const block = target < 0 ? null : Sim.captureBlock(app.G, 0, target);
    const onlyTanks = a.every((u) => u.k === 'tank');
    const stuck = a.every((u) => u.sup >= C.pin);
    if (stuck) float('Tertahan. Tekan Mundur', a[0].x, a[0].z);
    else if (block) refuseCapture(target, block);
    else if (target >= 0 && onlyTanks) {
      float('Tank tidak bisa merebut titik', p.x, p.z);
      say('Tank tidak bisa merebut titik. Kirim infanteri atau senapan mesin.');
    } else if (crate)
      sayWorkOn(
        crate,
        a.some((u) => u.k === 'inf'),
        p,
      );
    else if (go) float('Serbu', p.x, p.z);
    tone(go ? [520, 600] : [520], 0.03);
  }
  hud();
}
function toss(p: Pos) {
  const u = picked()
    .filter((o) => throws(o) && o.gcd <= 0)
    .sort((i, j) => Sim.D(i, p) - Sim.D(j, p))[0];
  if (u) {
    Sim.grenade(app.G, u, p.x, p.z);
    tone([700], 0.04);
  }
  app.aim = '';
  hud();
}
function aimGren() {
  if (!able().length) {
    refuse();
    return;
  }
  const a = picked().filter(throws);
  const u = able()[0];
  const left = Math.min(...a.map((o) => o.gcd));
  if (left > 0) {
    const reason = a.length
      ? `Granat siap ${Math.ceil(left)} detik lagi`
      : 'Hanya infanteri yang membawa granat';
    float(reason, u.x, u.z);
    say(a.length ? `${reason}.` : `${reason}. Pilih infanteri dulu.`);
    tone([262], 0.04);
    return;
  }
  app.aim = app.aim === 'gren' ? '' : 'gren';
  hud();
}
function aimGo() {
  if (!able().length) {
    refuse();
    return;
  }
  app.aim = app.aim === 'go' ? '' : 'go';
  hud();
}
function stop() {
  const a = able();
  if (!a.length) {
    refuse();
    return;
  }
  a.forEach((u) => Sim.stop(u));
  app.aim = '';
  tone([392], 0.04);
  hud();
}
function retreat() {
  const a = picked();
  if (!a.length) {
    refuse();
    return;
  }
  a.forEach((u) => Sim.retreat(app.G, u));
  const refuges = a.map(({ refuge }) => app.G.garrisons.find(({ id }) => id === refuge)?.sector);
  say(`Mundur ke ${[...new Set(refuges)].map(nameOfRefuge).join(' dan ')}.`);
  app.aim = '';
  tone([330, 262], 0.05);
  hud();
}
function pickAll() {
  app.sel = new Set(mine().map((u) => u.id));
  hud();
}
function unpick() {
  app.sel.clear();
  app.aim = '';
  hud();
}
function back() {
  if (app.aim) {
    app.aim = '';
    hud();
  } else if (app.isShopOpen) toggleShop();
  else if (app.supplySector >= 0) closeSupply();
  else unpick();
}
function save(n: number) {
  if (!app.sel.size) {
    refuse();
    return;
  }
  app.groups[n] = [...app.sel];
  say(`Grup ${n} disimpan`);
  tone([880], 0.03);
  hud();
}
// The group under a number key, or the card with that number. A second press moves the camera there
function recall(n: number) {
  const g = group(n);
  const a = g.length ? g : [app.slots[n - 1]].filter(Boolean);
  if (!a.length) return;
  if (a.length === app.sel.size && a.every((id) => app.sel.has(id))) {
    const m = picked();
    cam.x = m.reduce((s, u) => s + u.x, 0) / m.length;
    cam.z = m.reduce((s, u) => s + u.z, 0) / m.length;
  }
  app.sel = new Set(a);
  app.aim = '';
  tone([880], 0.03);
  hud();
}
function lastAlert() {
  if (app.alert) {
    cam.x = app.alert.x;
    cam.z = app.alert.z;
    if (app.isCommandMapOpen) closeCommandMap();
  } else say('Belum ada kabar');
}

export {
  HOME_SECTOR,
  aimGo,
  aimGren,
  back,
  buildGarrison,
  buildNearestGarrison,
  buy,
  callDrop,
  cancel,
  chooseSector,
  closeCommandMap,
  closeSupply,
  drawMini,
  hasSelection,
  hud,
  lastAlert,
  lookAtMap,
  lookAtSector,
  minutesAndSeconds,
  openCommandMap,
  openNearestDrop,
  openNearestSupply,
  order,
  pick,
  pickAll,
  rallyAtGarrison,
  rallyAtHeadquarters,
  recall,
  recallTruck,
  retreat,
  save,
  sendTruck,
  stepSector,
  stop,
  toggleNearestRally,
  toggleRally,
  toggleShop,
  toggleTruck,
  toss,
  unpick,
};
