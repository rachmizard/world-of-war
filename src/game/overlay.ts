import { Sim } from '../sim.ts';
import type {
  CaptureBlock,
  Crate,
  Drop,
  Garrison,
  Nest,
  Pos,
  Strongpoint,
  Target,
  Truck,
  Unit,
} from '../sim.ts';
import {
  C,
  DROP_SHAPE,
  FREE,
  GARRISON_SHAPE,
  LOCKED_GARRISON_SHAPE,
  MARK,
  SC,
  SD,
  TAU,
  TRUCK_SHAPE,
  U,
  calm,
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
import type { Stat } from './state.ts';
import { truckViews } from './truck.ts';
import { isDamaged } from './garrison.ts';
import { floats, view, vis } from './fx.ts';
import { covered, dpr, g2, ov, scr, vh, vw } from './camera.ts';
import type { FieldTarget } from './lessons.ts';
import { isTappable } from './steps.ts';

// --- helpers drawn over the 3D view ---
const IC = {
  inf: new Path2D('M5 11a7 7 0 0 1 14 0h2v2H3v-2zM8 14h8v2l4 2v4H4v-4l4-2z'),
  mg: new Path2D('M1 8h4l2 2h8V8h8v2h-5v3h-5l4 8h-2.5l-4-7-3 7H5l3-8H5l-2 2H1z'),
  truck: new Path2D(TRUCK_SHAPE),
  crate: new Path2D(
    'M2 4h20v16H2zM4.5 6.5v2.2h15V6.5zM4.5 10.8v2.4h15v-2.4zM4.5 15.3v2.2h15v-2.2z',
  ),
  nest: new Path2D(
    'M2 3h4l2 2h7V3h7v2h-4v3h-4v4H9V8H5L3 6zM1 13.5h7v4H1zM9 13.5h6v4H9zM16 13.5h7v4h-7zM4 18.5h7.5v4H4zM12.5 18.5H20v4h-7.5z',
  ),
  drop: new Path2D(DROP_SHAPE),
  garrison: new Path2D(GARRISON_SHAPE),
  lockedGarrison: new Path2D(LOCKED_GARRISON_SHAPE),
  tank: new Path2D('M7 6h7l1 2h8v2h-8v2h4l3 4-3 4H5l-3-4 3-4h1z'),
  flag: new Path2D('M6 3h2v18H6zM9 4h10l-3 4 3 4H9z'),
  lock: new Path2D('M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10zM10 10h4V7a2 2 0 0 0-4 0z'),
  house: new Path2D('M12 3L1 13h3v8h6v-6h4v6h6v-8h3z'),
  sh: new Path2D('M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z'),
};
const MK = MARK.map((d) => new Path2D(d));
const FOE = new Path2D('M-24 0L-15 -11H15L24 0L15 11H-15z');
const OWN = new Path2D('M-20 -11H20V11H-20z');
// What a squad is doing, for its plate and its card
const isFighting = (u: Unit) => app.G.t - (u.fire ?? -9) < 3.5 || app.G.t - u.hit < 2;
const status = (u: Unit): Stat => {
  if (u.st === 'retreat') return 'back';
  if (u.sup >= C.pin) return 'pin';
  if (u.sup >= C.prone) return 'prone';
  if (u.k === 'mg' && u.st === 'idle' && u.set < 1) return 'setup';
  if (isFighting(u)) return 'fight';
  return u.st === 'move' ? 'move' : 'ready';
};
const STAT: Record<Stat, string> = {
  back: 'Mundur',
  pin: 'Tertahan',
  prone: 'Tiarap',
  setup: 'Bersiap',
  fight: 'Tempur',
  move: 'Jalan',
  ready: 'Siap',
};
const ring = (x: number, z: number, r: number, a0 = 0, a1 = TAU, pie?: boolean) => {
  g2.beginPath();
  if (pie) g2.lineTo(...scr(x, 0, z));
  const n = 28;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    g2.lineTo(...scr(x + Math.sin(a) * r, 0, z + Math.cos(a) * r));
  }
  if (pie) g2.closePath();
};
const txt = (t: string, x: number, y: number, c: string, s = 14) => {
  g2.font = `600 ${s}px "Saira Semi Condensed",Arial,sans-serif`;
  g2.textAlign = 'center';
  g2.lineWidth = 3.5;
  g2.strokeStyle = '#141a0ed0';
  g2.strokeText(t, x, y);
  g2.fillStyle = c;
  g2.fillText(t, x, y);
};
const icon = (k: keyof typeof IC, x: number, y: number, s: number, c: string) => {
  g2.save();
  g2.translate(x - s / 2, y - s / 2);
  g2.scale(s / 24, s / 24);
  g2.fillStyle = c;
  g2.fill(IC[k], 'evenodd');
  g2.restore();
};
// Text at x, moved so it is not cut off at the side of the screen. half: half its width
const keep = (x: number, half: number) =>
  clamp(x, Math.min(x + half, half), Math.max(x - half, vw - half));
