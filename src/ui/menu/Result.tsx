import { useEffect, useState } from 'react';
import { C } from '../../game/core.ts';
import { begin, demo } from '../../game/menu.ts';
import type { End, Outcome } from '../../game/state.ts';
import { clock, MenuItem, MenuList } from './kit.tsx';
import { HEADING } from './Pause.tsx';

const EARLY_TAP_MS = 1000;
const TITLE: Record<Outcome, string> = { win: 'Menang', loss: 'Kalah', draw: 'Seri' };

function reasonFor({ outcome, timeUp, held: [mine, enemy] }: End) {
  if (outcome === 'draw') return `Waktu habis. Kamu dan musuh sama-sama memegang ${mine} sektor.`;
  if (timeUp) return `Waktu habis. Kamu memegang ${mine} sektor, musuh ${enemy}.`;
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
    ['Unggul sektor', clock(end.ahead)],
    ['Kalah sektor', clock(end.behind)],
  ];
  return (
    <div className={held ? 'pointer-events-none' : ''}>
      <h1 id="mt" className={`${HEADING} ${end.outcome === 'loss' ? 'text-[#ff8a6e]' : ''}`}>
        {TITLE[end.outcome]}
      </h1>
      <p id="ms" className="mt-2 text-lg/[1.35] short:text-base/[1.3]">
        {reasonFor(end)}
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
