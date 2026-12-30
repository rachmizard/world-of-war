import { useStore } from 'zustand';
import { field } from '../../game/core.ts';
import { back, open, pickBattleMode } from '../../game/menu.ts';
import { BATTLE_MODES, BATTLEFIELDS } from '../../game/operations.ts';
import type { BattleMode } from '../../game/operations.ts';
import { ui } from '../../game/state.ts';
import { ON_PAPER, PaperCard, Sheet, YELLOW } from './kit.tsx';
import { MapDrawing } from './SectorMap.tsx';

function BattlefieldPicture() {
  const team = useStore(ui, (state) => state.team);
  return (
    <figure className="grid justify-items-center text-[15px]/[1.3] font-semibold short:text-sm/[1.2]">
      <span aria-hidden="true">Musuh</span>
      <MapDrawing
        team={team}
        className="my-1 block h-[min(288px,42vh)] border border-print/60 short:h-[min(200px,calc(100vh-196px))]"
      />
      <span aria-hidden="true">Kamu</span>
    </figure>
  );
}

function Operation() {
  const battleMode = useStore(ui, (state) => state.battleMode);
  const { name, place } = BATTLEFIELDS[field.id];
  return (
    <Sheet title="Pilih operasi">
      <div className="grid grid-cols-[1fr_auto] gap-5 short:gap-7">
        <div className="flex flex-col justify-between gap-4 short:gap-2">
          <div role="group" aria-label="Mode" className="grid gap-2.5">
            {(Object.keys(BATTLE_MODES) as BattleMode[]).map((key) => (
              <PaperCard
                key={key}
                name={BATTLE_MODES[key].name}
                picked={key === battleMode}
                pick={() => pickBattleMode(key)}
              >
                <span className="text-base/[1.3] font-medium short:text-[15px]/[1.2]">
                  {BATTLE_MODES[key].goal}
                </span>
              </PaperCard>
            ))}
          </div>
          <p id="battlefield" className="text-[15px]/[1.3] font-medium short:text-sm/[1.2]">
            <span className="block text-pale">Peta</span>
            <span className="block text-[17px] font-semibold short:text-base/[1.2]">{name}</span>
            {place}
          </p>
        </div>
        <BattlefieldPicture />
      </div>
      <div className="mt-4 grid grid-cols-[auto_1fr] gap-2.5 short:mt-2">
        <button type="button" id="b2" className={ON_PAPER} onClick={back}>
          Kembali
        </button>
        <button
          type="button"
          id="b1"
          data-first
          className={`${YELLOW} focus-visible:outline-print`}
          onClick={() => open('setup')}
        >
          Lanjut
        </button>
      </div>
    </Sheet>
  );
}

export { Operation };