const markers: ([number, number] | null)[] = [];
const isOpen = ({ sector }: Strongpoint) => Sim.isOpen(app.G, sector);
const distanceFromCamera = (sector: number) => {
  const { south, north } = field.sectors[sector];
  return Math.abs(cam.z - (south + north) / 2);
};
function keyTargets() {
  const [nearest] = field.sectors
    .flatMap((_, i) => (Sim.isOpen(app.G, i) ? [i] : []))
    .sort((a, b) => distanceFromCamera(a) - distanceFromCamera(b));
  return field.strongpoints
    .filter(({ sector }) => sector === nearest)
    .sort((a, b) => a.x - b.x)
    .map((place, i) => ({ key: 'zxc'[i], place }));
}
function wayOut(block: CaptureBlock) {
  if (block.why === 'fallen') return 'Tahan sektor berikutnya';
  return block.why === 'behindFront'
    ? `Rebut dulu ${sectorName(block.takeFirst)}`
    : `Terbuka ${Math.ceil(block.secondsLeft)} detik lagi`;
}
const moved: ([number, number] | null)[] = [];
const SPOTS: [number, number][] = [
  [0, -34],
  [0, -56],
  [-46, 0],
  [46, 0],
  [-46, -20],
  [46, -20],
];
type WayOut = 'below' | 'above' | 'left';
const WAY_OUT_OF: Record<string, WayOut> = {
  goal: 'below',
  guide: 'below',
  system: 'below',
  alert: 'above',
  orders: 'above',
  supply: 'above',
  dock: 'above',
  rail: 'left',
};
const HIDES_PLATES = ['system', 'supply', 'orders', 'dock', 'rail'];
interface Panel {
  id: string;
  box: DOMRect;
}
let panels: Panel[] = [];
let labelBlockers: Panel[] = [];
const onScreen = (ids: string[]): Panel[] =>
  ids.flatMap((id) => {
    const box = document.getElementById(id)?.getBoundingClientRect();
    return box?.width ? [{ id, box }] : [];
  });
function findPanels() {
  panels = onScreen(Object.keys(WAY_OUT_OF));
  labelBlockers = [...panels, ...onScreen(['al'])];
}
const covers = ({ box }: Panel, x: number, y: number, marginX: number, marginY: number) =>
  x > box.left - marginX &&
  x < box.right + marginX &&
  y > box.top - marginY &&
  y < box.bottom + marginY;
const PLATE_HALF_WIDTH = 26;
const PLATE_HALF_HEIGHT = 20;
const FARTHEST_PLATE_MOVE = 130;
function besidePanels(x: number, y: number) {
  const at = { x, y };
  for (const panel of panels.filter(({ id }) => HIDES_PLATES.includes(id)))
    if (covers(panel, at.x, at.y, PLATE_HALF_WIDTH, PLATE_HALF_HEIGHT)) {
      const way = WAY_OUT_OF[panel.id];
      if (way === 'left') at.x = panel.box.left - PLATE_HALF_WIDTH;
      else if (way === 'below') at.y = panel.box.bottom + PLATE_HALF_HEIGHT;
      else at.y = panel.box.top - PLATE_HALF_HEIGHT;
    }
  return at;
}
const isTooFarBehind = (x: number, y: number, at: { x: number; y: number }) =>
  hyp(at.x - x, at.y - y) > FARTHEST_PLATE_MOVE;
const isBehindPanels = (x: number, y: number) => isTooFarBehind(x, y, besidePanels(x, y));
const MARKER_MARGIN_X = 16;
const MARKER_MARGIN_Y = 18;
const isMarkerFree = (x: number, y: number) =>
  !panels.some((panel) => covers(panel, x, y, MARKER_MARGIN_X, MARKER_MARGIN_Y));
