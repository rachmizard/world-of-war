import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { useStore } from 'zustand';
import { FREE, MARK, SD, U, cam, field, mark, sectorName } from '../game/core.ts';
import { ui } from '../game/state.ts';
import type {
  Card,
  Danger,
  HudView,
  Queued,
  SectorView,
  Stat,
  StrongpointView,
  Txt,
} from '../game/state.ts';
import { STAT } from '../game/overlay.ts';
import {
  aimGo,
  aimGren,
  back,
  buy,
  cancel,
  drawMini,
  lastAlert,
  miniSize,
  pick,
  pickAll,
  retreat,
  stop,
} from '../game/hud.ts';
import { endGuide, endTip } from '../game/tutorial.ts';
import { mute, pause } from '../game/menu.ts';
import { Cap } from './Cap.tsx';
import { Icon } from './Icon.tsx';
import type { Glyph } from './Icon.tsx';

// Paper is for reading, metal is for pressing, yellow is only for "selected" and "do this now"
const pct = (v: number) => `${v * 100}%`;
const num = (v: number) => v.toFixed(1).replace('.', ',');
const word = (t: Txt, touch: boolean) => (typeof t === 'string' ? t : t[+touch]);
const PRESS = 'rounded-[3px] border-edge bg-metal hover:brightness-115 active:translate-y-px';
const OFF =
  ' disabled:border-[#48523a] disabled:bg-[#282f20] disabled:text-[#aeb598] disabled:opacity-100 disabled:hover:brightness-100 disabled:active:translate-y-0';

const holderOf = (own: number) => {
  if (own < 0) return 'belum dikuasai';
  return own ? 'dikuasai musuh' : 'milikmu';
};
function OwnerMark({ own, className }: { own: number; className: string }) {
  return (
    <svg viewBox="-1 -1 34 34" className={className} aria-hidden="true">
      <path
        d={MARK[mark(own)]}
        fill={own < 0 ? FREE : SD[own]}
        stroke="var(--color-print)"
        strokeWidth="2"
      />
    </svg>
  );
}
function Capture({ own, by, p }: StrongpointView) {
  const isChanging = by >= 0 && p > 0;
  return (
    <span className="relative block">
      <OwnerMark own={own} className="block size-3.5 full:size-4" />
      <span className="absolute inset-x-0 -bottom-[5px] h-[3px] bg-print/20">
        {isChanging && (
          <i className={`block h-full ${by ? 'bg-bad' : 'bg-mine'}`} style={{ width: pct(p) }} />
        )}
      </span>
    </span>
  );
}
function describeSector({ own, touchesFront, opensIn, strongpoints }: SectorView, name: string) {
  const facts = [`${name}, ${holderOf(own)}`];
  if (!touchesFront) return facts[0];
  if (opensIn) facts.push(`terbuka ${opensIn} detik lagi`);
  else {
    const mine = strongpoints.filter((point) => point.own === 0).length;
    facts.push(`garis depan, ${mine} dari ${strongpoints.length} titik milikmu`);
    if (strongpoints.some(({ by, p }) => by === 1 && p > 0)) facts.push('sedang direbut musuh');
    if (strongpoints.some(({ by, p }) => by === 0 && p > 0)) facts.push('sedang kamu rebut');
  }
  return facts.join(', ');
}
function SectorCell({ sector, index, before }: SectorCellProps) {
  const { own, touchesFront, opensIn, strongpoints } = sector;
  const name = sectorName(index);
  const isFrontLine = before !== undefined && before !== own;
  const edge = isFrontLine ? 'border-l-4 border-print' : 'border-l border-dashed border-print/35';
  return (
    <li
      aria-label={describeSector(sector, name)}
      className={`grid h-10 min-w-0 content-center justify-items-center px-1.5 full:h-11 ${edge} ${
        touchesFront ? 'flex-1' : 'w-8 flex-none full:w-11'
      }`}
    >
      {touchesFront ? (
        <>
          <span className="max-w-full truncate text-[13px]/[1.15] font-semibold full:text-[15px]/[1.15]">
            {name}
          </span>
          <span className="flex h-5 items-start gap-1.5 pt-px full:gap-2">
            {opensIn ? (
              <span className="text-[12.5px]/[1.3] text-pale tabular-nums">buka {opensIn} dtk</span>
            ) : (
              strongpoints.map((point, i) => <Capture key={`${index}.${i}`} {...point} />)
            )}
          </span>
        </>
      ) : (
        <OwnerMark own={own} className="block size-5" />
      )}
    </li>
  );
}
interface SectorCellProps {
  sector: SectorView;
  index: number;
  before?: number;
}
function Front({ h }: { h: HudView }) {
  const minutes = Math.floor(h.secondsLeft / 60);
  const seconds = String(h.secondsLeft % 60).padStart(2, '0');
  return (
    <div
      id="sectors"
      role="group"
      aria-label="Garis depan"
      className="absolute inset-x-2 top-2 row:inset-x-0 row:mx-auto row:w-[min(500px,100%-272px)] short:top-1.5 short:row:w-[min(500px,100%-290px)]"
    >
      <div className="flex overflow-hidden rounded-[2px] bg-paper text-print shadow-[0_2px_6px_#0007]">
        <span
          id="clock"
          role="timer"
          aria-label={`Sisa waktu ${minutes} menit ${h.secondsLeft % 60} detik`}
          className={`grid w-[74px] flex-none place-items-center font-stencil text-[22px]/none font-normal full:w-24 full:text-[27px]/none ${
            h.isEnding ? 'bg-bad text-white' : ''
          }`}
        >
          {minutes}:{seconds}
        </span>
        <ol className="flex min-w-0 flex-1 border-l border-dashed border-print/35">
          {h.sectors.map((sector, i) => (
            <SectorCell
              key={field.sectorNames[i]}
              sector={sector}
              index={i}
              before={h.sectors[i - 1]?.own}
            />
          ))}
        </ol>
      </div>
    </div>
  );
}

