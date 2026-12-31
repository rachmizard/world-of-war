import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { FREE, MARK, SD, field, mark as shapeOf, sectorName } from '../game/core.ts';
import { placeMarks } from '../game/commandMap.ts';
import {
  HOME_SECTOR,
  chooseSector,
  closeCommandMap,
  lastAlert,
  toggleRally,
  toggleTruck,
} from '../game/hud.ts';
import { ui } from '../game/state.ts';
import type { CommandMapView, HudView, MapMark, SectorView, TruckView } from '../game/state.ts';
import { Cap } from './Cap.tsx';
import {
  Clock,
  News,
  OwnerMark,
  PRESS,
  SupplyKey,
  SupplyMarks,
  describeHurt,
  describeSector,
  describeSupply,
  holderOf,
  nameOfHurt,
  noteOnRallying,
  noteOnSending,
  pct,
  sentence,
} from './hudKit.tsx';
import { Icon } from './Icon.tsx';
import { SkipGuide, useGuideSentence } from './SkipGuide.tsx';
import { Terrain } from './menu/SectorMap.tsx';

const { halfWidth, halfDepth, width: metresWide, depth: metresDeep } = field;
const NORTH_TO_SOUTH = {
  gridTemplateRows: field.sectors
    .map(({ south, north }) => `minmax(0,${south - north}fr)`)
    .reverse()
    .join(' '),
};
const MINE = 0;
const PLATE = { width: 32, height: 19 };
const LARGE_BADGE = { width: 24, height: 24 };
const SMALL_BADGE = { width: 17, height: 17 };
const BADGE_KINDS = ['crate', 'garrison', 'garrison-locked', 'i-house'];
function sizeOf({ kind }: MapMark) {
  if (kind === 'strongpoint' || kind === 'nest') return SMALL_BADGE;
  return BADGE_KINDS.includes(kind) ? LARGE_BADGE : PLATE;
}
const isOnPlate = (mark: MapMark) => sizeOf(mark) === PLATE;
const PLATES = ['M1.500 1.500H30.500V17.500H1.500z', 'M1 9.500L7 1.500H25L31 9.500L25 17.500H7z'];
const NAMES: Record<MapMark['kind'], string> = {
  inf: 'infanteri',
  mg: 'senapan mesin',
  tank: 'tank',
  truck: 'truk',
  crate: 'peti',
  garrison: 'garnisun terbuka',
  'garrison-locked': 'garnisun terkunci',
  nest: 'sarang senapan mesin',
  'i-house': 'markas',
  strongpoint: 'titik',
};

function Capture({ by, share }: { by: number; share: number }) {
  return (
    <span
      data-capturing={by ? 'enemy' : 'mine'}
      className={`absolute inset-x-[-3px] -bottom-[5px] flex h-[5px] border border-print bg-white ${by ? 'justify-end' : ''}`}
    >
      <i className={`block h-full ${by ? 'bg-bad' : 'bg-mine'}`} style={{ width: pct(share) }} />
    </span>
  );
}
function Tag({ kind }: { kind: 'i-flag' | 'i-lock' }) {
  return (
    <span
      data-tag={kind}
      className={`absolute -top-[6px] grid size-[14px] place-items-center bg-white text-print ${kind === 'i-flag' ? '-left-[6px]' : '-right-[6px]'}`}
    >
      <Icon k={kind} className="size-[12px]" />
    </span>
  );
}
function Plate({ mark }: { mark: MapMark }) {
  return (
    <>
      <svg viewBox="0 0 32 19" className="absolute inset-0 size-full overflow-visible">
        {mark.isSelected && (
          <path d={PLATES[mark.own]} stroke="var(--color-print)" strokeWidth="8" />
        )}
        <path
          d={PLATES[mark.own]}
          fill={SD[mark.own]}
          stroke={mark.isSelected ? 'var(--color-go)' : '#fff'}
          strokeWidth={mark.isSelected ? 5 : 1.5}
          paintOrder="stroke"
        />
      </svg>
      <span className="relative flex items-center gap-[2px] text-white">
        {!!mark.number && <b className="text-[13px]/none font-bold">{mark.number}</b>}
        {mark.kind !== 'strongpoint' && <Icon k={mark.kind} className="size-[14px]" />}
      </span>
    </>
  );
}
function Badge({ mark }: { mark: MapMark }) {
  const { kind, own, capture, isRally } = mark;
  return (
    <>
      <svg viewBox="-1 -1 34 34" className="absolute inset-0 size-full">
        <path
          d={MARK[shapeOf(own)]}
          fill={own < 0 ? FREE : SD[own]}
          stroke="#fff"
          strokeWidth="2.5"
        />
      </svg>
      {kind !== 'strongpoint' && (
        <Icon
          k={kind}
          className={`relative text-white ${kind === 'nest' ? 'size-[9px]' : 'size-[13px]'}`}
        />
      )}
      {capture && <Capture {...capture} />}
      {isRally && <Tag kind="i-flag" />}
      {kind === 'garrison-locked' && <Tag kind="i-lock" />}
    </>
  );
}
function describeMark({ kind, own, number }: MapMark) {
  if (own < 0) return `${NAMES[kind]} belum dikuasai`;
  return own ? `${NAMES[kind]} musuh` : `${number ? `regu ${number}, ` : ''}${NAMES[kind]} milikmu`;
}