const nestPlates = new Map<number, [number, number]>();
function placeMarkers() {
  const plates = app.G.units.flatMap((u) => {
    const v = view.get(u.id);
    return v?.sx !== undefined && vis(u) ? [[v.sx, v.sy!]] : [];
  });
  for (const v of truckViews) if (v?.sx !== undefined) plates.push([v.sx, v.sy!]);
  plates.push(...nestPlates.values());
  const hides = (x: number, y: number, m = 0) =>
    plates.some(([a, b]) => Math.abs(a - x) < 42 + m && Math.abs(b - y) < 32 + m);
  field.strongpoints.forEach((p, i) => {
    const [x0, y0] = scr(p.x, 8.4, p.z);
    const isSafelyMine = app.G.pt[i].own === 0 && !isOpen(p);
    if (isSafelyMine || y0 < -40 || x0 < -40 || x0 > vw + 40) {
      markers[i] = null;
      moved[i] = null;
      return;
    }
    let x = keep(x0, 19);
    let y = Math.max(y0 - 30, Math.min(66, y0));
    for (const panel of panels)
      if (covers(panel, x, y, MARKER_MARGIN_X, MARKER_MARGIN_Y)) {
        const way = WAY_OUT_OF[panel.id];
        if (way === 'left') x = panel.box.left - 22;
        else if (way === 'below') y = panel.box.bottom + 22;
        else y = panel.box.top - 20;
      }
    const fits = ([dx, dy]: [number, number]) =>
      !hides(x + dx, y + dy) && isMarkerFree(x + dx, y + dy);
    const was = moved[i];
    if (!hides(x, y, was ? 8 : 0)) moved[i] = null;
    else if (!was || !fits(was)) moved[i] = SPOTS.find(fits) ?? null;
    const at = moved[i];
    if (at) {
      x += at[0];
      y += at[1];
    }
    markers[i] = [x, y];
    g2.lineWidth = 5;
    g2.strokeStyle = '#141a0e';
    g2.beginPath();
    g2.moveTo(x, y);
    g2.lineTo(x0, Math.max(y, y0 + 8));
    g2.stroke();
    g2.lineWidth = 2;
    g2.strokeStyle = '#fff';
    g2.stroke();
  });
}
const TOOTH_METRES = 3;
const TOOTH_DEPTH = 1.1;
function drawFrontLines() {
  frontLines().forEach((north) => {
    if (north > cam3.position.z - 4) return;
    const teeth = Math.round(field.width / TOOTH_METRES);
    g2.beginPath();
    g2.moveTo(...scr(-field.halfWidth, 0, north + TOOTH_DEPTH / 2));
    for (let tooth = 0; tooth < teeth; tooth++) {
      const west = tooth * TOOTH_METRES - field.halfWidth;
      g2.lineTo(...scr(west + TOOTH_METRES / 2, 0, north - TOOTH_DEPTH / 2));
      g2.lineTo(...scr(west + TOOTH_METRES, 0, north + TOOTH_DEPTH / 2));
    }
    g2.globalAlpha = 0.75;
    g2.lineWidth = 5;
    g2.strokeStyle = '#141a0e';
    g2.stroke();
    g2.globalAlpha = 1;
    g2.lineWidth = 2.5;
    g2.strokeStyle = '#fff';
    g2.stroke();
  });
}
function drawClosedRing(place: Strongpoint, i: number, colour: string) {
  g2.strokeStyle = colour;
  g2.globalAlpha = 0.45;
  g2.lineWidth = 1.5;
  g2.stroke();
  g2.globalAlpha = 1;
  const block = Sim.captureBlock(app.G, 0, i);
  const isWaitingHere = app.G.units.some(
    (u) => !u.s && u.k !== 'tank' && u.st !== 'retreat' && Sim.D(u, place) < C.capR,
  );
  if (!block || !isWaitingHere) return;
  const [x, y] = scr(place.x, 0, place.z + C.capR);
  const label = `Terkunci. ${wayOut(block)}`;
  txt(label, keep(x, label.length * 3.6), y + 14, '#fff');
}
const OPEN_MARKER_PIXELS = 34;
const CLOSED_MARKER_PIXELS = 24;
const MARKER_BOX = 32;
function drawMarkers() {
  const targets = app.touch ? [] : keyTargets();
  markers.forEach((at, i) => {
    if (!at) return;
    const place = field.strongpoints[i];
    const open = isOpen(place);
    const { own } = app.G.pt[i];
    const [x, y] = at;
    const size = open ? OPEN_MARKER_PIXELS : CLOSED_MARKER_PIXELS;
    g2.lineWidth = 2;
    g2.strokeStyle = '#fff';
    g2.save();
    g2.translate(x - size / 2, y - size / 2);
    g2.scale(size / MARKER_BOX, size / MARKER_BOX);
    g2.fillStyle = own < 0 ? FREE : SD[own];
    g2.fill(MK[mark(own)]);
    g2.stroke(MK[mark(own)]);
    g2.restore();
    icon(open ? 'flag' : 'lock', x, y, size * 0.5, '#fff');
    const shortcut = targets.find((target) => target.place === place);
    if (shortcut) drawKeyCap(shortcut.key.toUpperCase(), x + size / 2, y - size / 2);
  });
}
const KEY_CAP_PIXELS = 15;
function drawKeyCap(key: string, x: number, y: number) {
  g2.fillStyle = '#141a0e';
  g2.fillRect(x - KEY_CAP_PIXELS / 2, y - KEY_CAP_PIXELS / 2, KEY_CAP_PIXELS, KEY_CAP_PIXELS);
  g2.font = '700 12px "Saira Semi Condensed",Arial';
  g2.textAlign = 'center';
  g2.fillStyle = '#fff';
  g2.fillText(key, x, y + 4);
}
function drawPointer(x: number, y: number, angle: number) {
  g2.save();
  g2.translate(x, y);
  g2.rotate(angle);
  g2.fillStyle = '#fff';
  g2.strokeStyle = '#141a0e';
  g2.lineWidth = 3;
  g2.beginPath();
  g2.moveTo(-3, -6);
  g2.lineTo(5, 0);
  g2.lineTo(-3, 6);
  g2.closePath();
  g2.stroke();
  g2.fill();
  g2.restore();
}
const ENEMY_CAPTURE_DASH = [9, 5];
const SUPPLY_BADGE_PIXELS = 27;
const supplyBadges = new Map<number, [number, number]>();
const WATCHED_REACHES = 2.4;
const isStandingBy = (u: Unit, { x, z }: Pos) =>
  !u.s && u.st !== 'retreat' && hyp(u.x - x, u.z - z) < C.crate.reach;