// --- news, guide and the alert for a squad out of view ---
function Say() {
  const msgs = useStore(ui, (s) => s.msgs);
  return (
    <div
      id="msg"
      className="pointer-events-none absolute top-16 right-[140px] left-2 grid justify-items-start gap-[5px] row:max-w-[370px] full:top-3 full:left-3 short:top-2 short:right-auto short:w-[calc(50%-min(250px,50%-145px)-16px)]"
      aria-live="polite"
    >
      {msgs.map((m) => (
        <p
          key={m.id}
          data-bad={m.bad || undefined}
          className={`flex items-center gap-[7px] rounded-[2px] ${
            m.bad
              ? 'bg-bad py-1.5 pr-3 pl-[9px] text-base/[1.2] font-bold text-white shadow-[0_2px_5px_#0006] short:py-1 short:text-[14.5px]/[1.15]'
              : 'bg-board/90 px-[9px] py-[3px] text-[14.5px]/[1.25]'
          }`}
        >
          {m.k && <Icon k={m.k} className="size-5" />}
          {m.t}
        </p>
      ))}
    </div>
  );
}
function Guide() {
  const guide = useStore(ui, (s) => s.guide);
  const touch = useStore(ui, (s) => s.touch);
  return (
    <div
      className="pointer-events-none absolute inset-x-2 bottom-[calc(var(--dk,0px)+8px)] full:left-3"
      aria-live="polite"
    >
      {guide && (
        <div
          id="guide"
          className="pointer-events-auto relative w-fit max-w-[420px] rounded-[2px] bg-paper px-3 py-2 text-base/[1.3] text-print shadow-[0_2px_6px_#0007] short:max-w-[300px] short:text-[15px]/[1.25]"
        >
          <div className={guide.tip ? 'pr-8' : ''}>{word(guide.t, touch)}</div>
          {guide.tip && (
            <button
              type="button"
              id="shut"
              className="absolute top-0 right-0 grid size-11 place-items-center border-0 bg-transparent p-0 text-pale"
              aria-label="Tutup"
              onClick={endTip}
            >
              <Icon k="i-x" className="size-4" />
            </button>
          )}
          {guide.skip && (
            <button
              type="button"
              id="skip"
              className="-mb-2 border-0 bg-transparent p-0 text-[14.5px] font-medium text-pale underline"
              onClick={endGuide}
            >
              Lewati panduan
            </button>
          )}
        </div>
      )}
    </div>
  );
}
const EDGE = {
  l: 'left-0 top-[clamp(170px,var(--at)-22px,100%-var(--dk,0px)-170px)] short:top-[clamp(116px,var(--at)-22px,100%-var(--dk,0px)-52px)] pr-3 pl-[26px] [clip-path:polygon(0_50%,18px_0,100%_0,100%_100%,18px_100%)]',
  r: 'right-0 top-[clamp(262px,var(--at)-22px,100%-var(--dk,0px)-170px)] short:top-[clamp(172px,var(--at)-22px,100%-var(--dk,0px)-52px)] full:top-[clamp(292px,var(--at)-22px,100%-var(--dk,0px)-170px)] flex-row-reverse pr-[26px] pl-3 [clip-path:polygon(0_0,calc(100%-18px)_0,100%_50%,calc(100%-18px)_100%,0_100%)]',
  t: 'top-[254px] row:top-[60px] left-[clamp(8px,var(--at)-60px,100%-200px)] row:left-[clamp(8px,var(--at)-60px,100%-340px)] full:left-[clamp(8px,var(--at)-60px,100%-380px)] h-[52px] px-3 pt-3.5 pb-1 [clip-path:polygon(0_12px,calc(50%-14px)_12px,50%_0,calc(50%+14px)_12px,100%_12px,100%_100%,0_100%)]',
  b: 'bottom-[calc(var(--dk,0px)+6px)] left-[clamp(8px,var(--at)-60px,100%-200px)] h-[52px] px-3 pt-1 pb-3.5 [clip-path:polygon(0_0,100%_0,100%_calc(100%-12px),calc(50%+14px)_calc(100%-12px),50%_100%,calc(50%-14px)_calc(100%-12px),0_calc(100%-12px))]',
};
const CLEAR_OF_GUIDE: Partial<Record<Danger['edge'], string>> = {
  b: ' mb-28',
  l: ' short:-translate-y-10',
};
function Alert({ d }: { d: Danger | null }) {
  const guide = useStore(ui, (s) => !!s.guide);
  return (
    <>
      <p className="sr-only" role="status">
        {d && `${U[d.k].n} ${d.n} diserang di luar layar`}
      </p>
      {d && (
        <button
          type="button"
          id="alert"
          className={`absolute flex items-center gap-[7px] rounded-none border-0 bg-bad text-[15px] font-bold text-white focus-visible:underline ${
            EDGE[d.edge]
          }${guide ? (CLEAR_OF_GUIDE[d.edge] ?? '') : ''}`}
          style={{ '--at': `${d.at}px` } as CSSProperties}
          aria-label={`Regu ${d.n} diserang, ${U[d.k].n.toLowerCase()}. Lihat`}
          onClick={lastAlert}
        >
          <Icon k={d.k} className="size-5" />
          Regu {d.n} diserang
          <Cap k="Spasi" className="" />
        </button>
      )}
    </>
  );
}

