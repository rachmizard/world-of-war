import { Sim } from '../sim.ts';
import type { Pos, Target, Unit } from '../sim.ts';
import { C, cam, clamp, field, hyp } from './core.ts';
import { app, ui } from './state.ts';
import { tone, wake } from './audio.ts';
import { float, view, vis } from './fx.ts';
import { truckViews } from './truck.ts';
import { atHeight, ground, look, ov, scr, vh, vw } from './camera.ts';
import type { GroundSpot } from './camera.ts';
import { HEADQUARTERS_BADGE, supplyBadges, keyTargets, markers, nestPlates } from './overlay.ts';
import { mine } from './steps.ts';
import {
  aimGo,
  aimGren,
  back,
  buildGarrison,
  buildNearestGarrison,
  callDrop,
  closeCommandMap,
  hasSelection,
  hud,
  lastAlert,
  openCommandMap,
  openNearestDrop,
  openNearestSupply,
  order,
  pickAll,
  rallyAtGarrison,
  rallyAtHeadquarters,
  recall,
  recallTruck,
  retreat,
  save,
  stepSector,
  stop,
  toggleNearestRally,
  toggleRally,
  toggleShop,
  toggleTruck,
  toss,
} from './hud.ts';
import { skipGuide } from './tutorial.ts';

// --- battlefield: what is under the pointer ---
let lt = 0;
let lid = 0;
const REACH_PIXELS = 32;
function enemyTruckUnder(x: number, y: number) {
  const truckView = truckViews[1];
  if (!truckView?.isShown) return null;
  const [bodyX, bodyY] = scr(truckView.x, 1.2, truckView.z);
  const toBody = hyp(bodyX - x, bodyY - y);
  const toPlate = truckView.sx === undefined ? Infinity : hyp(truckView.sx - x, truckView.sy! - y);
  return Math.min(toBody, toPlate) < REACH_PIXELS ? app.G.trucks[1] : null;
}
const BADGE_REACH_PIXELS = 20;
function pixelsToBadge(id: number, x: number, y: number) {
  const at = supplyBadges.get(id);
  return at ? hyp(at[0] - x, at[1] - y) : Infinity;
}
const isOnBadge = (id: number, x: number, y: number) =>
  pixelsToBadge(id, x, y) < BADGE_REACH_PIXELS;
interface Candidate {
  target: Target;
  pixels: number;
  reach: number;
}
function enemyPostUnder(x: number, y: number) {
  const nests = Sim.nestsOf(app.G, 1).map((target): Candidate => {
    const [bodyX, bodyY] = scr(target.x, 0.6, target.z);
    const [plateX, plateY] = nestPlates.get(target.id) ?? [Infinity, Infinity];
    const pixels = Math.min(hyp(bodyX - x, bodyY - y), hyp(plateX - x, plateY - y));
    return { target, pixels, reach: REACH_PIXELS };
  });
  const garrisons = app.G.garrisons
    .filter(({ s }) => s)
    .map((target): Candidate => {
      const [bodyX, bodyY] = scr(target.x, 1, target.z);
      const pixels = Math.min(hyp(bodyX - x, bodyY - y), pixelsToBadge(target.id, x, y));
      return { target, pixels, reach: BADGE_REACH_PIXELS };
    });
  const [nearest] = [...nests, ...garrisons]
    .filter(({ pixels, reach }) => pixels < reach)
    .sort((a, b) => a.pixels - b.pixels);
  return nearest?.target ?? null;
}
const HEADQUARTERS_BODY_METRES = 1.5;
const OWN_POST_REACH_PIXELS = 24;
function ownPostUnder(x: number, y: number) {
  const pixelsTo = (id: number, { x: postX, z }: Pos, height: number) => {
    const [bodyX, bodyY] = scr(postX, height, z);
    return Math.min(hyp(bodyX - x, bodyY - y), pixelsToBadge(id, x, y));
  };
  const garrisons = app.G.garrisons
    .filter(({ s }) => !s)
    .map((garrison) => ({
      pixels: pixelsTo(garrison.id, garrison, 1),
      choose: () => rallyAtGarrison(garrison.sector),
    }));
  const headquarters = {
    pixels: pixelsTo(HEADQUARTERS_BADGE, field.headquarters[0], HEADQUARTERS_BODY_METRES),
    choose: rallyAtHeadquarters,
  };
  const [nearest] = [...garrisons, headquarters].sort((a, b) => a.pixels - b.pixels);
  return nearest.pixels < OWN_POST_REACH_PIXELS ? nearest : null;
}
function under(x: number, y: number): Target | null {
  let hit: Unit | null = null;
  let m = REACH_PIXELS;
  for (const u of app.G.units) {
    if (!vis(u)) continue;
    const v = view.get(u.id);
    if (!v) continue;
    const [bx, by] = scr(v.x, 0.8, v.z);
    const d =
      Math.min(v.sx === undefined ? 99 : hyp(v.sx - x, v.sy! - y), hyp(bx - x, by - y)) +
      (!u.s && app.sel.has(u.id) ? 6 : 0);
    if (d < m) {
      m = d;
      hit = u;
    }
  }
  return hit ?? enemyTruckUnder(x, y) ?? enemyPostUnder(x, y);
}
const crateUnder = (x: number, y: number) => app.G.crates.find(({ id }) => isOnBadge(id, x, y));
const isMine = (hit: Target | null): hit is Unit =>
  !!hit && hit.k !== 'truck' && hit.k !== 'nest' && hit.k !== 'garrison' && !hit.s;
