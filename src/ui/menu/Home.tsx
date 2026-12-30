import { useStore } from 'zustand';
import { open } from '../../game/menu.ts';
import { continueSave } from '../../game/save.ts';
import { ui } from '../../game/state.ts';
import { clock, MenuItem, MenuList } from './kit.tsx';

function Home() {
  const waiting = useStore(ui, (state) => state.screen === 'title');
  const savedAt = useStore(ui, (state) => state.savedAt);
  const saveDropped = useStore(ui, (state) => state.saveDropped);
  const hasSave = savedAt !== null && !waiting;
  const logoLine = hasSave || saveDropped ? 'block short:inline' : 'block';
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
          <span className={logoLine}>World </span>
          <span className={logoLine}>of War</span>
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
          {saveDropped && (
            <p
              id="dropped"
              className="mb-3 max-w-[400px] text-lg/[1.35] short:mb-1 short:text-base"
            >
              Pertempuran tersimpan dihapus karena tidak cocok dengan versi ini.
            </p>
          )}
          <MenuList first={hasSave ? 'continue' : 'b1'}>
            {hasSave && (
              <MenuItem id="continue" note={`Tersimpan di ${clock(savedAt)}`} go={continueSave}>
                Lanjutkan
              </MenuItem>
            )}
            <MenuItem id="b1" go={() => open('operation')}>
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
