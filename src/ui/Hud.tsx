import { useEffect, useLayoutEffect, useRef } from 'react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { useStore } from 'zustand';
import { FREE, MARK, SD, U, field, mark, sectorName } from '../game/core.ts';
import { ui } from '../game/state.ts';
import type {
  Card,
  Danger,
  GarrisonView,
  HudView,
  Queued,
  SectorView,
  Stat,
  StrongpointView,
  TruckView,
  Txt,
} from '../game/state.ts';
import { fitBattle, releaseBattle } from '../game/camera.ts';
import { STAT } from '../game/overlay.ts';
import {
  aimGo,
  aimGren,
  back,
  buildGarrison,
  buy,
  cancel,
  closeSupply,
  drawMini,
  lastAlert,
  lookAtMap,
  lookAtSector,
  pick,
  pickAll,
  recallTruck,
  retreat,
  sendTruck,
  stop,
  toggleRally,
  toggleShop,
} from '../game/hud.ts';
import { endGuide, endTip } from '../game/tutorial.ts';
import { mute, pause } from '../game/menu.ts';
import { Cap } from './Cap.tsx';
import { Icon } from './Icon.tsx';
import type { Glyph } from './Icon.tsx';

const pct = (v: number) => `${v * 100}%`;
const percent = (v: number) => `${Math.floor(v * 100)}%`;
const num = (v: number) => v.toFixed(1).replace('.', ',');
const word = (t: Txt, touch: boolean) => (typeof t === 'string' ? t : t[+touch]);
const PRESS = 'rounded-[3px] border-edge bg-metal hover:brightness-115 active:translate-y-px';
const OFF =
  ' aria-disabled:border-[#48523a] aria-disabled:bg-[#282f20] aria-disabled:text-[#aeb598] aria-disabled:hover:brightness-100';
const PAPER = 'rounded-[2px] bg-paper text-print shadow-[0_2px_6px_#0007]';