const FAR_FROM_PLACE_PIXELS = 9;
function Marks({ map }: { map: CommandMapView }) {
  const paper = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = paper.current!;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const placed = size.width ? placeMarks(map.marks, size, sizeOf) : [];
  const moved = placed.filter(
    ({ x, y, placeX, placeY }) => Math.hypot(x - placeX, y - placeY) > FAR_FROM_PLACE_PIXELS,
  );
  const route = map.truckRoute.map(
    ({ x, z }) =>
      `${((x + halfWidth) / metresWide) * size.width},${((z + halfDepth) / metresDeep) * size.height}`,
  );
  return (
    <div ref={paper} className="absolute inset-0">
      <svg className="absolute inset-0 size-full" aria-hidden="true">
        {route.length > 1 && (
          <polyline
            id="truck-route"
            points={route.join(' ')}
            fill="none"
            stroke={SD[MINE]}
            strokeWidth="2.500"
            strokeDasharray="6 4"
          />
        )}
        {moved.map(({ mark, x, y, placeX, placeY }) => (
          <g key={mark.id} stroke="var(--color-print)" fill="var(--color-print)">
            <path d={`M${x} ${y}L${placeX} ${placeY}`} strokeWidth="1.500" />
            <circle cx={placeX} cy={placeY} r="2" />
          </g>
        ))}
      </svg>
      {placed.map(({ mark, x, y, width, height }) => (
        <span
          key={mark.id}
          role="img"
          aria-label={describeMark(mark)}
          data-mark={mark.kind}
          data-side={mark.own}
          data-chosen={mark.isSelected || undefined}
          data-hurt={mark.isUnderFire || undefined}
          className={`absolute grid place-items-center ${
            mark.isUnderFire ? 'outline-3 outline-offset-2 outline-bad' : ''
          }`}
          style={{ left: x - width / 2, top: y - height / 2, width, height }}
        >
          {isOnPlate(mark) ? <Plate mark={mark} /> : <Badge mark={mark} />}
        </span>
      ))}
    </div>
  );
}

