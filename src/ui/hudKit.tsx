import { useStore } from 'zustand';
import { C, FREE, MARK, SD, U, mark } from '../game/core.ts';
import { callDrop, minutesAndSeconds, toggleTruck } from '../game/hud.ts';
import { ui } from '../game/state.ts';
import type {
  Danger,
  GarrisonView,
  HudView,
  MessageIcon,
  SectorView,
  TruckView,
  Txt,
} from '../game/state.ts';
import { Cap } from './Cap.tsx';
import { Icon } from './Icon.tsx';
import type { Glyph } from './Icon.tsx';

const pct = (v: number) => `${v * 100}%`;
const percent = (v: number) => `${Math.floor(v * 100)}%`;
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
const CRATE_BY_OWNER = ['ada petimu', 'ada peti musuh', 'ada peti tanpa pemilik'];
function describeSector(sector: SectorView, name: string, isServed: boolean) {
  const { own, touchesFront, opensIn, strongpoints, hasCrate, garrison, built, drop } = sector;
  const facts = [`${name}, ${holderOf(own)}`];
  if (garrison) {
    const state = garrison.isLocked ? 'terkunci' : 'terbuka';
    facts.push(`${own ? 'garnisun musuh' : 'garnisunmu'} ${state}`);
    if (garrison.isRally) facts.push(garrison.isLocked ? 'titik kumpul tertutup' : 'titik kumpul');
  }
  if (hasCrate) facts.push(CRATE_BY_OWNER[mark(own)]);
  if (drop) facts.push(drop.side ? 'peti musuh sedang jatuh' : 'droping sedang jatuh');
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
interface SupplyMarksProps {
  sector: SectorView;
  isServed: boolean;
  isOnPaper?: boolean;
}
function SupplyMarks({ sector, isServed, isOnPaper }: SupplyMarksProps) {
  const { hasCrate, built, garrison, drop } = sector;
  if (!hasCrate && !isServed && !garrison && !drop) return null;
  const isBuilding = built > 0;
  return (
    <span className={`flex items-center gap-1 ${isOnPaper ? '' : 'drop-shadow-[0_0_1.5px_#000]'}`}>
      {isServed && !isBuilding && (
        <span className="flex items-center">
          {!garrison && <Icon k="i-prev" className="size-[11px] rotate-180" />}
          <Icon k="truck" className="size-[15px] desk:size-[18px]" />
        </span>
      )}
      {drop && (
        <span className="flex items-center gap-0.5" data-drop={drop.side ? 'enemy' : 'mine'}>
          <OwnerMark own={drop.side} className="size-[12px] desk:size-[14px]" />
          <Icon k="drop" className="size-[15px] desk:size-[18px]" />
        </span>
      )}
      {hasCrate && (
        <Icon
          k="crate"
          className={`size-[14px] desk:size-[17px] ${isOnPaper ? '' : 'text-[#f0d49a]'}`}
        />
      )}
      {isBuilding && (
        <span className="text-[13px]/none font-semibold tabular-nums">{percent(built)}</span>
      )}
      {garrison && <GarrisonMark {...garrison} />}
    </span>
  );
}
const word = (t: Txt, touch: boolean) => (typeof t === 'string' ? t : t[+touch]);
const sentence = (words: string) => words[0].toUpperCase() + words.slice(1);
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
const nameOfHurt = ({ k, n }: Danger) => (k === 'truck' ? 'Truk' : `Regu ${n}`);
function describeHurt(d: Danger) {
  return d.k === 'truck'
    ? 'Truk diserang. Lihat'
    : `Regu ${d.n} diserang, ${U[d.k].n.toLowerCase()}. Lihat`;
}
function describeGarrison({ isLocked, isRaided, isRally }: GarrisonView, own: number) {
  if (own) return isLocked ? 'Garnisun musuh, terkunci' : 'Garnisun musuh. Hancurkan';
  if (isRaided) return 'Garnisun dihancurkan musuh';
  if (isLocked) return `${isRally ? 'Titik kumpul' : 'Garnisun'} terkunci. Usir musuh`;
  return isRally ? 'Regu baru tiba di sini' : 'Garnisun terbuka';
}
function describeCrate({ own, isCrateForMe, isCrateContested, built, hasBuilder }: SectorView) {
  if (isCrateContested) return 'Peti diperebutkan. Usir musuh';
  if (built > 0)
    return `${own ? 'Garnisun musuh' : 'Garnisun'} ${percent(built)} jadi${hasBuilder ? '' : ', berhenti'}`;
  if (isCrateForMe) return 'Petimu. Rebut sektornya dulu';
  return own ? 'Peti musuh. Jarah dengan infanteri' : 'Peti siap jadi garnisun';
}
function describeDuty({ st, replacedIn }: TruckView) {
  if (st === 'lost') return `Truk baru siap ${replacedIn} dtk, lalu ke sini`;
  if (st === 'out') return 'Truk di jalan ke sini';
  return st === 'back' ? 'Truk pulang dulu, lalu ke sini' : 'Truk segera berangkat';
}
const isCountingDown = ({ drop }: SectorView, { st }: TruckView) => !!drop || st === 'lost';
function describeSupply(sector: SectorView, truck: TruckView, isServed: boolean) {
  const { own, hasCrate, garrison, drop } = sector;
  if (drop) return `${drop.side ? 'Peti musuh' : 'Droping'} tiba ${drop.secondsLeft} dtk`;
  if (garrison) return describeGarrison(garrison, own);
  if (hasCrate) return describeCrate(sector);
  if (own === 0) return isServed ? describeDuty(truck) : 'Belum ada peti';
  return own ? 'Milik musuh' : 'Belum dikuasai';
}
function noteOnRallying({ isLocked, isRally }: GarrisonView) {
  if (isLocked) return 'Terkunci';
  return isRally ? 'Dipakai' : 'Pasang';
}
function noteOnSending({ st, sector, replacedIn }: TruckView, own: number, isServed: boolean) {
  if (isServed) return 'Tarik';
  if (own !== 0) return 'Rebut dulu';
  if (st === 'lost') return `Siap ${replacedIn} dtk`;
  return sector < 0 ? 'Kirim' : 'Alihkan';
}
function noteOnDrop({ drop, dropBlock }: SectorView) {
  if (drop && !drop.side) return `Tiba ${drop.secondsLeft} dtk`;
  if (!dropBlock) return `Biaya ${C.drop.cost}`;
  switch (dropBlock.why) {
    case 'coolingDown':
      return `Siap ${minutesAndSeconds(dropBlock.secondsLeft)}`;
    case 'tooExpensive':
      return `Kurang ${Math.ceil(dropBlock.missing)}`;
    case 'alreadySupplied':
      return 'Sudah ada';
    case 'fallen':
      return 'Direbut';
    case 'notOurs':
      return 'Kejauhan';
    default:
      return dropBlock satisfies never;
  }
}
interface SupplyKey {
  id: string;
  icon?: Glyph | MessageIcon;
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
      className={`@container grid min-w-0 flex-1 content-center justify-items-center gap-y-px px-0.5 py-0 text-[14.5px]/[1.1] aria-pressed:border-go aria-pressed:bg-go aria-pressed:text-go-ink ${
        PRESS
      }${OFF}`}
    >
      <span className="flex items-center gap-1">
        {icon && <Icon k={icon} className="size-[18px] @max-[76px]:hidden" />}
        {shortName ? (
          <>
            <span className="whitespace-nowrap @max-[86px]:hidden">{name}</span>
            <span className="hidden @max-[86px]:inline">{shortName}</span>
          </>
        ) : (
          name
        )}
        <Cap k={shortcut} className="@max-[106px]:hidden" />
      </span>
      <small className="text-[12.5px]/[1.1] font-medium whitespace-nowrap">{note}</small>
    </button>
  );
}
interface CallKey {
  sector: SectorView;
  index: number;
}
function TruckKey({ sector, index, truck }: CallKey & { truck: TruckView }) {
  const isServed = truck.sector === index;
  return (
    <SupplyKey
      id="truck-send"
      icon="truck"
      name="Truk"
      shortcut="T"
      note={noteOnSending(truck, sector.own, isServed)}
      isOn={isServed}
      isBlocked={sector.own !== 0 && !isServed}
      go={() => toggleTruck(index)}
    />
  );
}
function DropKey({ sector, index }: CallKey) {
  return (
    <SupplyKey
      id="drop-call"
      icon="drop"
      name="Droping"
      shortcut="P"
      note={noteOnDrop(sector)}
      isOn={sector.drop?.side === 0}
      isBlocked={!!sector.dropBlock}
      go={() => callDrop(index)}
    />
  );
}
function Clock({ h, id }: { h: HudView; id: string }) {
  const isPreparing = h.secondsToPrepare > 0;
  const shown = isPreparing ? h.secondsToPrepare : h.secondsLeft;
  const minutes = Math.floor(shown / 60);
  const seconds = shown % 60;
  return (
    <span
      id={id}
      role="timer"
      aria-label={`${isPreparing ? 'Musuh mendarat dalam' : 'Sisa waktu'} ${minutes} menit ${seconds} detik`}
      className="grid justify-items-center"
    >
      <b className="font-stencil text-xl/none font-normal tabular-nums">
        {minutes}:{String(seconds).padStart(2, '0')}
      </b>
      <span
        className={`text-[12px]/[1.05] font-semibold ${h.isEnding ? 'text-white' : 'text-pale'}`}
        aria-hidden="true"
      >
        {isPreparing ? 'bersiap' : 'tersisa'}
      </span>
    </span>
  );
}

export {
  Clock,
  pct,
  percent,
  PRESS,
  OFF,
  PAPER,
  holderOf,
  OwnerMark,
  RallyFlag,
  SupplyMarks,
  sentence,
  word,
  News,
  nameOfHurt,
  describeHurt,
  describeSector,
  describeSupply,
  noteOnRallying,
  isCountingDown,
  SupplyKey,
  TruckKey,
  DropKey,
};
