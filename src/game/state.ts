import { createStore } from 'zustand/vanilla';
import type { Diff, Kind, Match } from '../sim.ts';

const store = { get<V>(k: string): V | null { try { return JSON.parse(localStorage.getItem('wow.' + k)!); } catch { return null; } }, set(k: string, v: unknown) { try { localStorage.setItem('wow.' + k, JSON.stringify(v)); } catch {} } };
type Mode = 'menu' | 'play' | 'pause' | 'over';
type Tier = 'low' | 'mid' | 'high';

// --- yang tampil di UI React ---
// gren: null tanpa infanteri terpilih, 0 siap, selain itu detik tunggu. prog: kemajuan regu yang sedang dibuat, 0-1
interface HudView {
  tick: number[]; own: number[]; sup: number; inc: number; cards: { id: number; k: Kind; hp: number; on: boolean }[];
  buy: { k: Kind; n: number; why: string; prog: number | null; pulse: boolean }[]; units: number; sel: number; aim: boolean; gren: number | null;
}
interface End { win: boolean; diff: Diff; t: number; kill: number; lost: number; cap: number }
interface Ui {
  mode: Mode; diff: Diff; muted: boolean; gset: Tier | 'auto'; tier: Tier; fps: number;
  lost: boolean; hud: HudView | null; msgs: { id: number; t: string }[]; guide: { t: string; skip: boolean } | null; end: End | null;
}
const ui = createStore<Ui>(() => ({
  mode: 'menu', diff: store.get('diff') || 'mudah', muted: !!store.get('mute'), gset: store.get('gfx') || 'auto', tier: 'mid', fps: 0,
  lost: false, hud: null, msgs: [], guide: null, end: null,
}));

// --- state bersama antar modul ---
// Modul ES tidak bisa mengisi ulang variabel hasil import, jadi semuanya lewat objek ini.
// Enam kolom pertama tersimpan di store `ui`: mengisi app.mode langsung memperbarui React
const LIVE = ['mode', 'diff', 'muted', 'gset', 'tier', 'fps'] as const;
interface App extends Pick<Ui, typeof LIVE[number]> {
  G: Match; sel: Set<number>; aim: boolean; step: number; stepT: number; tips: Set<string>; tipEnd: number;
  acc: number; last: number; raf: number; shake: number; qual: number; slow: number; warm: number;
}
const app = {
  G: null!, sel: new Set(), aim: false,
  step: -1, stepT: 0, tips: new Set(), tipEnd: 0, // panduan
  acc: 0, last: 0, raf: 0, shake: 0, qual: 1, slow: 1 / 50, warm: 0, // putaran utama
} as unknown as App;
for (const k of LIVE) Object.defineProperty(app, k, { get: () => ui.getState()[k], set: v => ui.setState({ [k]: v }) });

export { app, store, ui };
export type { End, HudView, Mode, Tier };
