import { Sim } from '../sim.ts';
import { field, hyp } from './core.ts';
import { app } from './state.ts';
import type { Txt } from './state.ts';
import type { Kind, Pos, Unit } from '../sim.ts';

// --- guide and tips ---
const mine = (k?: Kind) => app.G.units.filter((u) => !u.s && (!k || u.k === k));
const ARRIVED_METRES = 7;
const isAt = (u: Unit, place: Pos) => Sim.D(u, place) < ARRIVED_METRES;
const isSentTo = (u: Unit, place: Pos) => {
  const end = u.path.at(-1);
  return isAt(u, place) || (!!end && hyp(end[0] - place.x, end[1] - place.z) < ARRIVED_METRES);
};
// at: the place the arrow points to, el: the buy button that blinks, ok: condition to continue, time: continue after this many seconds
interface Step {
  t: Txt;
  at?: () => Pos | undefined;
  el?: Kind;
  ok?: () => unknown;
  time?: number;
  go?: number;
}
const middleSector = (field.sectors.length - 1) / 2;
const firstIndex = field.strongpoints.findIndex(({ sector }) => sector === middleSector);
const [firstPlace, secondPlace] = field.strongpoints.slice(firstIndex);
const STEP: Step[] = [
  {
    t: ['Klik regu infanterimu.', 'Ketuk regu infanterimu.'],
    at: () => mine('inf')[0],
    ok: () => mine('inf').some((u) => app.sel.has(u.id)),
  },
  {
    t: [
      'Klik kanan titik yang ditunjuk panah untuk mengirim mereka ke sana. Kalau belum kelihatan, geser kamera dengan tombol W, A, S, D.',
      'Ketuk titik yang ditunjuk panah untuk mengirim mereka ke sana. Kalau belum kelihatan, geser layarnya.',
    ],
    at: () => firstPlace,
    ok: () => mine('inf').some((u) => isSentTo(u, firstPlace)),
  },
  {
    t: 'Regumu akan berlindung sendiri di balik karung pasir. Tunggu sampai benderanya jadi biru.',
    ok: () => app.G.pt[firstIndex].own === 0,
  },
  {
    t: 'Titik itu tetap milikmu walau regumu pergi. Sekarang beli Senapan mesin di bawah.',
    el: 'mg',
    ok: () => mine('mg').length || app.G.sd[0].q.some((q) => q.k === 'mg'),
  },
  {
    t: 'Senapan mesinmu segera tiba di markas. Pilih, lalu kirim ke titik di sebelahnya.',
    at: () => (mine('mg').some((u) => app.sel.has(u.id)) ? secondPlace : mine('mg')[0]),
    ok: () => mine('mg').some((u) => isSentTo(u, secondPlace)),
  },
  {
    t: 'Kipas biru menunjukkan arah tembaknya. Setelah sampai, tunggu 2,5 detik sampai senapannya siap.',
    ok: () => mine('mg').some((u) => u.set >= 1 && isAt(u, secondPlace)),
  },
  {
    t: 'Musuh mulai menyerang. Rebut semua titik di sektor ini supaya sektornya jadi milikmu, lalu maju ke sektor berikutnya.',
    time: 12,
    go: 1,
  },
];

export { STEP, mine };
