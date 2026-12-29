import { Sim } from '../sim.ts';
import { field, hyp } from './core.ts';
import { app } from './state.ts';
import type { Txt } from './state.ts';
import type { Kind, Pos, Unit } from '../sim.ts';

// --- guide and tips ---
const mine = (k?: Kind) => app.G.units.filter((u) => !u.s && (!k || u.k === k));
const nearP = (u: Unit, i: number, r = 7) => Sim.D(u, field.points[i]) < r;
const toP = (u: Unit, i: number) =>
  nearP(u, i) ||
  (u.path.length &&
    hyp(u.path.at(-1)![0] - field.points[i].x, u.path.at(-1)![1] - field.points[i].z) < 7);
// at: the place the arrow points to, el: the buy button that blinks, ok: condition to continue, time: continue after this many seconds
interface Step {
  t: Txt;
  at?: () => Pos | undefined;
  el?: Kind;
  ok?: () => unknown;
  time?: number;
  go?: number;
}
const [firstPoint, secondPoint] = field.points;
const majority = Math.floor(field.points.length / 2) + 1;
const STEP: Step[] = [
  {
    t: ['Klik regu infanterimu.', 'Ketuk regu infanterimu.'],
    at: () => mine('inf')[0],
    ok: () => mine('inf').some((u) => app.sel.has(u.id)),
  },
  {
    t: [
      `Klik kanan titik ${firstPoint.n} untuk mengirim mereka ke sana. Kalau belum kelihatan, geser kamera dengan tombol W, A, S, D.`,
      `Ketuk titik ${firstPoint.n} untuk mengirim mereka ke sana. Kalau belum kelihatan, geser layarnya.`,
    ],
    at: () => firstPoint,
    ok: () => mine('inf').some((u) => toP(u, 0)),
  },
  {
    t: `Regumu akan berlindung sendiri di balik karung pasir. Tunggu sampai bendera ${firstPoint.n} jadi biru.`,
    ok: () => app.G.pt[0].own === 0,
  },
  {
    t: `Beli Senapan mesin di bawah untuk menjaga titik ${secondPoint.n}.`,
    el: 'mg',
    ok: () => mine('mg').length || app.G.sd[0].q.some((q) => q.k === 'mg'),
  },
  {
    t: `Senapan mesinmu segera tiba di markas. Pilih, lalu kirim ke titik ${secondPoint.n}.`,
    at: () => (mine('mg').some((u) => app.sel.has(u.id)) ? secondPoint : mine('mg')[0]),
    ok: () => mine('mg').some((u) => toP(u, 1)),
  },
  {
    t: 'Kipas biru menunjukkan arah tembaknya. Setelah sampai, tunggu 2,5 detik sampai senapannya siap.',
    ok: () => mine('mg').some((u) => u.set >= 1 && nearP(u, 1)),
  },
  {
    t: `Musuh mulai menyerang. Kuasai minimal ${majority} dari ${field.points.length} titik sampai poin merah habis.`,
    time: 9,
    go: 1,
  },
];

export { STEP, mine };
