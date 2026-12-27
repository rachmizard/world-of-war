import * as T from 'three';
import { CFG, Sim } from '../sim.ts';
import type { Diff, Kind, Match } from '../sim.ts';

const $ = <E extends HTMLElement = HTMLElement>(i: string) => document.getElementById(i) as E, C = CFG, U = C.U, SC = ['#4aa8ff', '#ff5b3a'], KS: Kind[] = ['inf', 'mg', 'tank'];
const store = { get<V>(k: string): V | null { try { return JSON.parse(localStorage.getItem('wow.' + k)!); } catch { return null; } }, set(k: string, v: unknown) { try { localStorage.setItem('wow.' + k, JSON.stringify(v)); } catch {} } };
const hyp = Math.hypot, TAU = Math.PI * 2, lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = Sim.clamp, wrap = Sim.wrap;
let seedR = 7; const rr = () => { const v = Math.sin(seedR++ * 127.1) * 43758.5453; return v - Math.floor(v); };
// State bersama antar modul. Modul ES tidak bisa mengisi ulang variabel hasil import, jadi semuanya lewat objek ini
type Mode = 'menu' | 'play' | 'pause' | 'over';
type Tier = 'low' | 'mid' | 'high';
interface App {
  G: Match; mode: Mode; sel: Set<number>; aim: boolean; diff: Diff; muted: boolean; gset: Tier | 'auto';
  step: number; stepT: number; tips: Set<string>; tipEnd: number;
  acc: number; last: number; raf: number; shake: number; qual: number; slow: number; fps: number; warm: number;
}
const app: App = {
  G: null!, mode: 'menu', sel: new Set(), aim: false, diff: store.get('diff') || 'mudah', muted: !!store.get('mute'), gset: store.get('gfx') || 'auto',
  step: -1, stepT: 0, tips: new Set(), tipEnd: 0, // panduan
  acc: 0, last: 0, raf: 0, shake: 0, qual: 1, slow: 1 / 50, fps: 0, warm: 0, // putaran utama
};

let ren: T.WebGLRenderer; try { ren = new T.WebGLRenderer({ canvas: $<HTMLCanvasElement>('gl'), antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch (e) { $('b1').textContent = 'Browser ini tidak mendukung WebGL.'; throw e; }
const scene = new T.Scene(), cam3 = new T.PerspectiveCamera(50, 1, 4, 430), cam = { x: 0, z: 20, h: 44 }; ren.autoClear = true; ren.outputEncoding = T.LinearEncoding; ren.toneMapping = T.NoToneMapping;
if (!ren.capabilities.isWebGL2) { $('b1').textContent = 'Grafis ini butuh WebGL 2. Coba browser lain.'; throw new Error('webgl2'); }
const sun = new T.DirectionalLight(new T.Color(1, .8, .56), 3.1); sun.castShadow = true; scene.add(sun, sun.target); sun.shadow.bias = -.0004; Object.assign(sun.shadow.camera, { near: 10, far: 170 }); ren.shadowMap.enabled = true; ren.shadowMap.type = T.BasicShadowMap;
const AUTO = matchMedia('(pointer:coarse)').matches || Math.min(screen.width, screen.height) < 700 ? 'mid' : 'high' as Tier;
const V = new T.Vector3(); // vektor sementara, isinya berubah tiap dipakai

export { clamp, lerp, hyp, TAU, ren, scene, store, AUTO, C, rr, U, sun, cam3, V, cam, $, wrap, SC, KS, app };
export type { Mode, Tier };