function aimAt(x: number, y: number) {
  const i = markers.findIndex((l) => l && hyp(l[0] - x, l[1] - y) < 22);
  if (i >= 0) return { p: field.strongpoints[i] as Pos, hit: null };
  const hit = under(x, y);
  const crate = crateUnder(x, y);
  if (crate && !isMine(hit)) return { p: crate as Pos, hit: null };
  return { p: ground(x, y), hit };
}
// A double click selects every squad of that kind
function choose(u: Unit) {
  const now = performance.now();
  app.sel = new Set(now - lt < 380 && lid === u.id ? mine(u.k).map((o) => o.id) : [u.id]);
  lt = now;
  lid = u.id;
  tone([880], 0.03);
  hud();
}
// The click after Granat or Serbu. True when it was used
function aimed(p: Pos | null, hit: Target | null) {
  if (!app.aim) return false;
  const foe = hit?.s ? hit : null;
  const q = foe ?? p;
  if (q) {
    if (app.aim === 'gren') toss(q);
    else order(q, foe, true);
  }
  return true;
}
const isFieldInUse = () => app.mode === 'play' && !app.isCommandMapOpen;
// Touch: one tap selects, moves or attacks, depending on what is under the finger
function tap(x: number, y: number) {
  if (!isFieldInUse()) return;
  wake();
  const { p, hit } = aimAt(x, y);
  if (aimed(p, hit)) return;
  const post = hit || hasSelection() ? null : ownPostUnder(x, y);
  if (isMine(hit)) choose(hit);
  else if (post) post.choose();
  else if (hit ?? p) order((hit ?? p)!, hit);
}
// Mouse: left selects, right gives orders
function click(x: number, y: number) {
  const { p, hit } = aimAt(x, y);
  if (aimed(p, hit)) return;
  const post = hit ? null : ownPostUnder(x, y);
  if (isMine(hit)) choose(hit);
  else if (post) post.choose();
  else if (p && app.sel.size)
    float(hit ? 'Klik kanan untuk menyerang' : 'Klik kanan untuk bergerak', p.x, p.z);
}
function command(x: number, y: number) {
  if (app.aim) {
    app.aim = '';
    hud();
    return;
  }
  const { p, hit } = aimAt(x, y);
  const foe = hit?.s ? hit : null;
  if (foe ?? p) order((foe ?? p)!, foe);
}
// A squad reaches on screen from its icon down to its feet. An empty box keeps the selection
function lasso([x0, y0, x1, y1]: number[]) {
  const [l, r] = [Math.min(x0, x1), Math.max(x0, x1)];
  const [t, b] = [Math.min(y0, y1), Math.max(y0, y1)];
  const a = mine().filter((u) => {
    const v = view.get(u.id);
    if (!v) return false;
    const [x, y] = scr(v.x, 0, v.z);
    const top = scr(v.x, u.k === 'tank' ? 4.4 : 3.1, v.z)[1] - 8;
    return x >= l && x <= r && y >= t && top <= b;
  });
  if (a.length) {
    app.sel = new Set(a.map((u) => u.id));
    tone([880], 0.03);
    hud();
  }
}

