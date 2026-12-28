import { Fragment, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import type { Diff, Kind } from '../sim.ts';
import { C } from '../game/core.ts';
import { ui } from '../game/state.ts';
import type { End, Tier } from '../game/state.ts';
import { QS } from '../game/materials.ts';
import { begin, demo, resume, setDiff, setGfx, setSnd } from '../game/menu.ts';
import { Cap } from './Cap.tsx';
import { Icon } from './Icon.tsx';

const GO = 'border-go bg-go text-go-ink';
const PICK = 'aria-pressed:bg-ink aria-pressed:text-[#20260f]';
const mmss = (t: number) => `${(t / 60) | 0}:${String((t % 60) | 0).padStart(2, '0')}`;

function Difficulty() {
  const diff = useStore(ui, (s) => s.diff);
  return (
    <div id="dif" className="grid grid-cols-3 gap-1.5">
      {(Object.keys(C.diff) as Diff[]).map((k) => (
        <button
          type="button"
          key={k}
          className={PICK}
          aria-pressed={k === diff}
          onClick={() => setDiff(k)}
        >
          {C.diff[k].n}
        </button>
      ))}
    </div>
  );
}
function Graphics() {
  const gset = useStore(ui, (s) => s.gset);
  const tier = useStore(ui, (s) => s.tier);
  const fps = useStore(ui, (s) => s.fps);
  return (
    <div id="gq" className="grid gap-1 text-[15px] text-mute">
      <span id="gl0">
        {`Grafis${gset === 'auto' ? `: ${QS[tier].n}` : ''}${fps ? `, ${fps} fps` : ''}`}
      </span>
      <div id="gb" className="grid grid-cols-4 gap-1.5">
        {(['auto', ...Object.keys(QS)] as ('auto' | Tier)[]).map((k) => (
          <button
            type="button"
            key={k}
            className={`px-0.5 text-[15px] ${PICK}`}
            aria-pressed={k === gset}
            onClick={() => setGfx(k)}
          >
            {k === 'auto' ? 'Otomatis' : QS[k].n}
          </button>
        ))}
      </div>
    </div>
  );
}
const SND = [
  ['sfx', 'Efek'],
  ['amb', 'Suasana'],
  ['mus', 'Musik'],
] as const;
function Sound() {
  const s = useStore(ui);
  // The label shares the row with the buttons: the menu must fit a phone held sideways
  return (
    <div
      id="sq"
      role="group"
      aria-labelledby="sl0"
      className="grid grid-cols-4 items-center gap-1.5 text-[15px]/[1.2] text-mute"
    >
      <span id="sl0">{`Suara${s.muted ? ': mati' : ''}`}</span>
      {SND.map(([k, n]) => (
        <button
          type="button"
          key={k}
          className={`px-0.5 text-[15px] ${PICK}`}
          aria-pressed={!s.muted && s[k]}
          onClick={() => setSnd(k)}
        >
          {n}
        </button>
      ))}
    </div>
  );
}
function Goal() {
  return <p>Kuasai lebih banyak titik daripada musuh sampai poin merah habis.</p>;
}
function Hint({ k, t }: { k: Kind; t: string }) {
  return (
    <p className="grid grid-cols-[30px_1fr] items-center gap-2.5">
      <Icon k={k} className="size-[26px] text-blue-pale" />
      <span>{t}</span>
    </p>
  );
}
function Fig({ n, t }: { n: number; t: string }) {
  return (
    <div className="rounded-lg bg-panel px-2.5 py-2 text-[14px]/[1.2]">
      <b className="block text-[26px] font-bold">{n}</b>
      {t}
    </div>
  );
}
// ask: a question, so no settings, and the first button is the destructive one. hold: ignore taps for a moment
interface Page {
  title: string;
  sub?: string;
  body: ReactNode;
  diff?: boolean;
  ask?: boolean;
  hold?: boolean;
  go: [ReactNode, () => void];
  alt: [string, () => void];
}
const MAIN: Page = {
  title: 'World of War',
  sub: 'Vierville-sur-Mer, 6 Juni 1944',
  diff: true,
  go: ['Mulai dengan panduan', () => begin(true)],
  alt: ['Main tanpa panduan', () => begin(false)],
  body: (
    <div id="tri" className="grid gap-2">
      <Goal />
      <Hint k="mg" t="Senapan mesin menahan infanteri yang maju dari depan." />
      <Hint k="inf" t="Infanteri merebut titik dan menyerang dari samping." />
      <Hint k="tank" t="Tank melibas senapan mesin, tapi pelat belakangnya tipis." />
    </div>
  ),
};
const KEYS = [
  ['Klik, tarik', 'Pilih regu'],
  ['Klik kanan', 'Bergerak, serang'],
  ['E, lalu klik', 'Serbu'],
  ['F', 'Berhenti'],
  ['G, lalu klik', 'Granat'],
  ['R', 'Mundur'],
  ['Z X C', 'Kirim ke titik A B C'],
  ['Q', 'Pilih semua'],
  ['1–6', 'Regu atau grup'],
  ['Shift+1–6', 'Simpan grup'],
  ['Spasi', 'Ke kabar terakhir'],
  ['WASD, tepi layar', 'Gerakkan kamera'],
];
function Keys() {
  return (
    <dl
      id="keys"
      className="grid grid-cols-[auto_1fr] gap-x-3 text-[15px]/[1.35] sm:grid-cols-[auto_1fr_auto_1fr]"
    >
      {KEYS.map(([k, t]) => (
        <Fragment key={k}>
          <dt className="font-bold">{k}</dt>
          <dd className="text-mute">{t}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
const PAUSE = (leave: () => void, touch: boolean): Page => ({
  title: 'Jeda',
  go: [
    <>
      Lanjut
      <Cap k="Esc" />
    </>,
    resume,
  ],
  alt: ['Keluar ke menu', leave],
  body: (
    <div className="grid gap-2">
      <Goal />
      {touch ? (
        <p>
          Ketuk regu, lalu ketuk tempat yang dituju atau musuh yang mau diserang. Tekan Serbu dulu
          supaya regumu melawan musuh yang ditemui di jalan. Tahan kartu regu untuk memilih beberapa
          regu. Geser layar untuk memindahkan kamera. Cubit untuk zoom.
        </p>
      ) : (
        <Keys />
      )}
    </div>
  ),
});
// Cancel sits where the exit button was, so a double tap does not leave
const LEAVE = (stay: () => void): Page => ({
  title: 'Keluar?',
  ask: true,
  go: ['Ya, keluar', demo],
  alt: ['Batal', stay],
  body: <p>Pertempuran ini tidak disimpan.</p>,
});
const OVER = (e: End): Page => ({
  title: e.win ? 'Menang' : 'Kalah',
  sub: `Tingkat ${C.diff[e.diff].n}, selesai dalam ${mmss(e.t)}`,
  diff: true,
  hold: true,
  go: ['Main lagi', () => begin(false)],
  alt: ['Ulangi dengan panduan', () => begin(true)],
  body: (
    <div className="grid grid-cols-3 gap-2">
      <Fig n={e.kill} t="regu musuh dikalahkan" />
      <Fig n={e.lost} t="regumu hilang" />
      <Fig n={e.cap} t="titik direbut" />
    </div>
  ),
});
// over: opened on top of a match. It takes the focus, and the HUD behind it is inert (Hud.tsx)
function Shell({
  title,
  sub,
  over,
  hold,
  children,
}: {
  title: string;
  sub?: string;
  over?: boolean;
  hold?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (over) ref.current!.focus();
  }, [over]);
  // The result opens by itself, with its buttons where the player was tapping Buy
  const [held, setHeld] = useState(hold);
  useEffect(() => {
    const t = setTimeout(() => setHeld(false), 1000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div
      id="menu"
      ref={ref}
      {...(over && { role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'mt', tabIndex: -1 })}
      className="absolute inset-0 grid touch-pan-y content-between justify-items-center gap-4 overflow-y-auto bg-[linear-gradient(#1a2112c9,#1a211233_38%,#1a2112c9)] px-4 pt-6 pb-4 outline-none short:grid-cols-[1fr_minmax(0,480px)] short:content-center short:items-center short:gap-6 short:py-2"
    >
      <header className="text-center [text-shadow:0_2px_0_#0008]">
        <h1
          id="mt"
          className="font-stencil text-[length:clamp(44px,13vw,76px)]/[1.05] short:text-[44px]"
        >
          {title}
        </h1>
        <p id="ms">{sub}</p>
      </header>
      <div
        id="box"
        className={`grid w-full max-w-[480px] gap-3 rounded-xl border border-line bg-field p-4 short:gap-2 short:p-3 ${
          held ? 'pointer-events-none' : ''
        }`}
      >
        {children}
      </div>
    </div>
  );
}
function Menu() {
  const [leave, setLeave] = useState(false);
  const mode = useStore(ui, (s) => s.mode);
  const end = useStore(ui, (s) => s.end);
  const lost = useStore(ui, (s) => s.lost);
  const touch = useStore(ui, (s) => s.touch);
  const [seenMode, setSeenMode] = useState(mode);
  if (mode !== seenMode) {
    setSeenMode(mode);
    setLeave(false);
  }
  // Esc goes one step back: from the question to the pause screen, from there to the match
  useEffect(() => {
    if (mode !== 'pause' || lost) return undefined;
    const f = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat) return;
      if (leave) setLeave(false);
      else resume();
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [mode, lost, leave]);
  if (lost)
    return (
      <Shell over title="Grafis terhenti" sub="Muat ulang untuk main lagi dengan grafis Ringan">
        <button type="button" className={GO} id="b1" onClick={() => window.location.reload()}>
          Muat ulang
        </button>
      </Shell>
    );
  let p = MAIN;
  if (mode === 'over' && end) p = OVER(end);
  else if (mode === 'pause' && leave) p = LEAVE(() => setLeave(false));
  else if (mode === 'pause') p = PAUSE(() => setLeave(true), touch);
  return (
    <Shell key={mode} over={mode !== 'menu'} hold={p.hold} title={p.title} sub={p.sub}>
      <div id="mb">{p.body}</div>
      {p.diff && <Difficulty />}
      {!p.ask && (
        <>
          <Sound />
          <Graphics />
        </>
      )}
      <div className="grid gap-3 short:grid-cols-2 short:gap-2">
        <button
          type="button"
          className={p.ask ? 'border-red bg-red text-go-ink' : GO}
          id="b1"
          onClick={p.go[1]}
        >
          {p.go[0]}
        </button>
        <button type="button" id="b2" onClick={p.alt[1]}>
          {p.alt[0]}
        </button>
      </div>
    </Shell>
  );
}

export { Menu };
