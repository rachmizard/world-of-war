import { useEffect, useState } from 'react';
import { C } from '../../game/core.ts';
import { begin, demo } from '../../game/menu.ts';
import type { End } from '../../game/state.ts';
import { MenuItem, MenuList } from './kit.tsx';
import { HEADING } from './Pause.tsx';

const EARLY_TAP_MS = 1000;
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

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
    ['Unggul titik', clock(end.ahead)],
    ['Kalah titik', clock(end.behind)],
  ];
  const reason = end.win
    ? 'Poin musuh habis lebih dulu.'
    : `Poinmu habis. Musuh memegang lebih banyak titik selama ${clock(end.behind)}.`;
  return (
    <div className={held ? 'pointer-events-none' : ''}>
      <h1 id="mt" className={`${HEADING} ${end.win ? '' : 'text-[#ff8a6e]'}`}>
        {end.win ? 'Menang' : 'Kalah'}
      </h1>
      <p id="ms" className="mt-2 text-lg/[1.35] short:text-base/[1.3]">
        {reason}
      </p>
      <dl className="relative my-6 grid w-full max-w-[400px] animate-deal bg-paper px-5 py-3 text-print shadow-[0_18px_36px_-6px_#000a] short:my-3 short:py-1.5">
        <div className="flex justify-between gap-4 pb-1.5 text-[15px] text-pale short:hidden">
          <dt>Tingkat {C.diff[end.diff].n}</dt>
          <dd>Lama bertempur {clock(end.t)}</dd>
        </div>
        {rows.map(([name, value]) => (
          <div
            key={name}
            className="flex items-baseline justify-between gap-4 border-t border-dashed border-print/35 py-1.5 short:py-0.5"
          >
            <dt>{name}</dt>
            <dd className="text-xl/none font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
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
