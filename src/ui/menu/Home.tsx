import { useStore } from 'zustand';
import { open } from '../../game/menu.ts';
import { ui } from '../../game/state.ts';
import { MenuItem, MenuList } from './kit.tsx';

function Home() {
  const waiting = useStore(ui, (state) => state.screen === 'title');
  return (
    <div className="flex flex-1 flex-col justify-between gap-8 row:justify-center row:gap-[clamp(16px,4.5vh,36px)] short:gap-4">
      <header
        className={`origin-top-left transition-transform duration-1000 ease-[cubic-bezier(.16,1,.3,1)] [text-shadow:0_3px_18px_#000a] row:origin-left short:origin-left ${waiting ? 'row:scale-[1.28]' : ''}`}
      >
        <h1
          id="mt"
          aria-label="World of War"
          className="font-stencil text-[clamp(60px,min(19vw,15vh),104px)]/[.88] short:text-[52px]/[.88]"
        >
          <span className="block">World</span>
          <span className="block">of War</span>
        </h1>
        <p id="ms" className="mt-3 text-lg font-medium short:mt-1 short:text-base">
          Vierville-sur-Mer, 6 Juni 1944
        </p>
      </header>
      {waiting ? (
        <button
          type="button"
          id="b1"
          data-first
          className="-ml-3 min-h-14 animate-breathe self-start outline-none rounded-none border-0 bg-transparent px-3 py-0 text-left text-[22px] font-semibold [text-shadow:0_2px_10px_#000c] row:mt-10 short:mt-3"
        >
          Tekan untuk mulai
        </button>
      ) : (
        <div className="animate-rise">
          <MenuList first="b1">
            <MenuItem id="b1" go={() => open('setup')}>
              Lawan komputer
            </MenuItem>
            <MenuItem id="online" note="Segera hadir">
              Main bersama
            </MenuItem>
            <MenuItem id="b2" go={() => open('manual')}>
              Cara main
            </MenuItem>
            <MenuItem id="b3" go={() => open('settings')}>
              Pengaturan
            </MenuItem>
            <MenuItem id="b4" go={() => open('credits')}>
              Kredit
            </MenuItem>
          </MenuList>
        </div>
      )}
    </div>
  );
}

export { Home };
