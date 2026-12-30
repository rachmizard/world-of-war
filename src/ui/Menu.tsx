import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { back, open, resume } from '../game/menu.ts';
import { ui } from '../game/state.ts';
import { Credits } from './menu/Credits.tsx';
import { Home } from './menu/Home.tsx';
import { Manual } from './menu/Manual.tsx';
import { Operation } from './menu/Operation.tsx';
import { HEADING, Pause } from './menu/Pause.tsx';
import { Result } from './menu/Result.tsx';
import { Settings } from './menu/Settings.tsx';
import { Setup } from './menu/Setup.tsx';
import { YELLOW } from './menu/kit.tsx';

const SCRIM = {
  live: 'bg-[linear-gradient(0deg,#10150ef5,#10150ecc_42%,#10150e00_72%),linear-gradient(180deg,#10150ea6,#10150e00_38%)] row:bg-[linear-gradient(90deg,#10150eeb,#10150ec7_24%,#10150e7a_42%,#10150e2e_58%,#10150e00_78%)] short:bg-[linear-gradient(90deg,#10150eeb,#10150ec7_24%,#10150e7a_42%,#10150e2e_58%,#10150e00_78%)]',
  title:
    'bg-[linear-gradient(0deg,#10150ed9,#10150e00_34%),linear-gradient(180deg,#10150ea6,#10150e00_38%)] row:bg-[linear-gradient(90deg,#10150eeb,#10150ec7_24%,#10150e7a_42%,#10150e2e_58%,#10150e00_78%)] short:bg-[linear-gradient(90deg,#10150eeb,#10150ec7_24%,#10150e7a_42%,#10150e2e_58%,#10150e00_78%)]',
  match: 'bg-[linear-gradient(90deg,#10150ef5,#10150ee0_45%,#10150e99)]',
  lost: 'bg-[linear-gradient(90deg,#1f0d08f7,#1f0d08e3_45%,#1f0d0899)]',
};
const COLUMN =
  'relative flex min-h-full w-full max-w-[520px] flex-col justify-end px-5 py-6 row:ml-[clamp(0px,5vw,96px)] row:justify-center short:ml-[max(0px,env(safe-area-inset-left))] short:py-1.5';

const controls = (menu: HTMLElement) => [
  ...menu.querySelectorAll<HTMLElement>('button:not(:disabled), input'),
];
function stepFocus(menu: HTMLElement, by: number) {
  const items = controls(menu);
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next =
    at < 0
      ? Math.max(
          0,
          items.findIndex((item) => item.dataset.lit),
        ) + (by > 0 ? 1 : -1)
      : at + by;
  items[(next + items.length) % items.length]?.focus();
}

function Screens(): ReactNode {
  const mode = useStore(ui, (state) => state.mode);
  const screen = useStore(ui, (state) => state.screen);
  const end = useStore(ui, (state) => state.end);
  if (mode === 'over' && end) return <Result end={end} />;
  if (screen === 'operation') return <Operation />;
  if (screen === 'setup') return <Setup />;
  if (screen === 'settings') return <Settings />;
  if (screen === 'manual') return <Manual />;
  if (screen === 'credits') return <Credits />;
  return mode === 'menu' ? <Home /> : <Pause />;
}
function LostGraphics() {
  return (
    <>
      <h1 id="mt" className={HEADING}>
        Grafis terhenti
      </h1>
      <p className="mt-2 mb-6 text-lg">Muat ulang untuk main lagi dengan grafis Ringan.</p>
      <button type="button" className={YELLOW} id="b1" onClick={() => window.location.reload()}>
        Muat ulang
      </button>
    </>
  );
}

function Menu() {
  const menu = useRef<HTMLDivElement>(null);
  const mode = useStore(ui, (state) => state.mode);
  const screen = useStore(ui, (state) => state.screen);
  const team = useStore(ui, (state) => state.team);
  const lost = useStore(ui, (state) => state.lost);
  const defeated = useStore(ui, (state) => state.mode === 'over' && state.end?.outcome === 'loss');
  const overMatch = mode !== 'menu' || lost;
  const showsResult = mode === 'over' && !lost;

  useEffect(() => {
    if (overMatch && screen === 'root') menu.current!.focus();
    else menu.current!.querySelector<HTMLElement>('[data-first], [data-lit]')?.focus();
    menu.current!.scrollTop = 0;
  }, [overMatch, screen]);

  useEffect(() => {
    if (lost) return undefined;
    const onKey = (event: KeyboardEvent) => {
      const { key } = event;
      if (screen === 'title') {
        if (!event.repeat && !['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(key)) {
          event.preventDefault();
          open('root');
        }
      } else if (key === 'ArrowDown' || key === 'ArrowUp') {
        event.preventDefault();
        stepFocus(menu.current!, key === 'ArrowDown' ? 1 : -1);
      } else if (key === 'Escape' && !event.repeat) {
        if (screen !== 'root') back();
        else if (mode === 'pause') resume();
      }
    };
    const onClick = () => screen === 'title' && open('root');
    window.addEventListener('keydown', onKey);
    window.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('click', onClick);
    };
  }, [lost, mode, screen]);

  const overBattle = defeated ? SCRIM.lost : SCRIM.match;
  const overScene = screen === 'title' ? SCRIM.title : SCRIM.live;
  const scrim = overMatch ? overBattle : overScene;
  return (
    <div
      id="menu"
      ref={menu}
      role={overMatch ? 'dialog' : undefined}
      aria-modal={overMatch || undefined}
      aria-labelledby={overMatch ? 'mt' : undefined}
      tabIndex={-1}
      className={`absolute inset-0 touch-pan-y overflow-x-hidden overflow-y-auto outline-none ${scrim}`}
    >
      {!overMatch && (
        <div
          key={team}
          className="pointer-events-none fixed inset-0 animate-unveil opacity-0 bg-[#10150e]"
          aria-hidden="true"
        />
      )}
      <div
        className={`${COLUMN} ${showsResult ? 'max-row:py-4 short:max-w-[820px] desk:max-w-[900px]' : ''}`}
      >
        {lost ? <LostGraphics /> : <Screens />}
      </div>
    </div>
  );
}

export { Menu };
