import { Fragment } from 'react';
import { useStore } from 'zustand';
import type { Kind } from '../../sim.ts';
import { open } from '../../game/menu.ts';
import { C } from '../../game/core.ts';
import { ui } from '../../game/state.ts';
import { Icon } from '../Icon.tsx';
import { ON_PAPER, Sheet } from './kit.tsx';
import { GOAL } from './Pause.tsx';

const UNITS: [Kind, string][] = [
  ['mg', 'Senapan mesin menahan infanteri yang maju dari depan.'],
  ['inf', 'Infanteri merebut titik dan menyerang dari samping.'],
  ['tank', 'Tank melibas senapan mesin, tapi pelat belakangnya tipis.'],
];
const KEYS = [
  ['Klik, tarik', 'Pilih regu'],
  ['Klik kanan', 'Bergerak, serang'],
  ['E, lalu klik', 'Serbu'],
  ['F', 'Berhenti'],
  ['G, lalu klik', 'Granat'],
  ['R', 'Mundur'],
  ['Z X C', 'Ke titik garis depan'],
  ['Q', 'Pilih semua'],
  ['B', 'Beli regu'],
  ['M', 'Peta komando'],
  ['T', 'Pilih sektor, kirim truk'],
  ['Y', 'Tarik truk'],
  ['P', 'Pilih sektor, panggil Droping'],
  ['V', 'Bangun garnisun'],
  ['K', 'Pasang titik kumpul'],
  [`1–${C.popMax}`, 'Regu atau grup'],
  [`Shift+1–${C.popMax}`, 'Simpan grup'],
  ['Spasi', 'Ke kabar terakhir'],
  ['L', 'Lewati panduan'],
  ['WASD, tepi layar', 'Gerakkan kamera'],
];

function Manual() {
  const touch = useStore(ui, (state) => state.touch);
  const battleMode = useStore(ui, (state) => state.battleMode);
  return (
    <Sheet title="Cara main">
      <p className="text-[17px]/[1.35] font-semibold">{GOAL[battleMode]}</p>
      <p className="mt-1.5">
        Hanya sektor di garis depan yang bisa direbut. Kuasai semua titiknya supaya sektor itu
        jatuh. Truk mengantar peti ke sektormu, lalu infanteri membangun garnisun darinya. Kalau
        jalannya terputus, panggil Droping: peti jatuh dari pesawat, juga ke sektor garis depan.
        Jadikan garnisun itu titik kumpul supaya regu baru tiba di sana. Regu yang mundur pulih di
        garnisun terbuka atau markas yang terdekat.
      </p>
      <div className="my-3 grid gap-2 short:my-2 short:gap-1">
        {UNITS.map(([kind, text]) => (
          <p key={kind} className="grid grid-cols-[30px_1fr] items-center gap-3">
            <Icon k={kind} className="size-[30px] text-mine" />
            {text}
          </p>
        ))}
      </div>
      <div className="border-t border-dashed border-print/40 pt-3">
        {touch ? (
          <p>
            Ketuk regu, lalu ketuk tempat yang dituju atau musuh yang mau diserang. Tekan Serbu dulu
            supaya regumu melawan musuh yang ditemui di jalan. Tahan kartu regu untuk memilih
            beberapa regu. Ketuk Beli di kartu kosong untuk menambah regu. Geser layar atau ketuk
            sektor di peta untuk memindahkan kamera dan mengirim truk. Ketuk jam untuk membuka Peta
            komando. Cubit untuk zoom.
          </p>
        ) : (
          <dl
            id="keys"
            className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[15px]/[1.4] sm:grid-cols-[auto_1fr_auto_1fr]"
          >
            {KEYS.map(([key, use]) => (
              <Fragment key={key}>
                <dt className="font-bold whitespace-nowrap">{key}</dt>
                <dd className="text-pale">{use}</dd>
              </Fragment>
            ))}
          </dl>
        )}
      </div>
      <button
        type="button"
        id="b2"
        data-first
        className={`${ON_PAPER} mt-4 w-full`}
        onClick={() => open('root')}
      >
        Kembali
      </button>
    </Sheet>
  );
}

export { Manual };
