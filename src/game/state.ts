import { createStore } from 'zustand/vanilla';
import type { Diff, Kind, Match, Pos } from '../sim.ts';

const store = { get<V>(k: string): V | null { try { return JSON.parse(localStorage.getItem('wow.' + k)!); } catch { return null; } }, set(k: string, v: unknown) { try { localStorage.setItem('wow.' + k, JSON.stringify(v)); } catch {} } };
type Mode = 'menu' | 'play' | 'pause' | 'over';
type Tier = 'low' | 'mid' | 'high';
type Aim = '' | 'gren' | 'go'; // the next click throws a grenade, or gives an attack-move
type Txt = string | [mouse: string, touch: string]; // instructions differ: a mouse clicks, a finger taps

// --- what the React UI shows ---
// gren: null when no infantry is selected, 0 ready, otherwise seconds to wait. able: selected squads that take orders. keys: number keys that select this squad. prog: progress of the squad being built, 0-1
interface HudView {
  tick: number[]; own: number[]; sup: number; inc: number; cards: ({ id: number; k: Kind; hp: number; on: boolean; keys: string } | null)[];
  buy: { k: Kind; n: number; why: string; prog: number | null; pulse: boolean }[]; units: number; sel: number; able: number; aim: Aim; gren: number | null;
}
interface End { win: boolean; diff: Diff; t: number; kill: number; lost: number; cap: number }
interface Ui {
  mode: Mode; diff: Diff; muted: boolean; sfx: boolean; amb: boolean; mus: boolean; gset: Tier | 'auto'; tier: Tier; fps: number; touch: boolean;
  lost: boolean; hud: HudView | null; msgs: { id: number; t: string }[]; guide: { t: Txt; skip: boolean } | null; end: End | null;
}
const savedDiff = store.get<Diff | 'mudah' | 'sulit'>('diff'); // older versions stored Indonesian keys
const ui = createStore<Ui>(() => ({
  mode: 'menu', diff: savedDiff === 'mudah' ? 'easy' : savedDiff === 'sulit' ? 'hard' : savedDiff || 'easy', muted: !!store.get('mute'), sfx: store.get('sfx') ?? true, amb: store.get('amb') ?? true, mus: store.get('mus') ?? true, gset: store.get('gfx') || 'auto', tier: 'mid', fps: 0, touch: matchMedia('(pointer:coarse)').matches,
  lost: false, hud: null, msgs: [], guide: null, end: null,
}));

// --- state shared between modules ---
// ES modules cannot reassign an imported variable, so everything goes through this object.
// The LIVE fields live in the `ui` store: assigning app.mode updates React right away
const LIVE = ['mode', 'diff', 'muted', 'sfx', 'amb', 'mus', 'gset', 'tier', 'fps', 'touch'] as const;
interface App extends Pick<Ui, typeof LIVE[number]> {
  // slots: squad id per card, 0 when free. groups: squad ids per number key. box: the selection box being drawn. alert: place of the last message
  G: Match; sel: Set<number>; aim: Aim; slots: number[]; groups: number[][]; box: [number, number, number, number] | null; alert: Pos | null; step: number; stepT: number; tips: Set<string>; tipEnd: number;
  acc: number; last: number; shake: number; qual: number; slow: number; warm: number;
}
const app = {
  G: null!, sel: new Set(), aim: '', slots: [], groups: [], box: null, alert: null,
  step: -1, stepT: 0, tips: new Set(), tipEnd: 0, // guide
  acc: 0, last: 0, shake: 0, qual: 1, slow: 1 / 50, warm: 0, // main loop
} as unknown as App;
for (const k of LIVE) Object.defineProperty(app, k, { get: () => ui.getState()[k], set: v => ui.setState({ [k]: v }) });

export { app, store, ui };
export type { End, HudView, Mode, Tier, Txt };