const isOnlyWrongKind = (place: Pos) => {
  const waiting = app.G.units.filter((u) => isStandingBy(u, place));
  return waiting.length > 0 && waiting.every((u) => u.k !== 'inf');
};
const DRIVE_THEM_OFF = 'Diperebutkan. Usir musuh dulu';
function looterOf({ sector, waitsFor }: Crate) {
  const { own } = app.G.sectors[sector];
  return 1 - (own < 0 ? waitsFor : own);
}
function enemyCrateLabel(crate: Crate) {
  if (crate.con) return DRIVE_THEM_OFF;
  if (crate.looted > 0) return looterOf(crate) ? 'Musuh menjarah' : 'Menjarah';
  if (crate.waitsFor === 0 && app.G.units.some((u) => isStandingBy(u, crate)))
    return 'Rebut sektornya dulu';
  if (crate.built > 0) return 'Musuh membangun';
  return isOnlyWrongKind(crate) ? 'Hanya infanteri yang bisa menjarah' : '';
}
function crateLabel(crate: Crate) {
  const { looted, built, con } = crate;
  if (con) return DRIVE_THEM_OFF;
  if (looted > 0) return 'Musuh menjarah';
  if (Sim.workersAt(app.G, 0, crate).length) return `Membangun ${Math.floor(built * 100)}%`;
  if (isOnlyWrongKind(crate)) return 'Hanya infanteri yang bisa membangun';
  return built > 0 ? 'Berhenti dibangun. Kirim infanteri' : '';
}
const RALLY_LABEL = 'Titik kumpul';
function garrisonLabel(garrison: Garrison) {
  const { s, isLocked, isDefended, razed } = garrison;
  if (s) {
    if (razed > 0) return isDefended ? DRIVE_THEM_OFF : 'Menghancurkan';
    return '';
  }
  if (razed > 0 && !isDefended) return 'Sedang dihancurkan. Usir musuh';
  if (isLocked) return 'Terkunci. Usir musuh';
  return Sim.arrivalPoint(app.G, 0) === garrison ? RALLY_LABEL : '';
}
interface Work {
  side: number;
  share: number;
}
const LABEL_HALF_HEIGHT = 9;
const LABEL_ABOVE_BADGE_PIXELS = 28;
const GARRISON_BADGE_METRES = 3.4;
const isBehindNestPlate = (x: number, y: number, halfWidth: number) =>
  [...nestPlates.values()].some(
    ([plateX, plateY]) =>
      Math.abs(plateX - x) < PLATE_HALF_WIDTH + halfWidth &&
      Math.abs(plateY - y) < PLATE_HALF_HEIGHT + LABEL_HALF_HEIGHT,
  );
