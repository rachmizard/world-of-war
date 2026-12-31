import { useEffect, useState } from 'react';
import { C } from '../../game/core.ts';
import { begin, demo } from '../../game/menu.ts';
import { BATTLE_MODES } from '../../game/operations.ts';
import type { End, Outcome } from '../../game/state.ts';
import { FrontChart } from './FrontChart.tsx';
import { clock, MenuItem, MenuList } from './kit.tsx';
import { HEADING } from './Pause.tsx';

const EARLY_TAP_MS = 1000;
const TITLE: Record<Outcome, string> = { win: 'Menang', loss: 'Kalah', draw: 'Seri' };

function reasonForOffensive({ outcome, held: [mine, enemy], secondsLeft }: End) {
  if (outcome === 'win')
    return `Kamu merebut kelima sektor dengan sisa waktu ${clock(secondsLeft)}.`;
  return `Waktu habis. Kamu merebut ${mine} dari ${mine + enemy} sektor.`;
}
function reasonForDefence({ outcome, held: [mine, enemy], secondsLeft }: End) {
  if (outcome === 'win')
    return `Waktu habis. Kamu masih memegang ${mine} dari ${mine + enemy} sektor.`;
  return `Musuh merebut kelima sektor saat waktu masih tersisa ${clock(secondsLeft)}.`;
}
function reasonFor(end: End) {
  const {
    outcome,
    battleMode,
    secondsLeft,
    held: [mine, enemy],
  } = end;
  if (battleMode === 'offensive') return reasonForOffensive(end);
  if (battleMode === 'defence') return reasonForDefence(end);
  if (outcome === 'draw') return `Waktu habis. Kamu dan musuh sama-sama memegang ${mine} sektor.`;
  if (!secondsLeft) return `Waktu habis. Kamu memegang ${mine} sektor, musuh ${enemy}.`;
  return outcome === 'win' ? 'Kamu menguasai kelima sektor.' : 'Musuh menguasai kelima sektor.';
}

function Result({ end }: { end: End }) {
  const [held, setHeld] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setHeld(false), EARLY_TAP_MS);
    return () => clearTimeout(timer);
  }, []);
  const rows = [
    ['Regu musuh dikalahkan', end.kill],
    ['Regumu yang hilang', end.lost],
    ['Titik direbut', end.cap],
  ];
  return (
    <div
      className={`short:grid short:grid-cols-[1fr_minmax(0,360px)] short:grid-rows-[auto_1fr] short:items-start short:gap-x-6 desk:grid desk:grid-cols-[1fr_400px] desk:grid-rows-[auto_1fr] desk:items-start desk:gap-x-10 ${held ? 'pointer-events-none' : ''}`}
    >
      <div className="short:mb-3 desk:mb-6">
        <h1 id="mt" className={`${HEADING} ${end.outcome === 'loss' ? 'text-[#ff8a6e]' : ''}`}>
          {TITLE[end.outcome]}
        </h1>
        <p id="ms" className="mt-2 text-lg/[1.35] short:text-base/[1.3]">
          {reasonFor(end)}
        </p>
      </div>
      <div className="relative my-3 w-full max-w-[400px] animate-deal bg-paper px-4 py-2.5 text-print shadow-[0_18px_36px_-6px_#000a] short:col-start-2 short:row-span-2 short:row-start-1 short:my-0 short:py-1 desk:col-start-2 desk:row-span-2 desk:row-start-1 desk:my-0">
        <FrontChart
          front={end.front}
          endsAt={end.t}
          attacker={BATTLE_MODES[end.battleMode].attacker}
        />
        <dl className="mt-2 grid">
          <div className="hidden justify-between gap-4 border-t border-dashed border-print/35 py-0.5 text-[15px] text-pale row:flex short:hidden">
            <dt>Tingkat {C.diff[end.diff].n}</dt>
            <dd>Lama bertempur {clock(end.t)}</dd>
          </div>
          <div className="grid grid-cols-3 gap-x-3 border-t border-dashed border-print/35 pt-1.5">
            {rows.map(([name, value]) => (
              <div key={name} className="flex flex-col-reverse justify-end">
                <dt className="text-[15px]/[1.15]">{name}</dt>
                <dd className="text-xl/[1.1] font-bold tabular-nums">{value}</dd>
              </div>
            ))}
          </div>
        </dl>
      </div>
      <MenuList first="b1">
        <MenuItem id="b1" go={() => begin(false)}>
          Main lagi
        </MenuItem>
        <MenuItem id="b2" go={() => demo('setup')}>
          Ubah persiapan
        </MenuItem>
        <MenuItem id="b3" go={() => demo()}>
          Keluar ke menu
        </MenuItem>
      </MenuList>
    </div>
  );
}

export { Result };