// --- pointers ---
const edge = { x: 0, z: 0 };
const EDGE = 8; // edge: direction the mouse pushes the camera at the window edge. EDGE px, inside the margin of the HUD
window.addEventListener(
  'pointerdown',
  (e) => {
    const t = e.pointerType !== 'mouse';
    if (t !== app.touch) app.touch = t;
  },
  true,
);
window.addEventListener('pointermove', (e) => {
  const on = app.edgeScroll && e.pointerType === 'mouse' && !e.buttons;
  const at = (v: number, max: number) => {
    if (!on) return 0;
    if (v < EDGE) return -1;
    return v >= max - EDGE ? 1 : 0;
  };
  edge.x = at(e.clientX, window.innerWidth);
  edge.z = at(e.clientY, window.innerHeight);
});
const still = () => {
  edge.x = 0;
  edge.z = 0;
};
document.documentElement.addEventListener('pointerleave', still);
{
  const Q = new Map<number, [number, number]>();
  let mv = 0;
  let d0 = 0;
  let g0: GroundSpot | null = null;
  let btn = -1;
  let x0 = 0;
  let y0 = 0; // btn: mouse button held down, pressed at x0, y0
  const pan = (x: number, y: number) => {
    if (!g0) return;
    app.shake = 0;
    look();
    const q = atHeight(x, y, g0.y);
    if (q) {
      cam.x += g0.x - q.x;
      cam.z += g0.z - q.z;
      look();
    }
  };
  const mouse = (e: PointerEvent) => {
    const x = e.offsetX;
    const y = e.offsetY;
    app.ptr = [x, y];
    if (!isFieldInUse()) {
      btn = -1;
      app.box = null;
      return;
    }
    if (e.type === 'pointerdown') {
      wake();
      btn = e.button === 0 && e.ctrlKey ? 2 : e.button;
      x0 = x;
      y0 = y;
      g0 = ground(x, y);
      if (btn === 2) command(x, y);
    } // Ctrl+click is a right click on a Mac
    else if (e.type === 'pointermove') {
      if (btn === 1) pan(x, y);
      if (btn === 0 && !app.aim && (app.box || hyp(x - x0, y - y0) > 6))
        app.box = [x0, y0, clamp(x, 0, vw), clamp(y, 0, vh)];
    } else {
      const b = app.box;
      const up = btn === 0 && e.type === 'pointerup';
      btn = -1;
      app.box = null;
      if (up) {
        if (b) lasso(b);
        else click(x, y);
      }
    }
  };
  ov.addEventListener('pointerdown', (e) => {
    try {
      ov.setPointerCapture(e.pointerId);
    } catch {}
    if (e.pointerType === 'mouse') {
      mouse(e);
      return;
    }
    Q.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (Q.size === 1) {
      mv = 0;
      g0 = ground(e.offsetX, e.offsetY);
    }
    d0 = 0;
  });
  ov.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      mouse(e);
      return;
    }
    const p = Q.get(e.pointerId);
    if (!p) return;
    mv += Math.abs(e.offsetX - p[0]) + Math.abs(e.offsetY - p[1]);
    Q.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (!isFieldInUse()) return;
    if (Q.size === 1) {
      if (mv > 10) pan(e.offsetX, e.offsetY);
    } else {
      const [a, b] = [...Q.values()];
      const d = hyp(a[0] - b[0], a[1] - b[1]);
      if (d0) cam.h *= d0 / d;
      d0 = d;
      mv = 99;
      g0 = null;
    }
  });
  const up = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      mouse(e);
      return;
    }
    if (Q.delete(e.pointerId) && !Q.size && mv <= 10 && e.type === 'pointerup')
      tap(e.offsetX, e.offsetY);
    d0 = 0;
  };
  ov.addEventListener('pointerup', up);
  ov.addEventListener('pointercancel', up);
  ov.addEventListener('pointerleave', () => {
    app.ptr = null;
  });
  ov.addEventListener('mousedown', (e) => {
    if (e.button === 1) e.preventDefault();
  }); // no autoscroll
  ov.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      cam.h *= e.deltaY > 0 ? 1.1 : 0.91;
    },
    { passive: false },
  );
}