const holderOf = (own: number) => {
  if (own < 0) return 'belum dikuasai';
  return own ? 'milik musuh' : 'milikmu';
};
interface OwnerMarkProps {
  own: number;
  className: string;
  number?: number;
}
function OwnerMark({ own, className, number }: OwnerMarkProps) {
  return (
    <svg viewBox="-1 -1 34 34" className={className} aria-hidden="true">
      <path
        d={MARK[mark(own)]}
        fill={own < 0 ? FREE : SD[own]}
        stroke="var(--color-white)"
        strokeWidth="2"
      />
      {number && (
        <text x="16" y="22.5" textAnchor="middle" fontSize="18" fontWeight="700" fill="#fff">
          {number}
        </text>
      )}
    </svg>
  );
}
function Capture({ own, by, p }: StrongpointView) {
  const isChanging = by >= 0 && p > 0;
  return (
    <span className="relative block" data-owner={holderOf(own)}>
      <OwnerMark own={own} className="block size-4 desk:size-6" />
      {isChanging && (
        <span
          data-capturing={by ? 'enemy' : 'mine'}
          className={`absolute inset-x-0 -bottom-[5px] flex h-1 bg-print ${by ? 'justify-end' : ''}`}
        >
          <i className={`block h-full ${by ? 'bg-red' : 'bg-blue'}`} style={{ width: pct(p) }} />
        </span>
      )}
    </span>
  );
}
function describeSector(sector: SectorView, name: string, isServed: boolean) {
  const { own, touchesFront, opensIn, strongpoints, hasCrate, garrison, built } = sector;
  const facts = [`${name}, ${holderOf(own)}`];
  if (garrison) {
    const state = garrison.isLocked ? 'terkunci' : 'terbuka';
    facts.push(`${own ? 'garnisun musuh' : 'garnisunmu'} ${state}`);
    if (garrison.isRally) facts.push(garrison.isLocked ? 'titik kumpul tertutup' : 'titik kumpul');
  }
  if (hasCrate) facts.push(own ? 'ada peti musuh' : 'ada petimu');
  if (built > 0) facts.push(`garnisun ${percent(built)} jadi`);
  if (isServed) facts.push('tujuan truk');
  if (!touchesFront) return facts.join(', ');
  if (opensIn) facts.push(`terbuka ${opensIn} detik lagi`);
  else {
    const mine = strongpoints.filter((point) => point.own === 0).length;
    facts.push(`garis depan, ${mine} dari ${strongpoints.length} titik milikmu`);
    if (strongpoints.some(({ by, p }) => by === 1 && p > 0)) facts.push('sedang direbut musuh');
    if (strongpoints.some(({ by, p }) => by === 0 && p > 0)) facts.push('sedang kamu rebut');
  }
  return facts.join(', ');
}
function RallyFlag({ className }: { className: string }) {
  return (
    <span data-rally className={className}>
      <Icon k="i-flag" className="size-[14px] desk:size-[17px]" />
    </span>
  );
}
function GarrisonMark({ isLocked, isRally }: GarrisonView) {
  return (
    <span className="flex items-center" data-garrison={isLocked ? 'locked' : 'open'}>
      <Icon
        k={isLocked ? 'garrison-locked' : 'garrison'}
        className="size-[17px] desk:size-[20px]"
      />
      {isLocked && <Icon k="i-lock" className="size-[13px] desk:size-[15px]" />}
      {isRally && !isLocked && <RallyFlag className="ml-1" />}
    </span>
  );
}
function SupplyMarks({ sector, isServed }: { sector: SectorView; isServed: boolean }) {
  const { hasCrate, built, garrison } = sector;
  if (!hasCrate && !isServed && !garrison) return null;
  const isBuilding = built > 0;
  return (
    <span className="flex items-center gap-1 drop-shadow-[0_0_1.5px_#000]">
      {isServed && !isBuilding && (
        <span className="flex items-center">
          {!garrison && <Icon k="i-prev" className="size-[11px] rotate-180" />}
          <Icon k="truck" className="size-[15px] desk:size-[18px]" />
        </span>
      )}
      {hasCrate && <Icon k="crate" className="size-[14px] text-[#f0d49a] desk:size-[17px]" />}
      {isBuilding && (
        <span className="text-[13px]/none font-semibold tabular-nums">{percent(built)}</span>
      )}
      {garrison && <GarrisonMark {...garrison} />}
    </span>
  );
}
const sentence = (words: string) => words[0].toUpperCase() + words.slice(1);
function Band({
  sector,
  index,
  isServed,
}: {
  sector: SectorView;
  index: number;
  isServed: boolean;
}) {
  const { own, touchesFront, isFrontLineNorth, opensIn, strongpoints } = sector;
  const name = sectorName(index);
  const isContested = touchesFront && !opensIn;
  return (
    <li className="grid min-h-0" data-front={isFrontLineNorth || undefined}>
      <button
        type="button"
        data-sector={index}
        aria-label={describeSector(sector, name, isServed)}
        className="flex min-h-0 items-center gap-[5px] rounded-none border-0 bg-transparent px-[5px] py-0 text-left text-white [text-shadow:0_0_3px_#000,0_1px_2px_#000,0_0_6px_#000] hover:bg-white/15 focus-visible:-outline-offset-3 desk:gap-2 desk:px-2"
        onClick={() => lookAtSector(index)}
      >
        <OwnerMark
          own={own}
          number={index + 1}
          className="block size-[25px] flex-none desk:size-8"
        />
        <span className="grid gap-1">
          <b className="hidden text-[15px]/none font-bold desk:block">{name}</b>
          {isContested && (
            <span className="flex gap-[3px] desk:mb-1 desk:gap-1.5">
              {strongpoints.map((point, i) => (
                <Capture key={`${index}.${i}`} {...point} />
              ))}
            </span>
          )}
          {!!opensIn && (
            <span className="text-[12.5px]/[1.1] font-semibold tabular-nums desk:text-[13px]/none">
              Buka {opensIn} dtk
            </span>
          )}
          {!touchesFront && (
            <span className="hidden text-[13px]/none font-semibold desk:block">
              {sentence(holderOf(own))}
            </span>
          )}
          <SupplyMarks sector={sector} isServed={isServed} />
        </span>
      </button>
    </li>
  );
}
const SCRUB_PIXELS = 8;
const NORTH_TO_SOUTH = {
  gridTemplateRows: field.sectors
    .map(({ south, north }) => `minmax(0,${south - north}fr)`)
    .reverse()
    .join(' '),
};
function FrontMap({ h }: { h: HudView }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pressed = useRef<{ x: number; y: number } | null>(null);
  const isScrubbing = useRef(false);
  useLayoutEffect(() => drawMini(canvas.current!), [h]);
  const scrub = (e: PointerEvent) => {
    if (!pressed.current || !e.buttons) return;
    const { x, y } = pressed.current;
    if (Math.hypot(e.clientX - x, e.clientY - y) > SCRUB_PIXELS) isScrubbing.current = true;
    if (isScrubbing.current) lookAtMap(canvas.current!, e.clientX, e.clientY);
  };
  return (
    <div
      className="relative min-h-0 flex-1"
      role="presentation"
      onPointerDown={(e) => {
        pressed.current = { x: e.clientX, y: e.clientY };
        isScrubbing.current = false;
      }}
      onPointerMove={scrub}
      onClickCapture={(e) => {
        const isByPointer = e.detail > 0;
        if (isScrubbing.current && isByPointer) e.stopPropagation();
        isScrubbing.current = false;
      }}
    >
      <canvas ref={canvas} id="mini" className="absolute inset-0 size-full" aria-hidden="true" />
      <ol id="sectors" className="relative grid h-full" style={NORTH_TO_SOUTH}>
        {h.sectors
          .map((sector, i) => (
            <Band
              key={field.sectorNames[i]}
              sector={sector}
              index={i}
              isServed={h.truck.sector === i}
            />
          ))
          .reverse()}
      </ol>
    </div>
  );
}
function Rail({ h }: { h: HudView }) {
  const minutes = Math.floor(h.secondsLeft / 60);
  const seconds = String(h.secondsLeft % 60).padStart(2, '0');
  return (
    <section
      id="rail"
      aria-label="Garis depan"
      className={`absolute top-2 right-2 flex h-[min(366px,100%-162px)] w-[100px] touch-none flex-col p-0.5 short:inset-y-0 short:right-0 short:h-auto desk:top-3 desk:right-3 desk:h-[min(560px,100%-24px)] desk:w-[228px] ${PAPER}`}
    >
      <span
        id="clock"
        role="timer"
        aria-label={`Sisa waktu ${minutes} menit ${h.secondsLeft % 60} detik`}
        className={`grid h-[38px] flex-none content-center justify-items-center rounded-[1px] desk:h-10 ${
          h.isEnding ? 'bg-bad text-white' : ''
        }`}
      >
        <b className="font-stencil text-xl/none font-normal">
          {minutes}:{seconds}
        </b>
        <span
          className={`text-[12px]/[1.05] font-semibold ${h.isEnding ? 'text-white' : 'text-pale'}`}
          aria-hidden="true"
        >
          tersisa
        </span>
      </span>
      <FrontMap h={h} />
      <button
        type="button"
        id="res"
        aria-label={`Pasokan ${h.sup}, tambah ${num(h.inc)} per detik. ${h.arrivesAtHeadquarters ? 'Regu baru tiba di markas. ' : ''}${h.isArmyFull ? 'Regu penuh' : 'Beli regu'}`}
        aria-expanded={h.isShopOpen}
        aria-keyshortcuts="B"
        className="flex h-[46px] flex-none items-center justify-center gap-[7px] rounded-[1px] border-0 bg-transparent p-0 text-print hover:bg-white/30"
        onClick={toggleShop}
      >
        <span className="grid justify-items-center text-mine">
          {h.arrivesAtHeadquarters && <RallyFlag className="-mt-0.5" />}
          <Icon k="i-house" className="size-5" />
        </span>
        <span className="grid text-left">
          <b className="text-[19px]/none font-bold tabular-nums">{h.sup}</b>
          <span className="text-[12.5px]/[1.1] font-semibold whitespace-nowrap text-pale">
            {h.isArmyFull ? 'Regu penuh' : `+${num(h.inc)}/dtk`}
          </span>
        </span>
      </button>
    </section>
  );
}

