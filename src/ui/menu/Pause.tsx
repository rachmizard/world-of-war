import { useStore } from 'zustand';
import { MINUTES_PER_SECTOR } from '../../game/core.ts';
import { demo, open, resume } from '../../game/menu.ts';
import type { BattleMode } from '../../game/operations.ts';
import { discardMatch } from '../../game/save.ts';
import { ui } from '../../game/state.ts';
import { MenuItem, MenuList } from './kit.tsx';

const GOAL: Record<BattleMode, string> = {
  territory:
    'Rebut kelima sektor, atau pegang lebih banyak sektor daripada musuh saat waktu habis.',
  offensive: `Rebut kelima sektor sebelum waktu habis. Tiap sektor yang jatuh tetap milikmu dan menambah ${MINUTES_PER_SECTOR} menit.`,
  defence: `Tahan satu sektor sampai waktu habis. Tiap sektor yang jatuh memberi musuh ${MINUTES_PER_SECTOR} menit lagi.`,
};
const HEADING =
  'font-stencil text-[clamp(60px,17vw,96px)]/[.95] [text-shadow:0_3px_18px_#000a] short:text-[52px]/[.95]';

function Pause() {
  const leaving = useStore(ui, (state) => state.screen === 'leave');
  const battleMode = useStore(ui, (state) => state.battleMode);
  const isSaved = useStore(ui, (state) => state.savedAt !== null);
  if (leaving) {
    return (
      <>
        <h1 id="mt" className={HEADING}>
          Keluar?
        </h1>
        <p className="mt-2 mb-6 text-lg short:mb-3">
          {isSaved
            ? 'Pertempuran ini tersimpan. Lanjutkan kapan saja dari menu.'
            : 'Pertempuran ini tidak disimpan.'}
        </p>
        <MenuList key="leave" first="b2">
          <MenuItem id="b1" go={() => demo()}>
            Ya, keluar
          </MenuItem>
          {isSaved && (
            <MenuItem id="discard" go={discardMatch}>
              Hapus dan keluar
            </MenuItem>
          )}
          <MenuItem id="b2" go={() => open('root')}>
            Batal
          </MenuItem>
        </MenuList>
      </>
    );
  }
  return (
    <>
      <h1 id="mt" className={HEADING}>
        Jeda
      </h1>
      <p
        id="mb"
        className="mt-2 mb-6 max-w-[340px] text-lg/[1.35] short:mb-2 short:max-w-none short:text-base"
      >
        {GOAL[battleMode]}
      </p>
      <MenuList key="pause" first="b1">
        <MenuItem id="b1" go={resume}>
          Lanjut
        </MenuItem>
        <MenuItem id="b3" go={() => open('manual')}>
          Cara main
        </MenuItem>
        <MenuItem id="b4" go={() => open('settings')}>
          Pengaturan
        </MenuItem>
        <MenuItem id="b2" go={() => open('leave')}>
          Keluar ke menu
        </MenuItem>
      </MenuList>
    </>
  );
}

export { GOAL, HEADING, Pause };