// --- minimap, pause and sound ---
function Side({ h }: { h: HudView }) {
  const muted = useStore(ui, (s) => s.muted);
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => drawMini(ref.current!), [h]);
  const go = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!e.buttons && e.type !== 'pointerdown') return;
    const { offsetX: x, offsetY: y } = e.nativeEvent;
    const c = e.currentTarget;
    cam.x = (x / c.clientWidth) * field.width - field.halfWidth;
    cam.z = (y / c.clientHeight) * field.depth - field.halfDepth;
  };
  return (
    <div
      id="side"
      className="absolute top-16 right-2.5 flex gap-2 row:top-2.5 full:right-3 full:gap-2.5"
    >
      <div className="grid content-start gap-1.5">
        <button
          type="button"
          id="pause"
          className={`grid w-11 place-items-center p-0 ${PRESS}`}
          aria-label="Jeda"
          aria-keyshortcuts="Escape"
          onClick={pause}
        >
          <Icon k="i-pause" className="size-[22px]" />
        </button>
        <button
          type="button"
          id="snd"
          className={`grid w-11 place-items-center p-0 ${PRESS}`}
          aria-label="Suara"
          aria-pressed={!muted}
          onClick={mute}
        >
          <Icon k={muted ? 'i-mute' : 'i-snd'} className="size-[22px]" />
        </button>
      </div>
      <canvas
        ref={ref}
        id="mini"
        className="h-[180px] w-[round(180px*var(--width-per-depth),1px)] touch-none bg-[#48562f] shadow-[0_0_0_2px_var(--color-paper),0_2px_6px_#0008] short:h-[150px] short:w-[round(150px*var(--width-per-depth),1px)] full:h-[270px] full:w-[round(270px*var(--width-per-depth),1px)]"
        style={{ '--width-per-depth': field.width / field.depth } as CSSProperties}
        width={miniSize.width}
        height={miniSize.height}
        role="img"
        aria-label="Peta kecil"
        onPointerDown={go}
        onPointerMove={go}
      />
    </div>
  );
}