function Goal({ goal }: { goal: string | null }) {
  const guide = useStore(ui, (s) => s.guide);
  const touch = useStore(ui, (s) => s.touch);
  const step = guide && !guide.tip ? guide : null;
  if (!step && !goal) return null;
  return (
    <div
      id={step ? 'guide' : 'goal'}
      className={`pointer-events-auto flex w-fit max-w-full items-start gap-[7px] py-1 pr-2.5 pl-1 text-[15px]/[1.2] desk:max-w-[430px] desk:text-base/[1.2] ${
        step ? 'font-medium' : 'font-bold'
      } ${PAPER}`}
      aria-live={step ? 'polite' : undefined}
    >
      <i className="grid size-[22px] flex-none place-items-center rounded-[2px] bg-go text-go-ink">
        <Icon k="i-go" className="size-4 rotate-90" />
      </i>
      <div className="pt-0.5">
        {step ? word(step.t, touch) : goal}
        {step?.skip && (
          <button
            type="button"
            id="skip"
            className="-mb-2 block border-0 bg-transparent p-0 text-[14.5px] font-medium text-pale underline"
            onClick={endGuide}
          >
            Lewati panduan
          </button>
        )}
      </div>
    </div>
  );
}
function System() {
  const muted = useStore(ui, (s) => s.muted);
  return (
    <div
      id="system"
      className="pointer-events-auto flex w-fit gap-1.5 short:absolute short:top-0 short:left-[calc(100vw-216px)] desk:absolute desk:top-0 desk:left-[calc(100vw-308px)] desk:flex-col"
    >
      <button
        type="button"
        id="pause"
        className={`grid size-11 place-items-center p-0 ${PRESS}`}
        aria-label="Jeda"
        aria-keyshortcuts="Escape"
        onClick={pause}
      >
        <Icon k="i-pause" className="size-[22px]" />
      </button>
      <button
        type="button"
        id="snd"
        className={`grid size-11 place-items-center p-0 ${PRESS}`}
        aria-label="Suara"
        aria-pressed={!muted}
        onClick={mute}
      >
        <Icon k={muted ? 'i-mute' : 'i-snd'} className="size-[22px]" />
      </button>
    </div>
  );
}
function Tip() {
  const guide = useStore(ui, (s) => s.guide);
  const touch = useStore(ui, (s) => s.touch);
  return (
    <div aria-live="polite" className="empty:hidden">
      {guide?.tip && (
        <div
          id="guide"
          className={`pointer-events-auto relative w-fit max-w-[380px] py-2 pr-10 pl-3 text-[15px]/[1.25] ${PAPER}`}
        >
          {word(guide.t, touch)}
          <button
            type="button"
            id="shut"
            className="absolute top-0 right-0 grid size-11 place-items-center border-0 bg-transparent p-0 text-pale"
            aria-label="Tutup"
            onClick={endTip}
          >
            <Icon k="i-x" className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
function News() {
  const msgs = useStore(ui, (s) => s.msgs);
  return (
    <div id="msg" className="grid justify-items-start gap-[5px]" aria-live="polite">
      {msgs.map((m) => (
        <p
          key={m.id}
          data-bad={m.bad || undefined}
          className={`flex items-center gap-[7px] rounded-[2px] ${
            m.bad
              ? 'bg-bad py-1.5 pr-3 pl-[9px] text-base/[1.2] font-bold text-white shadow-[0_2px_5px_#0006] short:py-1 short:text-[14.5px]/[1.15]'
              : 'bg-board/93 px-[9px] py-[5px] text-[15px]/[1.2]'
          }`}
        >
          {m.k && <Icon k={m.k} className="size-5" />}
          {m.t}
        </p>
      ))}
    </div>
  );
}
function TruckCountdown({ truck }: { truck: TruckView }) {
  if (truck.st !== 'lost') return null;
  return (
    <p
      id="truck-countdown"
      role="timer"
      className={`flex w-fit items-center gap-[7px] px-[9px] py-1 text-[15px]/[1.2] font-semibold tabular-nums ${PAPER}`}
    >
      <Icon k="truck" className="size-5 text-mine" />
      Truk baru {truck.replacedIn} dtk
    </p>
  );
}
function Reading({ goal, truck }: { goal: string | null; truck: TruckView }) {
  return (
    <div
      id="reading"
      className="pointer-events-none absolute top-2 left-2 grid w-[calc(100%-124px)] content-start gap-2 *:max-w-[min(100%,430px)] short:top-1.5 short:w-[min(400px,100%-232px)] desk:top-3 desk:left-3 desk:w-[430px]"
    >
      <div className="min-h-[44px] short:min-h-0 desk:min-h-0">
        <Goal goal={goal} />
      </div>
      <System />
      <TruckCountdown truck={truck} />
      <Tip />
      <News />
    </div>
  );
}

const EDGE = {
  l: 'left-0 top-[clamp(170px,var(--at)-22px,100%-var(--foot)-52px)] short:top-[clamp(100px,var(--at)-22px,100%-var(--foot)-52px)] pr-3 pl-[26px] [clip-path:polygon(0_50%,18px_0,100%_0,100%_100%,18px_100%)]',
  r: 'right-0 top-[clamp(min(384px,100%-var(--foot)-52px),var(--at)-22px,100%-var(--foot)-52px)] short:right-[100px] short:top-[clamp(60px,var(--at)-22px,100%-var(--foot)-52px)] desk:right-[240px] desk:top-[clamp(120px,var(--at)-22px,100%-var(--foot)-52px)] flex-row-reverse pr-[26px] pl-3 [clip-path:polygon(0_0,calc(100%-18px)_0,100%_50%,calc(100%-18px)_100%,0_100%)]',
  t: 'top-[160px] left-[clamp(8px,var(--at)-60px,100%-290px)] short:top-[56px] short:left-[clamp(8px,var(--at)-60px,100%-270px)] desk:top-[60px] desk:left-[clamp(8px,var(--at)-60px,100%-480px)] h-[52px] px-3 pt-3.5 pb-1 [clip-path:polygon(0_12px,calc(50%-14px)_12px,50%_0,calc(50%+14px)_12px,100%_12px,100%_100%,0_100%)]',
  b: 'bottom-[calc(var(--foot)+6px)] left-[clamp(8px,var(--at)-60px,100%-290px)] h-[52px] px-3 pt-1 pb-3.5 [clip-path:polygon(0_0,100%_0,100%_calc(100%-12px),calc(50%+14px)_calc(100%-12px),50%_100%,calc(50%-14px)_calc(100%-12px),0_calc(100%-12px))]',
};
const nameOfHurt = ({ k, n }: Danger) => (k === 'truck' ? 'Truk' : `Regu ${n}`);
function describeHurt(d: Danger) {
  return d.k === 'truck'
    ? 'Truk diserang. Lihat'
    : `Regu ${d.n} diserang, ${U[d.k].n.toLowerCase()}. Lihat`;
}
function Alert({ d }: { d: Danger | null }) {
  return (
    <>
      <p className="sr-only" role="status">
        {d && `${nameOfHurt(d)} diserang di luar layar`}
      </p>
      {d && (
        <button
          type="button"
          id="alert"
          className={`absolute flex items-center gap-[7px] rounded-none border-0 bg-bad text-[15px] font-bold text-white focus-visible:underline ${
            EDGE[d.edge]
          }`}
          style={{ '--at': `${d.at}px` } as CSSProperties}
          aria-label={describeHurt(d)}
          onClick={lastAlert}
        >
          <Icon k={d.k} className="size-5" />
          {nameOfHurt(d)} diserang
          <Cap k="Spasi" className="" />
        </button>
      )}
    </>
  );
}

const HEAD: Partial<Record<Stat, string>> = {
  fight: 'bg-print text-white',
  pin: 'bg-bad text-white',
  back: 'shadow-[inset_0_0_0_1.5px_var(--color-print)]',
};
const HEADER =
  'flex h-4 w-full items-center justify-center text-[12px]/none font-semibold whitespace-nowrap max-[374px]:text-[11.5px]/none short:max-[639px]:text-[12.5px]/none desk:h-[17px] desk:text-[13px]/none ';
const HOLD_MILLISECONDS = 350;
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
      }, HOLD_MILLISECONDS);
  };
  return (
    <button
      type="button"
      data-u={c.id}
      aria-pressed={c.on}
      aria-label={`${U[c.k].n} ${n}, ${STAT[c.st].toLowerCase()}, kekuatan ${Math.ceil(c.hp * 100)}%`}
      aria-keyshortcuts={c.keys}
      className="group relative grid min-h-0 grid-rows-[auto_1fr_auto] justify-items-center overflow-hidden rounded-[2px] border-0 bg-paper p-0 text-print hover:brightness-105 aria-pressed:z-10 aria-pressed:focus-visible:outline-print aria-pressed:focus-visible:-outline-offset-4 aria-pressed:bg-go aria-pressed:shadow-[0_0_0_1.5px_var(--color-board),0_0_0_3.5px_var(--color-go)]"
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
              className="border-print/50 text-[12px]/none! whitespace-nowrap hidden desk:inline-block"
            />
          )}
        </span>
        <Icon
          k={c.k}
          className={`size-5 flex-none text-mine group-aria-pressed:text-go-ink ${more ? 'desk:size-5' : 'desk:size-6'}`}
        />
      </span>
      <span className="mx-[5px] mb-[3px] block h-1.5 w-[calc(100%-10px)] bg-print/10 outline outline-print/55">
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
        <Icon k={c.k} className="size-5 desk:size-7" />
      </span>
      <Icon k="i-x" className="absolute top-[18px] right-[2px] size-3" />
    </button>
  );
}

