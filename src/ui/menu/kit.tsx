import { createContext, use, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { nudge } from '../../game/menu.ts';
import { Icon } from '../Icon.tsx';

const YELLOW =
  'min-h-12 rounded-[3px] border-0 bg-go px-3 font-stencil text-[clamp(18px,5.4vw,21px)]/none font-normal text-go-ink shadow-[0_6px_16px_#0006,inset_0_-3px_0_#b98a00] transition-[filter,translate] duration-150 hover:brightness-108 active:translate-y-px short:min-h-11';
const STEEL =
  'min-h-12 rounded-[3px] border-edge bg-metal px-5 text-ink transition-[filter,translate] duration-150 hover:brightness-120 active:translate-y-px short:min-h-11';
const ON_PAPER =
  'min-h-12 rounded-[3px] border-print/45 bg-transparent px-5 text-print transition-colors duration-150 hover:bg-print/10 active:translate-y-px focus-visible:outline-print short:min-h-11';

const ListContext = createContext({ lit: '', light: (_id: string) => {} });

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function MenuList({ first, children }: { first: string; children: ReactNode }) {
  const [lit, setLit] = useState(first);
  const list = useMemo(() => {
    const light = (id: string) => {
      if (id === lit) return;
      setLit(id);
      nudge();
    };
    return { lit, light };
  }, [lit]);
  return (
    <ListContext value={list}>
      <nav className="grid justify-items-start gap-0.5">{children}</nav>
    </ListContext>
  );
}
interface MenuItemProps {
  id: string;
  children: ReactNode;
  go?: () => void;
  note?: string;
}
function MenuItem({ id, children, go, note }: MenuItemProps) {
  const { lit, light } = use(ListContext);
  return (
    <button
      type="button"
      id={id}
      disabled={!go}
      data-lit={lit === id || undefined}
      onClick={go}
      onFocus={() => light(id)}
      onPointerEnter={(event) => event.pointerType === 'mouse' && go && light(id)}
      className="group relative isolate -ml-4 flex min-h-[clamp(44px,7.4vh,56px)] items-center gap-3 border-0 bg-transparent py-0 pr-12 pl-4 text-left font-stencil text-[clamp(25px,7vw,32px)]/none font-normal [text-shadow:0_2px_8px_#000a] before:absolute before:inset-0 before:-z-10 before:origin-left before:scale-x-0 before:bg-go before:transition-transform before:duration-300 before:ease-[cubic-bezier(.16,1,.3,1)] before:[clip-path:polygon(0_0,100%_0,calc(100%-20px)_100%,0_100%)] outline-none disabled:opacity-100 data-lit:text-go-ink data-lit:[text-shadow:none] data-lit:before:scale-x-100 short:text-2xl"
    >
      <span
        className={`transition-transform duration-300 ease-[cubic-bezier(.16,1,.3,1)] group-data-lit:translate-x-1.5 ${go ? '' : 'text-ink/60'}`}
      >
        {children}
      </span>
      {note && (
        <span className="font-sans text-[15px] font-medium text-ink/75 group-data-lit:text-go-ink">
          {note}
        </span>
      )}
    </button>
  );
}

function Sheet({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby="mt"
      className="relative isolate animate-deal bg-paper px-5 pt-4 pb-5 text-print shadow-[0_24px_48px_-8px_#000b] before:absolute before:inset-0 before:-z-10 before:rotate-[1.3deg] before:bg-[#b9b293] before:shadow-[0_8px_20px_#0008] after:absolute after:inset-0 after:-z-10 after:-rotate-[.7deg] after:bg-[#c8c1a4] after:shadow-[0_4px_10px_#0005] row:px-7 row:pt-6 row:pb-7 short:px-5 short:pt-3 short:pb-4"
    >
      <div className="absolute inset-0 -z-10 bg-paper [z-index:-1]" />
      <h1
        id="mt"
        className="mb-3 font-stencil text-[34px]/none full:text-[40px]/none short:mb-2 short:text-[26px]/none"
      >
        {title}
      </h1>
      {children}
    </section>
  );
}
function Plate({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby="mt"
      className="animate-deal rounded-[4px] border border-edge bg-board/95 px-5 pt-4 pb-5 shadow-[0_24px_48px_-8px_#000b] row:px-7 row:pt-6 row:pb-7 short:px-5 short:pt-3 short:pb-4"
    >
      <h1
        id="mt"
        className="mb-3 font-stencil text-[34px]/none full:text-[40px]/none short:mb-2 short:text-[26px]/none"
      >
        {title}
      </h1>
      {children}
    </section>
  );
}

interface PaperCardProps {
  name: string;
  picked: boolean;
  pick: () => void;
  children: ReactNode;
}
function PaperCard({ name, picked, pick, children }: PaperCardProps) {
  return (
    <button
      type="button"
      aria-pressed={picked}
      onClick={pick}
      className="relative grid content-start rounded-[3px] border-2 border-print/35 bg-transparent px-3 py-2 text-left text-print transition-[background-color,border-color,translate] duration-200 hover:border-print/70 focus-visible:outline-print aria-pressed:-translate-y-0.5 aria-pressed:border-print aria-pressed:bg-go aria-pressed:shadow-[0_6px_12px_-2px_#0006] short:py-1"
    >
      <span className="font-stencil text-[clamp(20px,6.4vw,24px)]/[1.15] font-normal short:text-xl/[1.15]">
        {name}
      </span>
      {children}
      {picked && <Icon k="i-check" className="absolute top-2 right-2 size-5" />}
    </button>
  );
}

interface ChoicesProps<K extends string> {
  id: string;
  label: string;
  options: readonly (readonly [K, string])[];
  value: K;
  choose: (key: K) => void;
  paper?: boolean;
}
function Choices<K extends string>({ id, label, options, value, choose, paper }: ChoicesProps<K>) {
  const skin = paper
    ? 'border-print/45 bg-transparent text-print hover:bg-print/10 focus-visible:outline-print aria-pressed:border-print aria-pressed:bg-print aria-pressed:text-paper'
    : 'border-edge bg-metal hover:brightness-120 aria-pressed:border-paper aria-pressed:bg-paper aria-pressed:text-print';
  return (
    <div id={id} role="group" aria-label={label} className="flex">
      {options.map(([key, name]) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => choose(key)}
          className={`-ml-px flex-1 rounded-none px-1 text-base transition-colors duration-150 first:ml-0 first:rounded-l-[3px] last:rounded-r-[3px] focus-visible:z-10 aria-pressed:z-1 ${skin}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

interface SwitchProps {
  id: string;
  label: string;
  on: boolean;
  flip: () => void;
  paper?: boolean;
}
function Switch({ id, label, on, flip, paper }: SwitchProps) {
  return (
    <button
      type="button"
      id={id}
      role="switch"
      aria-checked={on}
      onClick={flip}
      className={`group flex w-full items-center justify-between gap-4 rounded-none border-0 bg-transparent px-0 text-left font-medium ${paper ? 'text-print focus-visible:outline-print' : ''}`}
    >
      {label}
      <span
        className={`flex h-7 w-13 flex-none items-center rounded-[3px] border p-[3px] transition-colors duration-150 ${paper ? 'border-print/60 group-aria-checked:bg-print' : 'border-edge bg-field group-aria-checked:bg-paper'}`}
      >
        <span
          className={`grid size-5 place-items-center rounded-[2px] transition-transform duration-200 ease-out group-aria-checked:translate-x-6 ${paper ? 'bg-print/45 text-print group-aria-checked:bg-paper' : 'bg-edge text-paper group-aria-checked:bg-print'}`}
        >
          <Icon k={on ? 'i-check' : 'i-x'} className={on ? 'size-4' : 'size-3'} />
        </span>
      </span>
    </button>
  );
}

interface SliderProps {
  id: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  change: (value: number) => void;
}
function Slider({ id, label, value, min = 0, max = 1, step = 0.05, change }: SliderProps) {
  const percent = Math.round(value * 100);
  return (
    <label
      htmlFor={id}
      className="grid min-h-11 grid-cols-[84px_1fr_48px] items-center gap-3 pointer-fine:min-h-9 short:min-h-9"
    >
      {label}
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={`${percent}%`}
        onChange={(event) => change(event.target.valueAsNumber)}
        style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties}
      />
      <span className="text-right tabular-nums">{percent}%</span>
    </label>
  );
}

export {
  clock,
  Choices,
  MenuItem,
  MenuList,
  ON_PAPER,
  PaperCard,
  Plate,
  STEEL,
  Sheet,
  Slider,
  Switch,
  YELLOW,
};