function drawLabelBeside({ x, z }: Pos, label: string) {
  const halfWidth = label.length * 3.6;
  const [belowX, belowY] = scr(x, 0, z + C.crate.reach);
  const [aboveX, aboveY] = scr(x, 0, z - C.crate.reach);
  const below = { x: keep(belowX, halfWidth), y: belowY + 14 };
  const isHidden =
    below.y > vh ||
    isBehindNestPlate(below.x, below.y, halfWidth) ||
    labelBlockers.some((panel) => covers(panel, below.x, below.y, halfWidth, LABEL_HALF_HEIGHT));
  const badgeY = scr(x, GARRISON_BADGE_METRES, z)[1];
  const above = Math.min(aboveY - 8, badgeY - LABEL_ABOVE_BADGE_PIXELS);
  const at = isHidden ? { x: keep(aboveX, halfWidth), y: above } : below;
  txt(label, at.x, at.y, '#fff');
}
function drawWork(place: Pos, own: number, work: Work | null, label: string) {
  const { x, z } = place;
  const isWatched = app.G.units.some(
    (u) => vis(u) && u.k !== 'tank' && Sim.D(u, place) < C.crate.reach * WATCHED_REACHES,
  );
  if (isWatched) {
    ring(x, z, C.crate.reach);
    g2.strokeStyle = own < 0 ? '#ffffff' : SC[own];
    g2.globalAlpha = 0.75;
    g2.lineWidth = 2;
    g2.stroke();
    g2.globalAlpha = 1;
  }
  if (work) {
    ring(x, z, C.crate.reach, Math.PI, Math.PI - TAU * work.share);
    g2.strokeStyle = SC[work.side];
    g2.lineWidth = 6;
    if (work.side) g2.setLineDash(ENEMY_CAPTURE_DASH);
    g2.stroke();
    g2.setLineDash([]);
  }
  if (label) drawLabelBeside(place, label);
}
function workOnCrate(crate: Crate, own: number): Work | null {
  const { looted, built } = crate;
  if (looted > 0) return { side: looterOf(crate), share: looted };
  return built > 0 ? { side: own, share: built } : null;
}
const LOCK_RING_DASH = [3, 7];
function drawGarrisonRings(garrison: Garrison) {
  const { s, x, z, razed, isLocked } = garrison;
  if (isLocked && !s) {
    ring(x, z, C.garrison.lockMetres);
    g2.setLineDash(LOCK_RING_DASH);
    g2.lineWidth = 2.5;
    g2.strokeStyle = '#fff';
    g2.stroke();
    g2.setLineDash([]);
  }
  const work = razed > 0 ? { side: 1 - s, share: razed } : null;
  drawWork(garrison, s, work, garrisonLabel(garrison));
}
function drawBadge(
  id: number,
  own: number,
  { x, z }: Pos,
  height: number,
  picture: keyof typeof IC,
) {
  const [badgeX, badgeY] = scr(x, height, z);
  const isOnScreen = badgeX > 0 && badgeX < vw && badgeY > 0 && badgeY < vh;
  if (!isOnScreen || !isMarkerFree(badgeX, badgeY)) return null;
  const at: [number, number] = [badgeX, badgeY];
  supplyBadges.set(id, at);
  const scale = SUPPLY_BADGE_PIXELS / MARKER_BOX;
  g2.save();
  g2.translate(badgeX - SUPPLY_BADGE_PIXELS / 2, badgeY - SUPPLY_BADGE_PIXELS / 2);
  g2.scale(scale, scale);
  g2.lineWidth = 2.5;
  g2.strokeStyle = '#fff';
  g2.fillStyle = own < 0 ? FREE : SD[own];
  g2.fill(MK[mark(own)]);
  g2.stroke(MK[mark(own)]);
  g2.restore();
  icon(picture, badgeX, badgeY, SUPPLY_BADGE_PIXELS * 0.52, '#fff');
  return at;
}
const TAG_PIXELS = 15;
function drawTag(picture: 'lock' | 'flag', x: number, y: number) {
  g2.fillStyle = '#fff';
  g2.fillRect(x - TAG_PIXELS / 2, y - TAG_PIXELS / 2, TAG_PIXELS, TAG_PIXELS);
  icon(picture, x, y, TAG_PIXELS - 2, '#141a0e');
}
const CRATE_BADGE_METRES = 3;
const HEADQUARTERS_BADGE = 0;
const HEADQUARTERS_BADGE_METRES = 4;
const CORNER_PIXELS = SUPPLY_BADGE_PIXELS / 2;
const LABEL_BELOW_BADGE_PIXELS = 25;
function drawHeadquartersBadge() {
  const [headquarters] = field.headquarters;
  const at = drawBadge(HEADQUARTERS_BADGE, 0, headquarters, HEADQUARTERS_BADGE_METRES, 'house');
  if (!at || Sim.arrivalPoint(app.G, 0)) return;
  const [x, y] = at;
  drawTag('flag', x - CORNER_PIXELS, y - CORNER_PIXELS);
  const isStandIn = !!Sim.rallyPoint(app.G, 0);
  const label = isStandIn ? 'Regu baru tiba di sini' : RALLY_LABEL;
  txt(label, keep(x, label.length * 3.6), y + LABEL_BELOW_BADGE_PIXELS, '#fff');
}
const LANDING_RING_DASH = [6, 5];
function drawLanding(drop: Drop) {
  const { s, x, z, landsIn } = drop;
  ring(x, z, C.crate.reach);
  g2.setLineDash(LANDING_RING_DASH);
  g2.lineWidth = 2.5;
  g2.strokeStyle = SC[s];
  g2.stroke();
  g2.setLineDash([]);
  ring(x, z, C.crate.reach * (landsIn / C.drop.fallSeconds));
  g2.lineWidth = 2;
  g2.stroke();
  const whose = s ? 'Peti musuh' : 'Peti';
  drawLabelBeside(drop, `${whose} mendarat ${Math.ceil(landsIn)} dtk`);
}
function drawSupplyBadges() {
  supplyBadges.clear();
  drawHeadquartersBadge();
  for (const crate of app.G.crates)
    drawBadge(crate.id, app.G.sectors[crate.sector].own, crate, CRATE_BADGE_METRES, 'crate');
  for (const drop of app.G.drops) drawBadge(drop.id, drop.s, drop, CRATE_BADGE_METRES, 'drop');
  for (const garrison of app.G.garrisons) {
    const { id, s, isLocked, hp } = garrison;
    const picture = isLocked ? 'lockedGarrison' : 'garrison';
    const at = drawBadge(id, s, garrison, GARRISON_BADGE_METRES, picture);
    if (!at) continue;
    const [x, y] = at;
    if (isLocked) drawTag('lock', x + CORNER_PIXELS, y - CORNER_PIXELS);
    if (Sim.arrivalPoint(app.G, 0) === garrison)
      drawTag('flag', x - CORNER_PIXELS, y - CORNER_PIXELS);
    if (isDamaged(garrison)) drawHealth(x, y + 3, hp / C.garrison.hp);
  }
}
function drawPlate(side: number, x: number, y: number, isSelected: boolean) {
  const shape = side ? FOE : OWN;
  g2.save();
  g2.translate(x, y);
  g2.lineWidth = isSelected ? 6 : 4;
  g2.strokeStyle = isSelected ? '#ffcf3a' : '#141a0e';
  g2.stroke(shape);
  if (isSelected) {
    g2.lineWidth = 2;
    g2.strokeStyle = '#141a0e';
    g2.stroke(shape);
  }
  g2.fillStyle = SD[side];
  g2.fill(shape);
  g2.restore();
}
function drawHealth(x: number, y: number, health: number) {
  g2.fillStyle = '#141a0e';
  g2.fillRect(x - 20, y + 12, 40, 6);
  g2.fillStyle = health > 0.35 ? '#e9ecd8' : '#ff6b4a';
  g2.fillRect(x - 19, y + 13, 38 * health, 4);
}
function drawPointers(x: number, y: number, unmovedX: number, unmovedY: number) {
  if (x < unmovedX - 1) drawPointer(x + 25, y, 0);
  if (y < unmovedY - 1) drawPointer(x, y + 23, Math.PI / 2);
  if (y > unmovedY + 1) drawPointer(x, y - 17, -Math.PI / 2);
}
const TRUCK_PLATE_HEIGHT = 3.8;
const SECONDS_UNDER_FIRE = 3;
function drawTruckPlate({ s, hp, hit, sector, st }: Truck) {
  const v = truckViews[s];
  if (!v) return;
  v.sx = undefined;
  v.sy = undefined;
  if (!v.isShown || !Sim.isOnTheRoad(app.G.trucks[s])) return;
  const [x0, top] = scr(v.x, TRUCK_PLATE_HEIGHT, v.z);
  const y0 = top - 8;
  if (x0 < -30 || x0 > vw + 30 || top < -22 || top > vh + 38) return;
  const { x, y } = besidePanels(x0, y0);
  if (isTooFarBehind(x0, y0, { x, y })) return;
  v.sx = x;
  v.sy = y;
  drawPlate(s, x, y, false);
  icon('truck', x, y, 20, '#fff');
  drawHealth(x, y, hp / C.truck.hp);
  drawPointers(x, y, x0, y0);
  if (s) return;
  const isUnderFire = app.G.t - hit < SECONDS_UNDER_FIRE;
  const duty = st === 'out' ? `Ke ${sectorName(sector)}` : 'Pulang';
  const label = isUnderFire ? 'Truk diserang!' : duty;
  txt(label, keep(x, label.length * 3.8), y - 17, isUnderFire ? '#ffc2b3' : '#fff');
}
const NEST_PLATE_HEIGHT = 3.4;
function drawNestPlate({ id, s, x: nestX, z: nestZ, hp, hit }: Nest) {
  const [x0, top] = scr(nestX, NEST_PLATE_HEIGHT, nestZ);
  const y0 = top - 8;
  if (x0 < -30 || x0 > vw + 30 || top < -22 || top > vh + 38) return;
  const { x, y } = besidePanels(x0, y0);
  if (isTooFarBehind(x0, y0, { x, y })) return;
  nestPlates.set(id, [x, y]);
  drawPlate(s, x, y, false);
  icon('nest', x, y, 19, '#fff');
  drawHealth(x, y, hp / C.nest.hp);
  drawPointers(x, y, x0, y0);
  const isUnderFire = app.G.t - hit < SECONDS_UNDER_FIRE;
  if (!s && isUnderFire) txt('Markas diserang!', keep(x, 60), y - 17, '#ffc2b3');
}
function drawNestPlates() {
  nestPlates.clear();
  for (const side of [0, 1]) for (const nest of Sim.nestsOf(app.G, side)) drawNestPlate(nest);
}
const GARRISON_RADIUS = 2;
const neverMoves = (target: Target) => target.k === 'nest' || target.k === 'garrison';
function targetView(target: Target): Pos | null | undefined {
  if (neverMoves(target)) return target;
  return target.k === 'truck' ? truckViews[target.s] : view.get(target.id);
}
function isTargetShown(target: Target) {
  if (target.k === 'nest' || target.k === 'garrison') return true;
  return target.k === 'truck' ? !target.s || !!target.vis : vis(target);
}
function radiusOf(target: Target) {
  if (target.k === 'garrison') return GARRISON_RADIUS;
  return target.k === 'truck' || target.k === 'nest' ? C[target.k].radius : U[target.k].r;
}
const ARROW_HALF_LENGTH = 20;
const ARROW_HALF_WIDTH = 15;
const ARROW_BOB_PIXELS = 10;
const ARROW_EDGE_PIXELS = 34;
const LOWEST_TOP_ARROW = 190;
const BESIDE_DOCK_PIXELS = 90;
const DOWN = Math.PI / 2;
const PLATE_AND_SQUAD_HALF_WIDTH = 40;
const PLATE_AND_SQUAD_HALF_HEIGHT = 34;
const BADGE_HALF_PIXELS = 26;
interface Mark {
  x: number;
  y: number;
  halfWidth: number;
  halfHeight: number;
}
interface Arrow {
  x: number;
  y: number;
  angle: number;
}
function drawArrow({ x, y, angle }: Arrow) {
  g2.save();
  g2.translate(x, y);
  g2.rotate(angle);
  g2.fillStyle = '#ffcf3a';
  g2.strokeStyle = '#241d00';
  g2.lineWidth = 2;
  g2.beginPath();
  g2.moveTo(ARROW_HALF_LENGTH, 0);
  g2.lineTo(0, -ARROW_HALF_WIDTH);
  g2.lineTo(0, -6);
  g2.lineTo(-17, -6);
  g2.lineTo(-17, 6);
  g2.lineTo(0, 6);
  g2.lineTo(0, ARROW_HALF_WIDTH);
  g2.closePath();
  g2.fill();
  g2.stroke();
  g2.restore();
}
function markOf({ kind, id, x, z }: FieldTarget): Mark | null {
  const plate = kind === 'truck' ? truckViews[0] : view.get(id);
  if (kind === 'squad' || kind === 'truck')
    return plate?.sx === undefined
      ? null
      : {
          x: plate.sx,
          y: plate.sy!,
          halfWidth: PLATE_AND_SQUAD_HALF_WIDTH,
          halfHeight: PLATE_AND_SQUAD_HALF_HEIGHT,
        };
  const badge = kind === 'strongpoint' ? markers[id] : supplyBadges.get(id);
  const [left, top] = badge ?? scr(x, 0, z);
  return { x: left, y: top, halfWidth: BADGE_HALF_PIXELS, halfHeight: BADGE_HALF_PIXELS };
}
function placeOf(target: FieldTarget): Pos {
  if (target.kind === 'truck') return app.G.trucks[0];
  return (target.kind === 'squad' && Sim.get(app.G, target.id)) || target;
}
const isArrowFree = ({ x, y }: Arrow) =>
  x > ARROW_HALF_LENGTH &&
  x < vw - ARROW_HALF_LENGTH &&
  y > ARROW_HALF_LENGTH &&
  y < vh - ARROW_HALF_LENGTH &&
  ![...labelBlockers, ...onScreen(['msg'])].some((panel) =>
    covers(panel, x, y, ARROW_HALF_LENGTH, ARROW_HALF_LENGTH),
  );