function FreePlace({ isFirst, isOpen }: { isFirst: boolean; isOpen: boolean }) {
  return (
    <button
      type="button"
      data-free
      aria-label={isFirst ? 'Beli regu' : undefined}
      aria-expanded={isFirst ? isOpen : undefined}
      aria-keyshortcuts={isFirst ? 'B' : undefined}
      aria-hidden={!isFirst}
      tabIndex={isFirst ? undefined : -1}
      className={`grid min-h-0 content-center justify-items-center gap-0.5 p-0 text-[12.5px]/none ${
        isFirst
          ? `aria-expanded:border-go ${PRESS}`
          : 'rounded-[3px] border-edge/50 bg-transparent text-edge'
      }`}
      onClick={toggleShop}
    >
      <span className="flex items-center gap-1">
        <Icon k="i-plus" className={isFirst ? 'size-5' : 'size-4'} />
        {isFirst && <Cap k="B" className="" />}
      </span>
      {isFirst && 'Beli'}
    </button>
  );
}
function Dock({ h }: { h: HudView }) {
  const firstFree = h.cards.indexOf(null);
  return (
    <div
      id="dock"
      className="absolute inset-x-0 bottom-0 h-[74px] border-t border-black/40 bg-board p-1.5 max-[374px]:px-0 short:right-[100px] short:h-[66px] short:py-[5px] desk:inset-x-0 desk:bottom-3 desk:mx-auto desk:h-[78px] desk:w-[760px] desk:rounded-[3px] desk:border-0"
    >
      <div
        id="cards"
        role="group"
        aria-label="Regu"
        className="mx-auto grid h-full max-w-[820px] grid-cols-8 gap-[3px] max-[374px]:gap-[2px] short:gap-1 desk:gap-1"
      >
        {h.cards.map((c, i) => {
          if (!c)
            return <FreePlace key={`free${i}`} isFirst={i === firstFree} isOpen={h.isShopOpen} />;
          if ('id' in c) return <Squad key={c.id} c={c} n={i + 1} />;
          return <Wait key={`q${c.q}`} c={c} />;
        })}
      </div>
    </div>
  );
}