// --- squads ---
const HEAD: Partial<Record<Stat, string>> = {
  fight: 'bg-print text-white',
  pin: 'bg-bad text-white',
  back: 'shadow-[inset_0_0_0_1.5px_var(--color-print)]',
};
const HEADER =
  'flex h-4 w-full items-center justify-center text-[12.5px]/none font-semibold whitespace-nowrap wide:h-[18px] wide:max-[899px]:text-[11px]/none ';
const ROOM_FOR_TICK_BY_TOUCH =
  'max-[359px]:hidden short:max-row:hidden wide:max-[999px]:hidden full:max-[1439px]:hidden';
const ROOM_FOR_TICK_BY_MOUSE = 'hidden min-[1440px]:block';
// Hold a card (or Shift+click) to add the squad to the selection or take it out
function Squad({ c, n }: { c: Card; n: number }) {
  const touch = useStore(ui, (s) => s.touch);
  const keys = c.keys.split(' ');
  const more = keys.filter((k) => k !== `${n}`).join(' ');
  const hold = useRef<ReturnType<typeof setTimeout>>(undefined);
  const held = useRef(false);
  const drop = () => clearTimeout(hold.current);
  useEffect(() => drop, []);
  const down = (e: PointerEvent) => {
    held.current = false;
    drop();
    if (e.pointerType !== 'mouse')
      hold.current = setTimeout(() => {
        held.current = true;
        pick(c.id, true);
      }, 350);
  };
  return (
    <button
      type="button"
      data-u={c.id}
      aria-pressed={c.on}
      aria-label={`${U[c.k].n} ${n}, ${STAT[c.st].toLowerCase()}, kekuatan ${Math.ceil(c.hp * 100)}%`}
      aria-keyshortcuts={c.keys}
      className="group relative grid min-h-0 grid-rows-[auto_1fr_auto] justify-items-center overflow-hidden rounded-[2px] border-0 bg-paper p-0 text-print hover:brightness-105 aria-pressed:z-10 aria-pressed:focus-visible:outline-print aria-pressed:focus-visible:-outline-offset-4 aria-pressed:bg-go aria-pressed:shadow-[0_0_0_1.5px_var(--color-board),0_0_0_4px_var(--color-go)]"
      onPointerDown={down}
      onPointerUp={drop}
      onPointerCancel={drop}
      onPointerLeave={drop}
      onClick={(e) => {
        if (!held.current) pick(c.id, e.shiftKey || e.ctrlKey);
        held.current = false;
      }}
    >
      <span className={HEADER + (HEAD[c.st] ?? 'bg-print/15')}>{STAT[c.st]}</span>
      <span className="flex w-full items-center justify-center gap-1 px-0.5">
        <span className="grid justify-items-center gap-px">
          {touch || !keys.includes(`${n}`) ? (
            <b className="text-[15px]/none font-bold">{n}</b>
          ) : (
            <Cap k={`${n}`} className="border-print/50" />
          )}
          {more && (
            <Cap
              k={more}
              className="border-print/50 text-[12px]/none! whitespace-nowrap max-full:hidden"
            />
          )}
        </span>
        <Icon
          k={c.k}
          className={`size-5 flex-none text-mine group-aria-pressed:text-go-ink wide:size-[23px] ${
            more ? 'full:size-5' : 'full:size-6'
          }`}
        />
      </span>
      {c.on && (
        <svg
          viewBox="0 0 14 11"
          className={`absolute top-5 right-1 w-3 wide:top-[22px] fill-none stroke-go-ink stroke-[2.5] ${
            touch ? ROOM_FOR_TICK_BY_TOUCH : ROOM_FOR_TICK_BY_MOUSE
          }`}
          aria-hidden="true"
        >
          <path d="M1 5l4 4 8-8" />
        </svg>
      )}
      <span className="mx-[5px] mb-[3px] block h-1.5 wide:mb-[5px] w-[calc(100%-10px)] bg-print/10 outline outline-print/55">
        <i
          className={`block h-full ${c.hp > 0.35 ? 'bg-[#2f6b2a]' : 'bg-bad'}`}
          style={{ width: pct(c.hp) }}
        />
      </span>
    </button>
  );
}
function Wait({ c }: { c: Queued }) {
  return (
    <button
      type="button"
      data-q={c.q}
      aria-label={`Batalkan ${U[c.k].n}, tiba ${c.left} detik lagi`}
      className="relative grid min-h-0 grid-rows-[auto_1fr] overflow-hidden rounded-[2px] border-[1.5px] border-mute bg-board p-0 text-ink hover:brightness-115"
      onClick={() => cancel(c.q, c.k)}
    >
      <i className="absolute inset-x-0 bottom-0 bg-paper/25" style={{ height: pct(c.prog) }} />
      <span className={`relative ${HEADER}`}>{c.left} detik</span>
      <span className="relative grid place-items-center text-mute">
        <Icon k={c.k} className="size-5 wide:size-[23px] full:size-7" />
      </span>
      <Icon k="i-x" className="absolute top-5 right-[3px] size-3" />
    </button>
  );
}