const TINT = [
  'bg-mine/20',
  'bg-[repeating-linear-gradient(45deg,#b0301a59_0_2px,#b0301a1f_2px_8px)]',
  '',
];
function FrontLine({ z }: { z: number }) {
  return (
    <svg
      data-front-line
      className="absolute inset-x-0 h-[10px] w-full -translate-y-1/2"
      style={{ top: pct((z + halfDepth) / metresDeep) }}
      aria-hidden="true"
    >
      <defs>
        <pattern id="front-teeth" width="12" height="10" patternUnits="userSpaceOnUse">
          <path d="M0 8.500L6 1.500L12 8.500" fill="none" stroke="#141a0e" strokeWidth="4.500" />
          <path d="M0 8.500L6 1.500L12 8.500" fill="none" stroke="#fff" strokeWidth="1.800" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#front-teeth)" />
    </svg>
  );
}
function Ground({ sectors, fronts }: { sectors: SectorView[]; fronts: number[] }) {
  const team = useStore(ui, (state) => state.team);
  return (
    <>
      <svg
        viewBox={`${-halfWidth} ${-halfDepth} ${metresWide} ${metresDeep}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
        aria-hidden="true"
      >
        <Terrain team={team} />
      </svg>
      <div className="absolute inset-0 grid" style={NORTH_TO_SOUTH} aria-hidden="true">
        {sectors
          .map(({ own, isFrontLineNorth }, i) => (
            <div
              key={field.sectorNames[i]}
              className={`relative ${TINT[shapeOf(own)]} ${isFrontLineNorth || i === sectors.length - 1 ? '' : 'border-t border-dashed border-print/70'}`}
            />
          ))
          .reverse()}
      </div>
      {fronts.map((z) => (
        <FrontLine key={z} z={z} />
      ))}
    </>
  );
}

function stateOf({ own, touchesFront, opensIn }: SectorView) {
  if (opensIn) return `Buka ${opensIn} dtk`;
  return touchesFront && own < 0 ? 'Bisa direbut' : sentence(holderOf(own));
}
interface SectorRowProps {
  sector: SectorView;
  index: number;
  isServed: boolean;
  isChosen: boolean;
}
function SectorRow({ sector, index, isServed, isChosen }: SectorRowProps) {
  const name = sectorName(index);
  return (
    <li className="grid min-h-0">
      <button
        type="button"
        data-map-sector={index}
        aria-pressed={isChosen}
        aria-label={describeSector(sector, name, isServed)}
        className="grid min-h-0 grid-cols-[auto_minmax(0,1fr)] content-center items-center gap-x-2 rounded-none border-0 bg-transparent py-0 pr-[calc(100%-var(--names))] pl-1.5 text-left text-print hover:bg-white/20 focus-visible:-outline-offset-6 focus-visible:outline-print active:bg-print/10 aria-pressed:shadow-[inset_0_0_0_1.5px_var(--color-print),inset_0_0_0_5px_var(--color-go),inset_0_0_0_6.5px_var(--color-print)]"
        onClick={() => chooseSector(index)}
      >
        <OwnerMark own={sector.own} number={index + 1} className="block size-7" />
        <span className="grid gap-[3px]">
          <b data-sector-name className="text-[15px]/[1.05] font-bold desk:text-[17px]/none">
            {name}
          </b>
          <span className="text-[13px]/none font-semibold text-pale tabular-nums desk:text-[14px]/none">
            {stateOf(sector)}
          </span>
          <SupplyMarks sector={sector} isServed={isServed} isOnPaper />
        </span>
      </button>
    </li>
  );
}
function Paper({ h, map }: { h: HudView; map: CommandMapView }) {
  return (
    <div className="min-h-0 [--names:126px] [container-type:size] short:[--names:134px] desk:[--names:176px]">
      <div className="relative mx-auto h-full w-[min(100%,78cqh+var(--names))]">
        <div className="absolute inset-y-0 right-0 left-(--names) overflow-hidden outline outline-print">
          <Ground sectors={h.sectors} fronts={map.frontLines} />
        </div>
        <ol id="map-sectors" className="absolute inset-0 grid" style={NORTH_TO_SOUTH}>
          {h.sectors
            .map((sector, i) => (
              <SectorRow
                key={field.sectorNames[i]}
                sector={sector}
                index={i}
                isServed={h.truck.sector === i}
                isChosen={h.supplySector === i}
              />
            ))
            .reverse()}
        </ol>
        <div className="pointer-events-none absolute inset-y-0 right-0 left-(--names)">
          <Marks map={map} />
        </div>
      </div>
    </div>
  );
}

function describeDuty({ st, replacedIn }: TruckView) {
  if (st === 'lost') return `Truk baru siap ${replacedIn} dtk, lalu ke sini`;
  if (st === 'out') return 'Truk di jalan ke sini';
  return st === 'back' ? 'Truk pulang dulu, lalu ke sini' : 'Truk segera berangkat';
}
function rallyKeyOf({ own, garrison }: SectorView, index: number, isAtHeadquarters: boolean) {
  const isMine = own === MINE;
  if (isMine && garrison) {
    const { isRally, isLocked } = garrison;
    return { note: noteOnRallying(garrison), isOn: isRally && !isLocked, isBlocked: isLocked };
  }
  if (index === HOME_SECTOR)
    return {
      note: isAtHeadquarters ? 'Di markas' : 'Ke markas',
      isOn: isAtHeadquarters,
      isBlocked: false,
    };
  return { note: isMine ? 'Butuh garnisun' : 'Rebut dulu', isOn: false, isBlocked: true };
}
function Orders({ h }: { h: HudView }) {
  const touch = useStore(ui, (state) => state.touch);
  const step = useGuideSentence();
  const { truck, supplySector: index } = h;
  const sector = h.sectors[index];
  if (!sector)
    return (
      <p id="map-hint" className="self-center px-2 text-center text-[15px]/[1.3] text-balance">
        {step ??
          `${touch ? 'Ketuk' : 'Klik'} sektor untuk mengirim truk atau memasang titik kumpul.`}
      </p>
    );
  const isServed = truck.sector === index;
  const isWaitingForCrate = isServed && !sector.garrison && !sector.hasCrate;
  const rally = rallyKeyOf(sector, index, h.arrivesAtHeadquarters);
  return (
    <>
      <div className="flex min-w-0 items-center gap-2 pl-1">
        <OwnerMark own={sector.own} number={index + 1} className="block size-7 flex-none" />
        <p
          className="min-w-0 flex-1 text-[14px]/[1.1] text-mute"
          aria-live={truck.st === 'lost' ? 'off' : 'polite'}
        >
          <b className="block truncate text-[16px]/[1.15] font-bold text-ink">
            {sectorName(index)}
          </b>
          {step ?? (isWaitingForCrate ? describeDuty(truck) : describeSupply(sector, isServed))}
        </p>
      </div>
      <div className="flex h-[50px] gap-1">
        <SupplyKey
          id="truck-send"
          icon="truck"
          name="Truk"
          shortcut="T"
          note={isServed ? 'Tarik' : noteOnSending(truck, sector.own, isServed)}
          isOn={isServed}
          isBlocked={sector.own !== MINE && !isServed}
          go={() => toggleTruck(index)}
        />
        <SupplyKey
          id="rally"
          icon="i-flag"
          name="Titik kumpul"
          shortcut="K"
          {...rally}
          go={() => toggleRally(index)}
        />
      </div>
    </>
  );
}
function UnderFire({ h }: { h: HudView }) {
  const { danger } = h;
  return (
    <>
      <p className="sr-only" role="status">
        {danger && `${nameOfHurt(danger)} diserang`}
      </p>
      {danger && (
        <button
          type="button"
          id="alert"
          aria-label={describeHurt(danger)}
          className="pointer-events-auto relative col-start-1 row-start-1 mr-[136px] flex h-12 w-[calc(100%-136px)] items-center gap-[7px] rounded-[3px] border-white/40 bg-bad px-2 whitespace-nowrap short:col-start-auto short:row-start-auto short:mr-0 short:h-11 short:w-fit desk:col-start-auto desk:row-start-auto desk:mr-0 desk:h-11 desk:w-fit desk:px-3 text-[15px] font-bold text-white hover:brightness-115 active:translate-y-px"
          onClick={lastAlert}
        >
          <Icon k={danger.k} className="size-5 max-[374px]:hidden" />
          {nameOfHurt(danger)} diserang
          <span className="underline max-[374px]:hidden">Lihat</span>
          <Cap k="Spasi" className="hidden desk:inline-block" />
        </button>
      )}
    </>
  );
}

function CommandMap({ h, map }: { h: HudView; map: CommandMapView }) {
  const sheet = useRef<HTMLDivElement>(null);
  const isGuided = !!useGuideSentence();
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    sheet.current!.focus();
    return () => before?.focus();
  }, []);
  return (
    <div
      id="command-map"
      ref={sheet}
      role="dialog"
      aria-modal="true"
      aria-labelledby="map-title"
      tabIndex={-1}
      className="absolute inset-0 z-10 grid touch-none grid-rows-[48px_minmax(0,1fr)_110px] gap-1.5 bg-paper p-1.5 text-print outline-none short:grid-cols-[minmax(0,1fr)_clamp(228px,36vw,300px)] short:grid-rows-[48px_minmax(0,1fr)_110px] short:gap-x-3 desk:grid-cols-[minmax(0,1fr)_360px] desk:gap-x-6 desk:p-4"
    >
      <header className="col-start-1 row-start-1 flex min-w-0 items-center gap-2.5 pl-1 short:col-start-2 desk:col-start-2">
        <div className="min-w-0 flex-1">
          <h2
            id="map-title"
            className="font-stencil text-[21px]/none font-normal max-[374px]:text-[18px]/none short:text-[18px]/none desk:text-[26px]/none"
          >
            Peta komando
            {map.isSlowed && !isGuided && (
              <span id="slowed" className="mt-1 block font-sans text-[13px]/none font-semibold">
                Waktu melambat
              </span>
            )}
          </h2>
          {isGuided && (
            <SkipGuide
              id="map-skip"
              className="relative mt-1 min-h-0 before:absolute before:-inset-x-1 before:-top-3 before:-bottom-2"
            />
          )}
        </div>
        <span className={h.isEnding ? 'rounded-[2px] bg-bad px-2 py-1 text-white' : ''}>
          <Clock h={h} id="map-clock" />
        </span>
        <button
          type="button"
          id="map-close"
          aria-label="Tutup Peta komando"
          aria-keyshortcuts="M Escape"
          className={`flex h-11 min-w-11 flex-none items-center justify-center gap-1.5 px-2 ${PRESS}`}
          onClick={closeCommandMap}
        >
          <Icon k="i-x" className="size-5" />
          <Cap k="M" className="hidden desk:inline-block" />
        </button>
      </header>
      <div className="col-start-1 row-start-2 grid min-h-0 short:col-start-1 short:row-start-1 short:row-span-3 desk:col-start-1 desk:row-span-3 desk:row-start-1">
        <Paper h={h} map={map} />
      </div>
      <div className="contents short:pointer-events-none short:col-start-2 short:row-start-2 short:grid short:content-end short:gap-1.5 desk:pointer-events-none desk:col-start-2 desk:row-start-2 desk:grid desk:content-end desk:gap-1.5">
        <div className="pointer-events-none relative z-10 col-start-1 row-start-2 self-end pb-1 text-ink [&_p:not(:last-child,[data-bad])]:hidden short:[&_p:not(:last-child,[data-bad])]:flex desk:[&_p:not(:last-child,[data-bad])]:flex short:col-start-auto short:row-start-auto short:pb-0 desk:col-start-auto desk:row-start-auto desk:pb-0">
          <News />
        </div>
        <UnderFire h={h} />
      </div>
      <div
        id="map-orders"
        role="group"
        aria-label="Pasokan"
        className="row-start-3 grid w-full max-w-[560px] content-center gap-1 justify-self-center rounded-[3px] bg-board p-1.5 text-ink short:col-start-2 short:row-start-3 desk:col-start-2 desk:row-start-3"
      >
        <Orders h={h} />
      </div>
    </div>
  );
}

export { CommandMap };