const buyNote = (b: HudView['buy'][number], sup: number) => {
  if (b.why === 'full') return 'Regu penuh';
  if (b.why === 'poor') return `Kurang ${U[b.k].cost - sup}`;
  return <>Harga {U[b.k].cost}</>;
};
function Buy({ b, sup }: { b: HudView['buy'][number]; sup: number }) {
  return (
    <button
      type="button"
      data-k={b.k}
      className={`grid flex-1 grid-cols-[auto_minmax(0,1fr)] content-center justify-items-start gap-x-1.5 px-1.5 py-0.5 text-left text-[13px]/[1.05] desk:text-sm/[1.1] ${
        PRESS
      }${OFF}${b.pulse ? ' animate-beckon motion-reduce:shadow-[0_0_0_4px_var(--color-go)]' : ''}`}
      aria-disabled={!!b.why || undefined}
      onClick={() => buy(b.k)}
    >
      <Icon k={b.k} className="row-[1/3] size-5 self-center" />
      <span>{U[b.k].n}</span>
      <small className={`text-[12.5px] font-medium desk:text-[13px] ${b.why ? '' : 'text-mute'}`}>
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
      aria-disabled={off || wait > 0 || undefined}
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
            className={`size-[19px] ${k === 'Esc' ? '[&:has(+kbd)]:hidden desk:[&:has(+kbd)]:block' : ''}`}
          />
        )}
        {n !== undefined && <b className="text-sm/none tabular-nums">{n}</b>}
        {k && <Cap k={k} className="" />}
      </span>
      <span>{t}</span>
    </button>
  );
}
function SelectAll({ isAlone, off }: { isAlone: boolean; off: boolean }) {
  return (
    <Act
      id="al"
      i="i-all"
      t="Semua"
      k="Q"
      label="Pilih semua"
      off={off}
      className={isAlone ? 'pointer-events-auto ml-auto max-w-[calc((100%-25px)/6)]' : ''}
      go={pickAll}
    />
  );
}
function Orders({ h }: { h: HudView }) {
  if (h.isShopOpen)
    return (
      <div id="buy" role="group" aria-label="Beli regu" className="contents">
        {h.buy.map((b) => (
          <Buy key={b.k} b={b} sup={h.sup} />
        ))}
        <Act
          id="less"
          i="i-x"
          t="Tutup"
          k="Esc"
          keys="Escape"
          className="max-w-[66px] bg-board"
          go={toggleShop}
        />
      </div>
    );
  if (!h.sel) return <SelectAll isAlone off={!h.units} />;
  return (
    <>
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
      <Act id="go" i="i-go" t="Serbu" k="E" on={h.aim === 'go'} off={!h.able} go={aimGo} />
      <Act id="st" i="i-stop" t="Berhenti" k="F" off={!h.able} go={stop} />
      <Act id="re" i="i-back" t="Mundur" k="R" off={!h.able} go={retreat} />
      <Act
        id="no"
        i="i-x"
        t="Batal"
        k="Esc"
        keys="Escape"
        label={h.aim ? 'Batal bidik' : 'Batal pilih'}
        className="bg-board"
        go={back}
      />
      <SelectAll isAlone={false} off={!h.units} />
    </>
  );
}
function OrderRow({ h }: { h: HudView }) {
  const isWide = h.isShopOpen || h.sel > 0;
  return (
    <div
      id={isWide ? 'orders' : undefined}
      role="group"
      aria-label="Perintah"
      className="pointer-events-none absolute inset-x-2 bottom-[82px] mx-auto flex h-[54px] max-w-[560px] gap-[5px] *:pointer-events-auto *:shadow-[0_2px_5px_#0007] short:right-auto short:bottom-[72px] short:mx-0 short:h-[52px] short:w-[min(480px,100%-124px)] desk:inset-x-0 desk:bottom-[98px] desk:h-14 desk:w-[560px] desk:mx-auto"
    >
      <Orders h={h} />
    </div>
  );
}
function describeGarrison({ isLocked, isRaided, isRally }: GarrisonView, own: number) {
  if (own) return isLocked ? 'Garnisun musuh, terkunci' : 'Garnisun musuh. Hancurkan';
  if (isRaided) return 'Garnisun dihancurkan musuh';
  if (isLocked) return `${isRally ? 'Titik kumpul' : 'Garnisun'} terkunci. Usir musuh`;
  return isRally ? 'Regu baru tiba di sini' : 'Garnisun terbuka';
}
function describeCrate({ own, isCrateContested, built, hasBuilder }: SectorView) {
  if (isCrateContested) return 'Peti diperebutkan. Usir musuh';
  if (built > 0)
    return `${own ? 'Garnisun musuh' : 'Garnisun'} ${percent(built)} jadi${hasBuilder ? '' : ', berhenti'}`;
  return own ? 'Peti musuh. Jarah dengan infanteri' : 'Peti siap jadi garnisun';
}
function describeSupply(sector: SectorView, isServed: boolean) {
  const { own, hasCrate, garrison } = sector;
  if (garrison) return describeGarrison(garrison, own);
  if (hasCrate) return describeCrate(sector);
  if (own === 0) return isServed ? 'Truk melayani sektor ini' : 'Belum ada peti';
  return own ? 'Milik musuh' : 'Belum dikuasai';
}
function noteOnBuilding({ buildBlock, isCrateContested, built, hasBuilder }: SectorView) {
  if (buildBlock === 'notOurs') return 'Rebut dulu';
  if (buildBlock === 'noCrate') return 'Butuh peti';
  if (isCrateContested) return 'Ada musuh';
  return hasBuilder ? `${percent(built)} jadi` : 'Kirim regu';
}
function noteOnRallying({ isLocked, isRally }: GarrisonView) {
  if (isLocked) return 'Terkunci';
  return isRally ? 'Dipakai' : 'Pasang';
}
function noteOnSending({ st, sector, replacedIn }: TruckView, own: number, isServed: boolean) {
  if (own !== 0) return 'Rebut dulu';
  if (st === 'lost') return `Siap ${replacedIn} dtk`;
  if (!isServed) return sector < 0 ? 'Kirim' : 'Alihkan';
  if (st === 'out') return 'Di jalan';
  return st === 'back' ? 'Pulang' : 'Menunggu';
}
function noteOnRecalling({ st, sector }: TruckView) {
  if (sector >= 0) return st === 'out' ? 'Ke markas' : 'Hapus';
  return st === 'back' ? 'Pulang' : 'Di markas';
}
interface SupplyKey {
  id: string;
  icon?: Glyph | 'truck' | 'garrison';
  name: string;
  shortName?: string;
  note: string;
  shortcut: string;
  isOn?: boolean;
  isBlocked: boolean;
  go: () => void;
}
function SupplyKey({ id, icon, name, shortName, note, shortcut, isOn, isBlocked, go }: SupplyKey) {
  return (
    <button
      type="button"
      id={id}
      aria-pressed={isOn}
      aria-disabled={isBlocked || undefined}
      aria-keyshortcuts={shortcut}
      onClick={go}
      className={`grid min-w-0 flex-1 content-center justify-items-center gap-y-px px-0.5 py-0 text-[14.5px]/[1.1] aria-pressed:border-go aria-pressed:bg-go aria-pressed:text-go-ink ${
        PRESS
      }${OFF}`}
    >
      <span className="flex items-center gap-1">
        {icon && <Icon k={icon} className="size-[18px] max-[340px]:hidden" />}
        {shortName ? (
          <>
            <span className="whitespace-nowrap max-[374px]:hidden">{name}</span>
            <span className="hidden max-[374px]:inline">{shortName}</span>
          </>
        ) : (
          name
        )}
        <Cap k={shortcut} className="short:hidden max-[480px]:hidden" />
      </span>
      <small className="text-[12.5px]/[1.1] font-medium whitespace-nowrap">{note}</small>
    </button>
  );
}
function Supply({ h }: { h: HudView }) {
  const { truck, supplySector: index } = h;
  const sector = h.sectors[index];
  if (!sector) return null;
  const isServed = truck.sector === index;
  const ownGarrison = sector.own === 0 ? sector.garrison : null;
  return (
    <div
      id="supply"
      role="group"
      aria-label={`Pasokan untuk ${sectorName(index)}`}
      className="absolute right-[116px] bottom-[142px] left-2 grid h-[98px] grid-rows-[44px_48px] gap-0.5 rounded-[3px] bg-board p-1 shadow-[0_2px_6px_#0007] short:top-[56px] short:right-[108px] short:bottom-auto short:left-auto short:w-[290px] desk:top-[300px] desk:right-[252px] desk:bottom-auto desk:left-auto desk:w-[330px]"
    >
      <div className="flex min-w-0 items-center gap-2 pl-1">
        <OwnerMark own={sector.own} number={index + 1} className="block size-7 flex-none" />
        <p className="min-w-0 flex-1 text-[13px]/[1.1] text-mute" aria-live="polite">
          <b className="block truncate text-[15px]/[1.15] font-bold text-ink">
            {sectorName(index)}
          </b>
          {describeSupply(sector, isServed)}
        </p>
        <button
          type="button"
          id="supply-close"
          aria-label="Tutup pasokan"
          aria-keyshortcuts="Escape"
          className="-mt-1 -mr-1 grid size-11 flex-none place-items-center border-0 bg-transparent p-0 text-mute hover:text-ink"
          onClick={closeSupply}
        >
          <Icon k="i-x" className="size-4" />
        </button>
      </div>
      <div className="flex gap-1">
        <SupplyKey
          id="truck-send"
          icon="truck"
          name="Truk"
          shortcut="T"
          note={noteOnSending(truck, sector.own, isServed)}
          isOn={isServed}
          isBlocked={sector.own !== 0}
          go={() => sendTruck(index)}
        />
        {ownGarrison ? (
          <SupplyKey
            id="rally"
            name="Titik kumpul"
            shortName="Kumpul"
            shortcut="K"
            note={noteOnRallying(ownGarrison)}
            isOn={ownGarrison.isRally && !ownGarrison.isLocked}
            isBlocked={ownGarrison.isLocked}
            go={() => toggleRally(index)}
          />
        ) : (
          <SupplyKey
            id="garrison-build"
            icon="garrison"
            name="Bangun"
            shortcut="V"
            note={noteOnBuilding(sector)}
            isBlocked={!!sector.buildBlock}
            go={() => buildGarrison(index)}
          />
        )}
        <SupplyKey
          id="truck-recall"
          icon="i-back"
          name="Tarik"
          shortcut="Y"
          note={noteOnRecalling(truck)}
          isBlocked={truck.sector < 0}
          go={recallTruck}
        />
      </div>
    </div>
  );
}
const FOOT_WITH_SUPPLY = '[--foot:240px] short:[--foot:130px] desk:[--foot:160px]';
const FOOT_WITH_ORDERS = '[--foot:142px] short:[--foot:130px] desk:[--foot:160px]';
const FOOT = '[--foot:80px] short:[--foot:70px] desk:[--foot:94px]';
function footOf({ isShopOpen, sel, supplySector }: HudView) {
  if (supplySector >= 0) return FOOT_WITH_SUPPLY;
  return isShopOpen || sel ? FOOT_WITH_ORDERS : FOOT;
}
function Hud() {
  const h = useStore(ui, (s) => s.hud);
  const mode = useStore(ui, (s) => s.mode);
  const isMounted = !!h;
  useLayoutEffect(() => {
    if (!isMounted) return undefined;
    const observer = new ResizeObserver(fitBattle);
    for (const id of ['dock', 'rail']) observer.observe(document.getElementById(id)!);
    return () => {
      observer.disconnect();
      releaseBattle();
    };
  }, [isMounted]);
  return (
    h && (
      <div
        id="hud"
        role="presentation"
        inert={mode !== 'play'}
        className={footOf(h)}
        onMouseDown={(e) => e.preventDefault()}
      >
        <Reading goal={h.goal} truck={h.truck} />
        <Rail h={h} />
        <Supply h={h} />
        <Alert d={h.danger} />
        <OrderRow h={h} />
        <Dock h={h} />
      </div>
    )
  );
}

export { Hud };