// --- keyboard ---
// W, A, S, D and the arrows move the camera (loop.ts), so no order may use them.
const keys = new Set<string>();
const SQUAD_KEY = new RegExp(`^(?:Digit|Numpad)([1-${C.popMax}])$`);
function openShopByKey() {
  toggleShop();
  if (!app.isShopOpen) return;
  setTimeout(() => {
    const kinds = [...document.querySelectorAll<HTMLElement>('#buy [data-k]')];
    const affordable = kinds.find((kind) => kind.ariaDisabled !== 'true');
    (affordable ?? kinds[0])?.focus();
  });
}
function chooseSupplyByKey() {
  if (app.supplySector >= 0) {
    toggleTruck(app.supplySector);
    return;
  }
  openNearestSupply();
  setTimeout(() => document.getElementById('truck-send')?.focus());
}
function callDropByKey() {
  if (app.supplySector >= 0) {
    callDrop(app.supplySector);
    return;
  }
  openNearestDrop();
  setTimeout(() => document.getElementById('drop-call')?.focus());
}
const isMapKey = (key: string) => Object.hasOwn(KEY_ON_COMMAND_MAP, key);
function sendFromMap() {
  if (app.supplySector >= 0) toggleTruck(app.supplySector);
  else openNearestSupply();
}
function rallyFromMap() {
  if (app.supplySector >= 0) toggleRally(app.supplySector);
  else openNearestSupply();
}
const KEY_ON_COMMAND_MAP: Record<string, () => void> = {
  m: closeCommandMap,
  escape: closeCommandMap,
  t: sendFromMap,
  p: callDropByKey,
  y: recallTruck,
  k: rallyFromMap,
  arrowup: () => stepSector(1),
  arrowdown: () => stepSector(-1),
  ' ': lastAlert,
  l: skipGuide,
};
function buildByKey() {
  if (app.supplySector >= 0) buildGarrison(app.supplySector);
  else buildNearestGarrison();
}
function rallyByKey() {
  if (app.supplySector >= 0) toggleRally(app.supplySector);
  else toggleNearestRally();
}
const KEY: Record<string, () => void> = {
  m: openCommandMap,
  t: chooseSupplyByKey,
  p: callDropByKey,
  y: recallTruck,
  v: buildByKey,
  k: rallyByKey,
  e: aimGo,
  f: stop,
  g: aimGren,
  r: retreat,
  b: openShopByKey,
  q: pickAll,
  l: skipGuide,
  ' ': lastAlert,
  escape() {
    if (app.aim || app.isShopOpen || app.supplySector >= 0 || app.sel.size) back();
    else app.mode = 'pause';
  },
}; // pause() lives in menu.ts, after this module
function pressOnCommandMap(e: KeyboardEvent, key: string) {
  if (e.ctrlKey) {
    if (/^[a-g1-8]$/.test(key)) e.preventDefault();
    return;
  }
  const pressesButton = key === ' ' && !!(e.target as Element).closest?.('button');
  if (e.repeat || pressesButton || !isMapKey(key)) return;
  e.preventDefault();
  KEY_ON_COMMAND_MAP[key]();
}
window.addEventListener('keydown', (e) => {
  if (app.mode !== 'play' || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  const n = +(SQUAD_KEY.exec(e.code)?.[1] ?? 0);
  if (app.isCommandMapOpen) {
    pressOnCommandMap(e, k);
    return;
  }
  const target = keyTargets().find(({ key }) => key === k); // e.code, because Shift+1 types "!"
  if (n) {
    e.preventDefault();
    if (!e.repeat) (e.ctrlKey || e.shiftKey ? save : recall)(n);
    return;
  }
  if (e.ctrlKey) {
    if ('asdefg'.includes(k)) e.preventDefault();
    return;
  } // no save, bookmark or find window over the match
  keys.add(k);
  if (e.repeat) return;
  if (k === ' ') {
    if ((e.target as Element).closest?.('button')) return;
    e.preventDefault();
  } // Space presses a focused button
  if (target) order(target.place, null, app.aim === 'go');
  else if (Object.hasOwn(KEY, k)) KEY[k]();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => {
  keys.clear();
  still();
});

// --- the browser stays out of the match ---
// touch-action in style.css stops zooming by touch. Safari on iOS also needs these: a pinch has its own events, and a double tap opens the text loupe
for (const t of ['gesturestart', 'gesturechange'])
  document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
document.addEventListener(
  'touchstart',
  (e) => {
    if (e.cancelable && !(e.target as Element).closest('button, #menu')) e.preventDefault();
  },
  { passive: false },
); // pointer events still arrive
document.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey) e.preventDefault();
  },
  { passive: false },
); // Ctrl+scroll, or a pinch on a trackpad
// Ctrl+W cannot be blocked and W moves the camera, so ask before a running match is lost
window.addEventListener('beforeunload', (e) => {
  if (app.mode === 'play' && !ui.getState().lost) e.preventDefault();
});

export { edge, keys };