// --- buying and orders ---
const buyNote = (b: HudView['buy'][number], sup: number) => {
  if (b.why === 'full') return 'Regu penuh';
  if (b.why === 'poor') return `Kurang ${U[b.k].cost - sup}`;
  return (
    <>
      <span className="sr-only full:not-sr-only">Harga </span>
      {U[b.k].cost}
    </>
  );
};
function Buy({ b, sup }: { b: HudView['buy'][number]; sup: number }) {
  return (
    <button
      type="button"
      data-k={b.k}
      className={`grid flex-1 content-center justify-items-center px-1 py-0.5 text-[13px]/[1.1] row:max-[899px]:px-0 full:grid-cols-[auto_1fr] full:justify-items-start full:gap-x-1.5 full:px-1.5 full:text-left full:text-sm/[1.1] ${
        PRESS
      }${OFF}${b.pulse ? ' animate-beckon motion-reduce:shadow-[0_0_0_4px_var(--color-go)]' : ''}`}
      disabled={!!b.why}
      onClick={() => buy(b.k)}
    >
      <Icon k={b.k} className="hidden size-5 full:row-[1/3] full:block" />
      <span>{U[b.k].n}</span>
      <small className={`text-[12.5px] font-medium full:text-[13px] ${b.why ? '' : 'text-mute'}`}>
        {buyNote(b, sup)}
      </small>
    </button>
  );
}
interface Act {
  id: string;
  i: Glyph;
  t: ReactNode;
  k?: string;
  keys?: string;
  on?: boolean;
  off?: boolean;
  wait?: number;
  n?: number;
  label?: string;
  className?: string;
  go: () => void;
}
function Act({ id, i, t, k, keys = k, on, off, wait = 0, n, label, className = '', go }: Act) {
  return (
    <button
      type="button"
      id={id}
      aria-label={label}
      aria-pressed={on}
      aria-keyshortcuts={keys}
      disabled={off || wait > 0}
      onClick={go}
      className={`grid flex-1 content-center justify-items-center gap-0.5 px-0 py-0.5 text-[13px]/[1.1] aria-pressed:border-go aria-pressed:bg-go aria-pressed:text-go-ink ${
        PRESS
      }${OFF} ${className}`}
    >
      <span className="flex h-5 items-center gap-1">
        {wait > 0 ? (
          <b className="text-[17px]/none tabular-nums">{Math.ceil(wait)}</b>
        ) : (
          <Icon
            k={i}
            className={`size-[19px] ${k === 'Esc' ? '[&:has(+kbd)]:hidden full:[&:has(+kbd)]:block' : ''}`}
          />
        )}
        {n !== undefined && <b className="text-sm/none tabular-nums">{n}</b>}
        {k && <Cap k={k} className="" />}
      </span>
      <span>{t}</span>
    </button>
  );
}
// Three parts: squads, buying, orders. On a wide window they stand side by side. Otherwise the last two share one place: orders while a squad is selected, buying when nothing is
function Dock({ h }: { h: HudView }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shop, setShop] = useState(false);
  const [seen, setSeen] = useState({ chosen: '', pulse: false });
  const sel = h.sel > 0;
  const orders = sel && !shop;
  const chosen = h.cards.map((c) => (c && 'id' in c && c.on ? c.id : '')).join();
  const pulse = h.buy.some((b) => b.pulse);
  // The dock height sets the 3D canvas height through --dk
  useEffect(() => {
    const s = document.body.style;
    const d = ref.current!;
    const o = new ResizeObserver(() => s.setProperty('--dk', `${d.offsetHeight}px`));
    o.observe(d);
    return () => {
      o.disconnect();
      s.removeProperty('--dk');
    };
  }, []);
  // A new selection brings the orders back. The guide opens the shop when it asks for a purchase
  if (chosen !== seen.chosen || pulse !== seen.pulse) {
    setSeen({ chosen, pulse });
    if (pulse && !seen.pulse) setShop(true);
    else if (chosen !== seen.chosen) setShop(false);
  }
  return (
    <div
      id="dock"
      ref={ref}
      className="absolute inset-x-0 bottom-0 border-t border-black/40 bg-board"
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap gap-[7px] p-2 row:flex-nowrap row:gap-2.5 full:gap-4 full:px-3 short:py-1.5">
        <div
          id="cards"
          role="group"
          aria-label="Regu"
          className="grid h-[101px] basis-full grid-cols-4 grid-rows-2 gap-[5px] short:max-row:h-12 short:max-row:grid-cols-8 short:max-row:grid-rows-1 row:h-[97px] row:basis-[49%] wide:h-[58px] wide:basis-[52%] wide:grid-cols-8 wide:grid-rows-1 wide:gap-1 full:order-2 full:h-16 full:flex-1 full:basis-0 full:gap-[5px]"
        >
          {h.cards.map((c, i) => {
            if (!c) return <div key={`free${i}`} className="rounded-[2px] border border-edge/50" />;
            if ('id' in c) return <Squad key={c.id} c={c} n={i + 1} />;
            return <Wait key={`q${c.q}`} c={c} />;
          })}
        </div>
        <div
          id="shop"
          role="group"
          aria-label="Beli regu"
          className={`${
            orders ? 'hidden' : 'flex'
          } h-[52px] min-w-0 flex-1 gap-[5px] row:h-[97px] wide:h-[58px] full:order-1 full:flex full:h-16 full:w-[400px] full:flex-none`}
        >
          <div
            id="res"
            className="grid w-[58px] flex-none content-center text-[13px]/[1.1] whitespace-nowrap full:w-[72px]"
          >
            <span>Pasokan</span>
            <b className="text-[22px]/[1.05] font-bold tabular-nums">{h.sup}</b>
            <span className="text-mute">+{num(h.inc)}/dtk</span>
          </div>
          <div id="buy" className="flex min-w-0 flex-1 gap-[5px]">
            {h.buy.map((b) => (
              <Buy key={b.k} b={b} sup={h.sup} />
            ))}
          </div>
        </div>
        <div
          id="acts"
          role="group"
          aria-label="Perintah"
          className={`${
            orders ? 'flex-1' : 'w-[58px] flex-none'
          } flex h-[52px] min-w-0 gap-[5px] row:h-[97px] row:gap-1 wide:h-[58px] full:order-3 full:h-16 full:w-[300px] full:flex-none full:gap-[5px]`}
        >
          {sel ? (
            <>
              <div className={orders ? 'contents' : 'hidden full:contents'}>
                <Act
                  id="gr"
                  i="i-gren"
                  t="Granat"
                  k="G"
                  on={h.aim === 'gren'}
                  off={h.gren === null}
                  wait={h.gren ?? 0}
                  label={h.gren ? `Granat, siap ${Math.ceil(h.gren)} detik lagi` : undefined}
                  go={aimGren}
                />
                <Act
                  id="go"
                  i="i-go"
                  t="Serbu"
                  k="E"
                  on={h.aim === 'go'}
                  off={!h.able}
                  go={aimGo}
                />
                <Act id="st" i="i-stop" t="Berhenti" k="F" off={!h.able} go={stop} />
                <Act id="re" i="i-back" t="Mundur" k="R" off={!h.able} go={retreat} />
                <Act
                  id="no"
                  i="i-x"
                  t="Batal"
                  k="Esc"
                  keys="Escape"
                  label={h.aim ? 'Batal bidik' : 'Batal pilih'}
                  className="bg-transparent"
                  go={back}
                />
              </div>
              {orders ? (
                <Act
                  id="more"
                  i="i-plus"
                  n={h.sup}
                  t="Beli"
                  label={`Beli, pasokan ${h.sup}`}
                  className={`full:hidden ${
                    pulse ? 'animate-beckon motion-reduce:shadow-[0_0_0_4px_var(--color-go)]' : ''
                  }`}
                  go={() => setShop(true)}
                />
              ) : (
                <Act
                  id="less"
                  i="i-prev"
                  t="Perintah"
                  className="full:hidden"
                  go={() => setShop(false)}
                />
              )}
            </>
          ) : (
            <Act
              id="al"
              i="i-all"
              t={
                <>
                  <span className="full:hidden">Semua</span>
                  <span className="hidden full:inline">Pilih semua</span>
                </>
              }
              k="Q"
              label="Pilih semua"
              off={!h.units}
              className="full:ml-auto full:w-[104px] full:flex-none"
              go={pickAll}
            />
          )}
        </div>
      </div>
    </div>
  );
}
// Inert behind a menu: a covered button must not take the focus or an order.
// Clicked buttons do not take focus: a disabled button that still has focus swallows shortcuts in some browsers, and Space would press it again
function Hud() {
  const h = useStore(ui, (s) => s.hud);
  const mode = useStore(ui, (s) => s.mode);
  return (
    h && (
      <div
        id="hud"
        role="presentation"
        inert={mode !== 'play'}
        onMouseDown={(e) => e.preventDefault()}
      >
        <Front h={h} />
        <Say />
        <Side h={h} />
        <Guide />
        <Alert d={h.danger} />
        <Dock h={h} />
      </div>
    )
  );
}

export { Hud };
