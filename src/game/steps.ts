import { Sim } from '../sim.ts';
import { C, hyp } from './core.ts';
import { app } from './state.ts';
import type { Kind, Pos, Unit } from '../sim.ts';

// --- guide and tips ---
const mine = (k?: Kind) => app.G.units.filter(u => !u.s && (!k || u.k === k)), nearP = (u: Unit, i: number, r = 7) => Sim.D(u, C.points[i]) < r, toP = (u: Unit, i: number) => nearP(u, i) || u.path.length && hyp(u.path.at(-1)![0] - C.points[i].x, u.path.at(-1)![1] - C.points[i].z) < 7;
// at: the place the arrow points to, el: the buy button that blinks, ok: condition to continue, time: continue after this many seconds
interface Step { t: string; at?: () => Pos | undefined; el?: Kind; ok?: () => unknown; time?: number; go?: number }
const STEP: Step[] = [
  { t: 'Ketuk regu infanterimu.', at: () => mine('inf')[0], ok: () => mine('inf').some(u => app.sel.has(u.id)) },
  { t: 'Sekarang ketuk titik A. Geser layar kalau belum terlihat.', at: () => C.points[0], ok: () => mine('inf').some(u => toP(u, 0)) },
  { t: 'Regu otomatis berlindung di karung pasir. Tunggu bendera A jadi biru.', ok: () => app.G.pt[0].own === 0 },
  { t: 'Kamu butuh penahan. Beli Senapan mesin di bawah.', el: 'mg', ok: () => mine('mg').length || app.G.sd[0].q.some(q => q.k === 'mg') },
  { t: 'Senapan mesin datang di markas. Pilih, lalu kirim ke titik B.', at: () => mine('mg').some(u => app.sel.has(u.id)) ? C.points[1] : mine('mg')[0], ok: () => mine('mg').some(u => toP(u, 1)) },
  { t: 'Kipas biru adalah arah tembaknya. Ia butuh 2,5 detik untuk siap.', ok: () => mine('mg').some(u => u.set >= 1 && nearP(u, 1)) },
  { t: 'Musuh bergerak! Kuasai 2 dari 3 titik sampai poin merah habis.', time: 9, go: 1 },
];

export { STEP, mine };