function arrowBeside({ x, y, halfWidth, halfHeight }: Mark, bob: number) {
  const across = halfWidth + ARROW_HALF_LENGTH + bob;
  const down = halfHeight + ARROW_HALF_LENGTH + bob;
  const around: Arrow[] = [
    { x, y: y - down, angle: DOWN },
    { x: x - across, y, angle: 0 },
    { x: x + across, y, angle: Math.PI },
    { x, y: y + down, angle: -DOWN },
  ];
  return around.find(isArrowFree);
}
function arrowTowards({ x: placeX, z }: Pos): Arrow {
  const [x, y] = scr(placeX, 0, z);
  const at = {
    x: clamp(x, ARROW_EDGE_PIXELS, vw - covered.right - ARROW_EDGE_PIXELS),
    y: clamp(y, Math.min(LOWEST_TOP_ARROW, vh * 0.3), vh - covered.bottom - BESIDE_DOCK_PIXELS),
  };
  for (const panel of panels)
    if (covers(panel, at.x, at.y, ARROW_HALF_LENGTH, ARROW_HALF_LENGTH)) {
      if (WAY_OUT_OF[panel.id] === 'below') at.y = panel.box.bottom + ARROW_EDGE_PIXELS;
      else if (WAY_OUT_OF[panel.id] === 'above') at.y = panel.box.top - ARROW_EDGE_PIXELS;
    }
  return { ...at, angle: Math.atan2(y - at.y, x - at.x) };
}
function drawGuideArrow(now: number) {
  const target = ui.getState().guide?.target;
  if (target?.on !== 'field') return;
  const swing = calm.matches ? 0.5 : 0.5 + 0.5 * Math.sin(now / 220);
  const place = placeOf(target);
  ring(place.x, place.z, 2.4 + swing * 1.3);
  g2.strokeStyle = '#ffcf3a';
  g2.lineWidth = 5;
  g2.stroke();
  const targetMark = isTappable(place) ? markOf(target) : null;
  drawArrow(
    (targetMark && arrowBeside(targetMark, swing * ARROW_BOB_PIXELS)) ?? arrowTowards(place),
  );
}
function drawShieldsWhereCoverHelps(my: Unit[]) {
  if (my.every((u) => u.k === 'tank')) return;
  for (const s of field.slots) {
    if (s.nz < -0.2) continue;
    const [x, y] = scr(s.x, 0, s.z);
    if (x < 0 || y < 0 || x > vw || y > vh) continue;
    if (
      !(app.ptr && hyp(app.ptr[0] - x, app.ptr[1] - y) < 90) &&
      !my.some((u) => {
        const e = u.path.at(-1);
        return (
          u.k !== 'tank' &&
          (hyp(u.x - s.x, u.z - s.z) < 9 || (e && hyp(e[0] - s.x, e[1] - s.z) < 6))
        );
      })
    )
      continue;
    g2.globalAlpha = 0.85;
    icon('sh', x, y, 14, '#e9ecd8');
    g2.globalAlpha = 1;
  }
}
function overlay(now: number, dt: number) {
  g2.setTransform(dpr, 0, 0, dpr, 0, 0);
  g2.clearRect(0, 0, vw, vh);
  ov.style.cursor = app.aim ? 'crosshair' : '';
  if (app.mode === 'menu') return;
  findPanels();
  g2.lineJoin = 'round';
  drawFrontLines();
  const my = app.G.units.filter((u) => app.sel.has(u.id));
  field.strongpoints.forEach((p, i) => {
    const q = app.G.pt[i];
    const c = q.own < 0 ? '#ffffff' : SC[q.own];
    ring(p.x, p.z, C.capR);
    if (!isOpen(p)) {
      drawClosedRing(p, i, c);
      return;
    }
    g2.strokeStyle = c;
    g2.globalAlpha = 0.75;
    g2.lineWidth = 2.5;
    g2.stroke();
    g2.globalAlpha = 0.1;
    g2.fillStyle = c;
    g2.fill();
    g2.globalAlpha = 1;
    if (q.by >= 0 && q.p > 0) {
      ring(p.x, p.z, C.capR, Math.PI, Math.PI - TAU * q.p);
      g2.strokeStyle = SC[q.by];
      g2.lineWidth = 6;
      if (q.by) g2.setLineDash(ENEMY_CAPTURE_DASH);
      g2.stroke();
      g2.setLineDash([]);
    }
    if (q.con) {
      const [a, b] = scr(p.x, 0, p.z + C.capR);
      txt('Diperebutkan', keep(a, 44), b + 14, '#fff');
    }
  });
  for (const crate of app.G.crates) {
    const { own } = app.G.sectors[crate.sector];
    const label = own ? enemyCrateLabel(crate) : crateLabel(crate);
    drawWork(crate, own, workOnCrate(crate, own), label);
  }
  for (const drop of app.G.drops) drawLanding(drop);
  for (const garrison of app.G.garrisons) drawGarrisonRings(garrison);
  drawShieldsWhereCoverHelps(my);
  for (const u of app.G.units)
    if (
      u.k === 'mg' &&
      u.st !== 'move' &&
      u.st !== 'retreat' &&
      (u.s ? u.vis : app.sel.has(u.id))
    ) {
      ring(u.x, u.z, U.mg.rng * (u.s ? 0.75 : 1), u.a - U.mg.arc!, u.a + U.mg.arc!, true);
      g2.fillStyle = SC[u.s];
      g2.globalAlpha = u.set < 1 ? 0.07 : 0.15;
      g2.fill();
      g2.globalAlpha = 0.6;
      g2.strokeStyle = SC[u.s];
      g2.lineWidth = 1.5;
      g2.stroke();
      g2.globalAlpha = 1;
    }
  for (const p of app.G.proj)
    if (p.k === 'gren') {
      ring(p.x, p.z, C.gren.r);
      g2.fillStyle = p.s ? '#ff3b1f' : '#f6f3e4';
      g2.globalAlpha = 0.3;
      g2.fill();
      g2.globalAlpha = 1;
      if (p.s) txt('Granat!', ...scr(p.x, 0, p.z), '#ffb4a3', 16);
    }
  for (const u of my) {
    const v = view.get(u.id);
    if (!v) continue;
    const target = Sim.target(app.G, u.focus);
    const foe = target && targetView(target);
    if (target && foe && isTargetShown(target)) {
      ring(foe.x, foe.z, radiusOf(target) + 1.4);
      g2.strokeStyle = '#ff8a70';
      g2.lineWidth = 3;
      g2.stroke();
    }
    if (u.want) {
      ring(...u.want, C.gren.r);
      g2.setLineDash([5, 5]);
      g2.strokeStyle = '#f6f3e4';
      g2.lineWidth = 2;
      g2.stroke();
      g2.setLineDash([]);
    }
    ring(v.x, v.z, U[u.k].r + 1);
    g2.strokeStyle = '#ffcf3a';
    g2.lineWidth = 3;
    g2.stroke();
    if (u.path.length) {
      if (u.am) g2.strokeStyle = '#ff8a70';
      const e = u.path[u.path.length - 1];
      g2.setLineDash([6, 6]);
      g2.lineWidth = 2;
      g2.beginPath();
      g2.moveTo(...scr(v.x, 0, v.z));
      for (const q of u.path) g2.lineTo(...scr(q[0], 0, q[1]));
      g2.stroke();
      g2.setLineDash([]);
      ring(e[0], e[1], 1);
      g2.stroke();
      g2.strokeStyle = '#ffcf3a';
    }
    if (app.aim === 'gren' && u.k === 'inf') {
      ring(v.x, v.z, C.gren.rng);
      g2.setLineDash([4, 5]);
      g2.lineWidth = 2;
      g2.stroke();
      g2.setLineDash([]);
    }
  }
  for (const truck of app.G.trucks) drawTruckPlate(truck);
  drawNestPlates();
  placeMarkers();
  drawSupplyBadges();
  for (const u of app.G.units) {
    if (!vis(u)) continue;
    const v = view.get(u.id);
    if (!v) continue;
    const [x0, y0] = scr(v.x, u.k === 'tank' ? 4.4 : 3.1, v.z);
    v.sx = undefined;
    v.sy = undefined;
    if (x0 < -30 || x0 > vw + 30 || y0 < -22 || y0 > vh + 38) continue;
    const { x, y } = besidePanels(x0, y0 - 8);
    if (isTooFarBehind(x0, y0 - 8, { x, y })) continue;
    v.sx = x;
    v.sy = y;
    const h = u.hp / U[u.k].hp;
    const on = app.sel.has(u.id);
    drawPlate(u.s, x, y, on);
    const n = u.s ? 0 : app.slots.indexOf(u.id) + 1;
    icon(u.k, n ? x + 7 : x, y, 18, '#fff');
    if (n) {
      g2.font = '700 14px "Saira Semi Condensed",Arial';
      g2.textAlign = 'center';
      g2.fillStyle = '#fff';
      g2.fillText(`${n}`, x - 11, y + 5);
    }
    drawHealth(x, y, h);
    drawPointers(x, y, x0, y0 - 8);
    if (u.cov >= 0 && x === x0) icon('sh', x + 31, y + 2, 15, '#e9ecd8');
    const st = status(u);
    if (st === 'back' || st === 'pin' || st === 'prone' || (st === 'setup' && !u.s))
      txt(STAT[st], keep(x, 32), y - 17, st === 'pin' ? '#ffc2b3' : '#fff');
  }
  drawMarkers();
  for (let i = floats.length; i--;) {
    const f = floats[i];
    f.a += dt;
    if (f.a > 1.3) {
      floats.splice(i, 1);
      continue;
    }
    const [x, y] = scr(f.x, 4, f.z);
    txt(f.t, keep(x, f.t.length * 3.8), y - (calm.matches ? 0 : f.a * 26), '#fff', 16);
  }
  if (app.box && app.mode === 'play') {
    const [a, b, c, d] = app.box;
    g2.fillStyle = '#ffcf3a22';
    g2.fillRect(a, b, c - a, d - b);
    g2.strokeStyle = '#ffcf3a';
    g2.lineWidth = 1.5;
    g2.strokeRect(a, b, c - a, d - b);
  }
  drawGuideArrow(now);
}

export {
  HEADQUARTERS_BADGE,
  STAT,
  supplyBadges,
  distanceFromCamera,
  isBehindPanels,
  isFighting,
  keyTargets,
  markers,
  nestPlates,
  overlay,
  status,
  wayOut,
};
