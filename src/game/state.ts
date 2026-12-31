import { createStore } from 'zustand/vanilla';
import type {
  BuildBlock,
  Diff,
  DropBlock,
  FrontMark,
  Kind,
  Match,
  Pos,
  TruckState,
} from '../sim.ts';
import { FIRST_BATTLE_MODE, fixedTeam, isBattleMode } from './operations.ts';
import type { BattleMode, Team } from './operations.ts';
import type { GuideTarget, Lesson } from './lessons.ts';

const store = {
  get<V>(k: string): V | null {
    try {
      return JSON.parse(localStorage.getItem(`wow.${k}`)!);
    } catch {
      return null;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem(`wow.${k}`, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  },
  remove(k: string) {
    try {
      localStorage.removeItem(`wow.${k}`);
    } catch {}
  },
};
type Mode = 'menu' | 'play' | 'pause' | 'over';
type Screen =
  'title' | 'root' | 'operation' | 'setup' | 'settings' | 'manual' | 'credits' | 'leave';
type Tier = 'low' | 'mid' | 'high';
type Aim = '' | 'gren' | 'go'; // the next click throws a grenade, or gives an attack-move
type Txt = string | [mouse: string, touch: string]; // instructions differ: a mouse clicks, a finger taps

// --- what the React UI shows ---
type Stat = 'back' | 'pin' | 'prone' | 'setup' | 'fight' | 'move' | 'ready';
// A squad on the field, or one still being built: q is its place in the queue, left the seconds until it arrives
interface Card {
  id: number;
  k: Kind;
  hp: number;
  on: boolean;
  keys: string;
  st: Stat;
}
interface Queued {
  q: number;
  k: Kind;
  left: number;
  prog: number;
}
type MessageIcon = Kind | 'truck' | 'crate' | 'drop' | 'garrison' | 'nest' | 'i-flag';
interface Msg {
  id: number;
  t: string;
  bad: boolean;
  k?: MessageIcon;
} // bad: a loss, shown larger and in red. k: the squad it is about
// A squad under fire out of view. The tag sits at that edge of the battlefield, `at` pixels along it
interface Danger {
  k: Kind | 'truck';
  n: number;
  edge: 'l' | 'r' | 't' | 'b';
  at: number;
}
// gren: null when no infantry is selected, 0 ready, otherwise seconds to wait. able: selected squads that take orders. keys: number keys that select this squad. prog: 0-1
interface StrongpointView {
  own: number;
  by: number;
  p: number;
}
interface TruckView {
  st: TruckState;
  sector: number;
  isWaiting: boolean;
  replacedIn: number;
}
interface GarrisonView {
  isLocked: boolean;
  isRaided: boolean;
  isRally: boolean;
}
interface DropView {
  side: number;
  secondsLeft: number;
}
interface SectorView {
  own: number;
  hasCrate: boolean;
  built: number;
  hasBuilder: boolean;
  garrison: GarrisonView | null;
  buildBlock: BuildBlock['why'] | null;
  isCrateForMe: boolean;
  drop: DropView | null;
  dropBlock: DropBlock | null;
  isCrateContested: boolean;
  touchesFront: boolean;
  isFrontLineNorth: boolean;
  opensIn: number;
  strongpoints: StrongpointView[];
}
type MarkKind =
  | Kind
  | 'truck'
  | 'crate'
  | 'drop'
  | 'garrison'
  | 'garrison-locked'
  | 'nest'
  | 'i-house'
  | 'strongpoint';
interface MapMark extends Pos {
  id: string;
  kind: MarkKind;
  own: number;
  number?: number;
  isSelected?: boolean;
  isUnderFire?: boolean;
  isRally?: boolean;
  capture?: { by: number; share: number };
}
interface CommandMapView {
  marks: MapMark[];
  truckRoute: Pos[];
  frontLines: number[];
  isSlowed: boolean;
}
interface HudView {
  commandMap: CommandMapView | null;
  secondsLeft: number;
  secondsToPrepare: number;
  isEnding: boolean;
  goal: string | null;
  sectors: SectorView[];
  sup: number;
  inc: number;
  cards: (Card | Queued | null)[];
  buy: { k: Kind; why: string }[];
  isShopOpen: boolean;
  isArmyFull: boolean;
  units: number;
  sel: number;
  able: number;
  aim: Aim;
  gren: number | null;
  danger: Danger | null;
  truck: TruckView;
  supplySector: number;
  arrivesAtHeadquarters: boolean;
}
type Outcome = 'win' | 'loss' | 'draw';
interface End {
  battleMode: BattleMode;
  outcome: Outcome;
  secondsLeft: number;
  held: [mine: number, enemy: number];
  diff: Diff;
  t: number;
  kill: number;
  lost: number;
  cap: number;
  front: FrontMark[];
}
interface Ui {
  mode: Mode;
  screen: Screen;
  battleMode: BattleMode;
  team: Team;
  guided: boolean;
  edgeScroll: boolean;
  cameraSpeed: number;
  diff: Diff;
  muted: boolean;
  sfx: number;
  amb: number;
  mus: number;
  gset: Tier | 'auto';
  tier: Tier;
  fps: number;
  touch: boolean;
  lost: boolean;
  hud: HudView | null;
  msgs: Msg[];
  guide: { t: Txt; tip?: boolean; target?: GuideTarget } | null;
  end: End | null;
  savedAt: number | null;
  saveDropped: boolean;
}
const savedDiff = store.get<Diff | 'mudah' | 'sulit'>('diff'); // older versions stored Indonesian keys
const startDiff = (): Diff => {
  if (savedDiff === 'mudah') return 'easy';
  if (savedDiff === 'sulit') return 'hard';
  return savedDiff || 'easy';
};
const savedBattleMode = store.get('battleMode');
const startMode = isBattleMode(savedBattleMode) ? savedBattleMode : FIRST_BATTLE_MODE;
const chosenTeam = (): Team => (store.get('team') === 'germany' ? 'germany' : 'america');
const savedLevel = (k: string) => Number(store.get<number | boolean>(k) ?? 1);
const ui = createStore<Ui>(() => ({
  mode: 'menu',
  screen: 'title',
  battleMode: startMode,
  team: fixedTeam(startMode) ?? chosenTeam(),
  guided: store.get('guided') ?? true,
  edgeScroll: store.get('edgeScroll') ?? true,
  cameraSpeed: store.get('cameraSpeed') ?? 1,
  diff: startDiff(),
  muted: !!store.get('mute'),
  sfx: savedLevel('sfx'),
  amb: savedLevel('amb'),
  mus: savedLevel('mus'),
  gset: store.get('gfx') || 'auto',
  tier: 'mid',
  fps: 0,
  touch: matchMedia('(pointer:coarse)').matches,
  lost: false,
  hud: null,
  msgs: [],
  guide: null,
  end: null,
  savedAt: null,
  saveDropped: false,
}));

// --- state shared between modules ---
// ES modules cannot reassign an imported variable, so everything goes through this object.
// The LIVE fields live in the `ui` store: assigning app.mode updates React right away
const LIVE = [
  'mode',
  'team',
  'edgeScroll',
  'cameraSpeed',
  'diff',
  'muted',
  'sfx',
  'amb',
  'mus',
  'gset',
  'tier',
  'fps',
  'touch',
] as const;
interface App extends Pick<Ui, (typeof LIVE)[number]> {
  // slots: squad id per card, 0 when free. groups: squad ids per number key. box: the selection box being drawn. alert: place of the last message. ptr: the mouse over the battlefield
  // team: change it with setTeam() in world.ts, which also dresses both sides and turns the scenery
  G: Match;
  sel: Set<number>;
  aim: Aim;
  isShopOpen: boolean;
  isCommandMapOpen: boolean;
  supplySector: number;
  slots: number[];
  groups: number[][];
  box: [number, number, number, number] | null;
  alert: Pos | null;
  ptr: [number, number] | null;
  step: number;
  learned: Set<Lesson>;
  tips: Set<string>;
  tipEnd: number;
  acc: number;
  last: number;
  shake: number;
  qual: number;
}
const app = {
  G: null!,
  sel: new Set(),
  aim: '',
  isShopOpen: false,
  isCommandMapOpen: false,
  supplySector: -1,
  slots: [],
  groups: [],
  box: null,
  alert: null,
  ptr: null,
  step: -1,
  learned: new Set(),
  tips: new Set(),
  tipEnd: 0, // guide
  acc: 0,
  last: 0,
  shake: 0,
  qual: 1,
} as unknown as App;
for (const k of LIVE)
  Object.defineProperty(app, k, {
    get: () => ui.getState()[k],
    set: (v) => ui.setState({ [k]: v }),
  });

export { app, chosenTeam, store, ui };
export type {
  Card,
  CommandMapView,
  Danger,
  End,
  DropView,
  GarrisonView,
  HudView,
  MapMark,
  MessageIcon,
  Mode,
  Msg,
  Outcome,
  Queued,
  Screen,
  SectorView,
  Stat,
  StrongpointView,
  Team,
  Tier,
  TruckView,
  Txt,
};
